import { Injectable, Logger } from '@nestjs/common';
import {
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { MaestrosService } from '../clientes/maestros.service';
import {
  EcommerceReadAdapter,
  type ResumenComprasCliente,
} from '../lectura/ecommerce-read.adapter';
import {
  PostventaReadAdapter,
  type MetricasPostventaCliente,
} from '../lectura/postventa-read.adapter';
import {
  calcularSegmento,
  mediana,
  parametrosDesde,
  type MetricasCliente,
  type Parametros,
  type SegmentoCalculado,
} from './segmentacion.logic';

export interface SegmentoCliente extends SegmentoCalculado {
  idCliente: number;
  nombre: string;
  pedidos: number;
  unidades: number;
  unidadesPorPedido: number;
  ticketPromedio: number;
  gastoTotal: number;
  reclamos: number;
  tasaReclamos: number;
  entregasFallidas: number;
  diasRecompra: number | null;
  fechaCalculo: string;
}

export interface ClientePromedio {
  pedidos: number;
  unidadesPorPedido: number;
  ticketPromedio: number;
  gastoTotal: number;
  tipoCliente: string | null;
  productosMasComprados: { idProducto: number; unidades: number }[];
}

/** Tareas 2D.1–2D.6: métricas, segmentos, índice y recálculo diario. */
@Injectable()
export class SegmentacionService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(SegmentacionService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly dataSource: DataSource,
    private readonly maestros: MaestrosService,
    private readonly ecommerce: EcommerceReadAdapter,
    private readonly postventa: PostventaReadAdapter,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    const intervalo = Number(
      process.env.SEGMENTACION_INTERVAL_MS ?? 24 * 60 * 60 * 1000,
    );
    if (Number.isFinite(intervalo) && intervalo > 0) {
      this.timer = setInterval(() => {
        void this.recalcular().catch((error: unknown) => {
          this.logger.error(
            `Recálculo de segmentos falló: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
      }, intervalo);
      this.timer.unref?.();
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async recalcular(): Promise<{ clientes: number; fecha: string }> {
    const hoy = todayInTimeZone();
    const parametros = await this.parametros();
    const clientes = await this.maestros.findAllClientes();
    const [compras, postventa, entregas] = await Promise.all([
      this.ecommerce.findResumenComprasPorCliente(),
      this.postventa.findMetricasPorCliente(),
      this.entregasFallidasPorCliente(),
    ]);
    const comprasPorCliente = new Map(
      compras.map((fila) => [fila.idCliente, fila]),
    );
    const postventaPorCliente = new Map(
      postventa.map((fila) => [fila.idCliente, fila]),
    );

    for (const cliente of clientes) {
      const compra = comprasPorCliente.get(cliente.idCliente);
      const pv = postventaPorCliente.get(cliente.idCliente);
      const metricas = this.metricas(
        cliente.fechaRegistro ?? null,
        compra,
        pv,
        entregas.get(cliente.idCliente) ?? 0,
      );
      const segmento = calcularSegmento(metricas, parametros, hoy);
      await this.guardar(cliente.idCliente, metricas, segmento);
    }

    return { clientes: clientes.length, fecha: hoy };
  }

  async findSegmentos(): Promise<SegmentoCliente[]> {
    const [filas, clientes] = await Promise.all([
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT * FROM crm.cliente_segmento ORDER BY indice_potencial DESC, id_cliente ASC`,
      ),
      this.maestros.findAllClientes(),
    ]);
    const nombres = new Map(
      clientes.map((cliente) => [cliente.idCliente, cliente.nombre]),
    );

    return filas.map((fila) => ({
      idCliente: Number(fila.id_cliente),
      nombre: nombres.get(Number(fila.id_cliente)) ?? '',
      pedidos: Number(fila.pedidos),
      unidades: Number(fila.unidades),
      unidadesPorPedido: Number(fila.unidades_por_pedido),
      ticketPromedio: Number(fila.ticket_promedio),
      gastoTotal: Number(fila.gasto_total),
      reclamos: Number(fila.reclamos),
      tasaReclamos: Number(fila.tasa_reclamos),
      entregasFallidas: Number(fila.entregas_fallidas),
      diasRecompra:
        fila.dias_recompra == null ? null : Number(fila.dias_recompra),
      satisfaccion: String(fila.satisfaccion) as SegmentoCalculado['satisfaccion'],
      volumen: String(fila.volumen) as SegmentoCalculado['volumen'],
      frecuencia: String(fila.frecuencia) as SegmentoCalculado['frecuencia'],
      poderAdquisitivo: String(
        fila.poder_adquisitivo,
      ) as SegmentoCalculado['poderAdquisitivo'],
      vigencia: String(fila.vigencia) as SegmentoCalculado['vigencia'],
      indicePotencial: Number(fila.indice_potencial),
      tramo: String(fila.tramo) as SegmentoCalculado['tramo'],
      esPotencial: Boolean(fila.es_potencial),
      fechaCalculo: String(fila.fecha_calculo),
    }));
  }

  async getClientePromedio(): Promise<ClientePromedio> {
    const [segmentos, productos, tipo] = await Promise.all([
      this.findSegmentos(),
      this.ecommerce.findProductosMasComprados(5),
      this.dataSource.query<{ nombre: string }[]>(
        `SELECT tc.nombre
           FROM master.cliente c
           JOIN crm.tipo_cliente tc
             ON tc.id_tipo_cliente = c.id_tipo_cliente
          GROUP BY tc.nombre
          ORDER BY count(*) DESC, tc.nombre ASC
          LIMIT 1`,
      ),
    ]);

    // El cliente promedio describe a quien compra: excluye cuentas sin pedidos,
    // que de otro modo arrastran la mediana a cero.
    const conCompras = segmentos.filter((segmento) => segmento.pedidos > 0);
    const base = conCompras.length > 0 ? conCompras : segmentos;

    return {
      pedidos: mediana(base.map((s) => s.pedidos)),
      unidadesPorPedido: mediana(base.map((s) => s.unidadesPorPedido)),
      ticketPromedio: mediana(base.map((s) => s.ticketPromedio)),
      gastoTotal: mediana(base.map((s) => s.gastoTotal)),
      tipoCliente: tipo[0]?.nombre ?? null,
      productosMasComprados: productos,
    };
  }

  private async parametros(): Promise<Parametros> {
    const filas = await this.dataSource.query<
      { clave: string; valor: string }[]
    >('SELECT clave, valor FROM crm.parametro');
    return parametrosDesde(filas);
  }

  private async entregasFallidasPorCliente(): Promise<Map<number, number>> {
    const filas = await this.dataSource.query<
      { id_cliente: number; total: number }[]
    >(
      `SELECT i.id_cliente, count(*)::int AS total
         FROM crm.interaccion_crm i
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
        WHERE t.codigo = 'entrega_fallida'
        GROUP BY i.id_cliente`,
    );
    return new Map(
      filas.map((fila) => [Number(fila.id_cliente), Number(fila.total)]),
    );
  }

  private metricas(
    fechaRegistro: string | null,
    compra: ResumenComprasCliente | undefined,
    postventa: MetricasPostventaCliente | undefined,
    entregasFallidas: number,
  ): MetricasCliente {
    const pedidos = compra?.pedidos ?? 0;
    const unidades = compra?.unidades ?? 0;
    const gastoTotal = compra?.gastoTotal ?? 0;
    return {
      pedidos,
      unidades,
      gastoTotal,
      ticketPromedio: pedidos > 0 ? gastoTotal / pedidos : 0,
      reclamos: postventa?.reclamos ?? 0,
      resueltos: postventa?.resueltos ?? 0,
      entregasFallidas,
      diasResolucionPromedio: postventa?.diasResolucionPromedio ?? null,
      diasRecompra: postventa?.diasRecompra ?? null,
      primeraCompra: compra?.primeraCompra ?? null,
      ultimaCompra: compra?.ultimaCompra ?? null,
      fechaRegistro,
    };
  }

  private async guardar(
    idCliente: number,
    metricas: MetricasCliente,
    segmento: SegmentoCalculado,
  ): Promise<void> {
    const unidadesPorPedido =
      metricas.pedidos > 0 ? metricas.unidades / metricas.pedidos : 0;
    const tasaReclamos =
      metricas.pedidos > 0
        ? (metricas.reclamos / metricas.pedidos) * 100
        : 0;

    await this.dataSource.query(
      `INSERT INTO crm.cliente_segmento
         (id_cliente, pedidos, unidades, unidades_por_pedido, ticket_promedio,
          gasto_total, reclamos, tasa_reclamos, entregas_fallidas, dias_recompra,
          satisfaccion, volumen, frecuencia, poder_adquisitivo, vigencia,
          indice_potencial, tramo, es_potencial, fecha_calculo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,now())
       ON CONFLICT (id_cliente) DO UPDATE SET
         pedidos = EXCLUDED.pedidos,
         unidades = EXCLUDED.unidades,
         unidades_por_pedido = EXCLUDED.unidades_por_pedido,
         ticket_promedio = EXCLUDED.ticket_promedio,
         gasto_total = EXCLUDED.gasto_total,
         reclamos = EXCLUDED.reclamos,
         tasa_reclamos = EXCLUDED.tasa_reclamos,
         entregas_fallidas = EXCLUDED.entregas_fallidas,
         dias_recompra = EXCLUDED.dias_recompra,
         satisfaccion = EXCLUDED.satisfaccion,
         volumen = EXCLUDED.volumen,
         frecuencia = EXCLUDED.frecuencia,
         poder_adquisitivo = EXCLUDED.poder_adquisitivo,
         vigencia = EXCLUDED.vigencia,
         indice_potencial = EXCLUDED.indice_potencial,
         tramo = EXCLUDED.tramo,
         es_potencial = EXCLUDED.es_potencial,
         fecha_calculo = now()`,
      [
        idCliente,
        metricas.pedidos,
        metricas.unidades,
        Math.round(unidadesPorPedido * 100) / 100,
        Math.round(metricas.ticketPromedio * 100) / 100,
        Math.round(metricas.gastoTotal * 100) / 100,
        metricas.reclamos,
        Math.round(tasaReclamos * 100) / 100,
        metricas.entregasFallidas,
        metricas.diasRecompra,
        segmento.satisfaccion,
        segmento.volumen,
        segmento.frecuencia,
        segmento.poderAdquisitivo,
        segmento.vigencia,
        segmento.indicePotencial,
        segmento.tramo,
        segmento.esPotencial,
      ],
    );
  }
}
