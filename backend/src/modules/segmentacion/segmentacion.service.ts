import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import type { ClienteMaestro } from '../../common/ports/maestro.port';
import { MaestrosService } from '../clientes/maestros.service';
import {
  EcommerceReadAdapter,
  type ResumenComprasCliente,
} from '../lectura/ecommerce-read.adapter';
import {
  PostventaReadAdapter,
  type MetricasPostventaCliente,
} from '../lectura/postventa-read.adapter';
import type { UpdateParametrosDto } from './dto/parametros-potencial.dto';
import {
  calcularSegmento,
  mediana,
  parametrosDesde,
  umbralesDesde,
  categoriaComercial,
  type MetricasCliente,
  type Parametros,
  type SegmentoCalculado,
  type Tramo,
  type Vigencia,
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
  /** Reseñas del cliente en `crm.user_review` (derivadas, no persistidas). */
  resenas: number;
  calificacionPromedio: number | null;
  fechaCalculo: string;
}

export interface ClientePromedio {
  pedidos: number;
  unidadesPorPedido: number;
  ticketPromedio: number;
  gastoTotal: number;
  tipoCliente: string | null;
  productosMasComprados: {
    idProducto: number;
    nombreProducto: string | null;
    sku: string | null;
    unidades: number;
  }[];
}

export interface ParametrosRespuesta {
  parametros: Parametros;
  ultimaActualizacion: { fecha: string; responsable: string } | null;
}

export interface PreviewParametros {
  cambios: number;
  suben: number;
  bajan: number;
  iguales: number;
  nuevosPotenciales: number;
  pierdenPotencial: number;
  clientes: {
    idCliente: number;
    nombre: string;
    indiceActual: number;
    indiceNuevo: number;
    tramoActual: Tramo;
    tramoNuevo: Tramo;
    esPotencialActual: boolean;
    esPotencialNuevo: boolean;
    vigencia: Vigencia;
  }[];
}

export interface ResultadoParametros extends ParametrosRespuesta {
  clientes: number;
  fecha: string;
  cambios: number;
}

type ParametroTipo = 'numero' | 'booleano';

interface ParametroDef {
  clave: string;
  campo: keyof Parametros;
  descripcion: string;
  tipo: ParametroTipo;
  /** La fila guarda además el modo del umbral (FIJO/PERCENTIL). */
  modoCampo?: keyof Parametros;
}

/** Set editable del modelo; cada fila de `crm.parametro` mapea a un campo. */
const PARAMETRO_DEFS: ParametroDef[] = [
  {
    clave: 'peso_poder_adquisitivo',
    campo: 'pesoPoderAdquisitivo',
    descripcion: 'Peso del poder adquisitivo',
    tipo: 'numero',
  },
  {
    clave: 'peso_satisfaccion',
    campo: 'pesoSatisfaccion',
    descripcion: 'Peso de la satisfacción',
    tipo: 'numero',
  },
  {
    clave: 'peso_frecuencia',
    campo: 'pesoFrecuencia',
    descripcion: 'Peso de la frecuencia',
    tipo: 'numero',
  },
  {
    clave: 'peso_volumen',
    campo: 'pesoVolumen',
    descripcion: 'Peso del volumen',
    tipo: 'numero',
  },
  {
    clave: 'peso_calificacion_satisfaccion',
    campo: 'pesoCalificacionSatisfaccion',
    descripcion: 'Peso de las reseñas dentro de la satisfacción',
    tipo: 'numero',
  },
  {
    clave: 'vigencia_activo',
    campo: 'vigenciaActivo',
    descripcion: 'Multiplicador W_vig para cliente activo',
    tipo: 'numero',
  },
  {
    clave: 'vigencia_nuevo',
    campo: 'vigenciaNuevo',
    descripcion: 'Multiplicador W_vig para cliente nuevo',
    tipo: 'numero',
  },
  {
    clave: 'vigencia_inactivo',
    campo: 'vigenciaInactivo',
    descripcion: 'Multiplicador W_vig para cliente inactivo',
    tipo: 'numero',
  },
  {
    clave: 'vigencia_sin_compras',
    campo: 'vigenciaSinCompras',
    descripcion: 'Multiplicador W_vig sin compras',
    tipo: 'numero',
  },
  {
    clave: 'dias_cliente_nuevo',
    campo: 'diasClienteNuevo',
    descripcion: 'Días desde la primera compra para considerar nuevo',
    tipo: 'numero',
  },
  {
    clave: 'dias_umbral_inactividad',
    campo: 'diasUmbralInactividad',
    descripcion: 'Días desde la última compra para considerar inactivo',
    tipo: 'numero',
  },
  {
    clave: 'min_ordenes_recurrente',
    campo: 'minOrdenesRecurrente',
    descripcion: 'Órdenes mínimas para ser cliente recurrente',
    tipo: 'numero',
  },
  {
    clave: 'umbral_ticket_bajo',
    campo: 'umbralTicketBajo',
    descripcion: 'Umbral bajo de ticket',
    tipo: 'numero',
    modoCampo: 'modoUmbralTicket',
  },
  {
    clave: 'umbral_ticket_alto',
    campo: 'umbralTicketAlto',
    descripcion: 'Umbral alto de ticket',
    tipo: 'numero',
  },
  {
    clave: 'umbral_volumen_bajo',
    campo: 'umbralVolumenBajo',
    descripcion: 'Umbral bajo de unidades por pedido',
    tipo: 'numero',
    modoCampo: 'modoUmbralVolumen',
  },
  {
    clave: 'umbral_volumen_alto',
    campo: 'umbralVolumenAlto',
    descripcion: 'Umbral alto de unidades por pedido',
    tipo: 'numero',
  },
  {
    clave: 'umbral_frecuencia_baja',
    campo: 'umbralFrecuenciaBaja',
    descripcion: 'Umbral bajo de pedidos por mes',
    tipo: 'numero',
    modoCampo: 'modoUmbralFrecuencia',
  },
  {
    clave: 'umbral_frecuencia_alta',
    campo: 'umbralFrecuenciaAlta',
    descripcion: 'Umbral alto de pedidos por mes',
    tipo: 'numero',
  },
  {
    clave: 'max_reclamos_muy_satisfecho',
    campo: 'maxReclamosMuySatisfecho',
    descripcion: 'Máximo de reclamos para muy satisfecho',
    tipo: 'numero',
  },
  {
    clave: 'max_horas_resolucion_satisfecho',
    campo: 'maxHorasResolucionSatisfecho',
    descripcion: 'Máximo de horas de resolución para muy satisfecho',
    tipo: 'numero',
  },
  {
    clave: 'max_tasa_atraso_satisfecho',
    campo: 'maxTasaAtrasoSatisfecho',
    descripcion: 'Máxima tasa de atraso para muy satisfecho',
    tipo: 'numero',
  },
  {
    clave: 'umbral_potencial_medio',
    campo: 'umbralPotencialMedio',
    descripcion: 'Índice mínimo para tramo medio',
    tipo: 'numero',
  },
  {
    clave: 'umbral_potencial_alto',
    campo: 'umbralPotencialAlto',
    descripcion: 'Índice mínimo para tramo alto',
    tipo: 'numero',
  },
  {
    clave: 'bloqueo_insatisfecho',
    campo: 'bloqueoInsatisfecho',
    descripcion: 'Un cliente insatisfecho no es potencial',
    tipo: 'booleano',
  },
];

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

  /**
   * Valida antes de segmentar para que pesos corruptos en BD fallen en vez de
   * escalar todos los índices en silencio. Una sola transacción evita dejar
   * segmentos nuevos y viejos mezclados si falla un INSERT.
   */
  async recalcular(): Promise<{ clientes: number; fecha: string }> {
    const parametros = await this.parametros();
    this.validar(parametros);
    const datos = await this.datosBase();
    return this.dataSource.transaction((manager) =>
      this.recalcularCon(manager, datos, parametros),
    );
  }

  /** Recálculo reutilizable dentro de la transacción de `actualizarParametros`. */
  private async recalcularCon(
    manager: EntityManager,
    datos: Awaited<ReturnType<SegmentacionService['datosBase']>>,
    parametros: Parametros,
  ): Promise<{ clientes: number; fecha: string }> {
    for (const fila of this.segmentar(datos, parametros)) {
      await this.guardar(
        manager,
        fila.cliente.idCliente,
        fila.metricas,
        fila.segmento,
      );
    }
    return { clientes: datos.clientes.length, fecha: datos.hoy };
  }

  async getParametros(): Promise<ParametrosRespuesta> {
    const [parametros, ultima] = await Promise.all([
      this.parametros(),
      this.dataSource.query<
        { fecha: Date | string; responsable: string }[]
      >(
        `SELECT fecha, responsable
           FROM crm.parametro_hist
          ORDER BY fecha DESC, id_hist DESC
          LIMIT 1`,
      ),
    ]);

    return {
      parametros,
      ultimaActualizacion: ultima[0]
        ? {
            fecha: new Date(ultima[0].fecha).toISOString(),
            responsable: String(ultima[0].responsable),
          }
        : null,
    };
  }

  /** Calcula el efecto de un cambio sin guardarlo ni escribir auditoría. */
  async previsualizarParametros(
    cambios: UpdateParametrosDto,
  ): Promise<PreviewParametros> {
    const actual = await this.parametros();
    const propuesto = this.mezclar(actual, cambios);
    this.validar(propuesto);
    const datos = await this.datosBase();
    const antes = this.segmentar(datos, actual);
    const despues = this.segmentar(datos, propuesto);

    const clientes = antes
      .map((fila, indice) => {
        const nuevo = despues[indice].segmento;
        return {
          idCliente: fila.cliente.idCliente,
          nombre: fila.cliente.nombre,
          indiceActual: fila.segmento.indicePotencial,
          indiceNuevo: nuevo.indicePotencial,
          tramoActual: fila.segmento.tramo,
          tramoNuevo: nuevo.tramo,
          esPotencialActual: fila.segmento.esPotencial,
          esPotencialNuevo: nuevo.esPotencial,
          vigencia: nuevo.vigencia,
        };
      })
      .sort(
        (a, b) =>
          Math.abs(b.indiceNuevo - b.indiceActual) -
            Math.abs(a.indiceNuevo - a.indiceActual) ||
          a.idCliente - b.idCliente,
      );

    return {
      cambios: this.contarCambios(actual, propuesto),
      suben: clientes.filter((c) => c.indiceNuevo > c.indiceActual).length,
      bajan: clientes.filter((c) => c.indiceNuevo < c.indiceActual).length,
      iguales: clientes.filter((c) => c.indiceNuevo === c.indiceActual)
        .length,
      nuevosPotenciales: clientes.filter(
        (c) => c.esPotencialNuevo && !c.esPotencialActual,
      ).length,
      pierdenPotencial: clientes.filter(
        (c) => c.esPotencialActual && !c.esPotencialNuevo,
      ).length,
      clientes,
    };
  }

  /**
   * Actualiza los parámetros y recalcula en una sola transacción (valor,
   * auditoría y segmentos). Si el recálculo falla no quedan parámetros nuevos
   * conviviendo con segmentos viejos hasta el cron de 24 h.
   */
  async actualizarParametros(
    cambios: UpdateParametrosDto,
    responsable: string,
  ): Promise<ResultadoParametros> {
    const actual = await this.parametros();
    const propuesto = this.mezclar(actual, cambios);
    this.validar(propuesto);
    const modificados = PARAMETRO_DEFS.filter((def) =>
      this.cambioEn(actual, propuesto, def),
    );
    // Ambos umbrales de un grupo comparten modo; si solo se actualiza el *Alto,
    // el upsert anterior lo pisaba con FIJO y dejaba la fila incoherente.
    const modosUmbral = (p: Parametros): Record<string, string> => ({
      umbral_ticket_bajo: String(p.modoUmbralTicket),
      umbral_ticket_alto: String(p.modoUmbralTicket),
      umbral_volumen_bajo: String(p.modoUmbralVolumen),
      umbral_volumen_alto: String(p.modoUmbralVolumen),
      umbral_frecuencia_baja: String(p.modoUmbralFrecuencia),
      umbral_frecuencia_alta: String(p.modoUmbralFrecuencia),
    });
    const modosNuevos = modosUmbral(propuesto);
    const modosAnteriores = modosUmbral(actual);

    return this.dataSource.transaction(async (manager) => {
      for (const def of modificados) {
        const valor = this.valorDef(propuesto, def);
        const modo = modosNuevos[def.clave] ?? 'FIJO';
        await manager.query(
          `INSERT INTO crm.parametro (clave, valor, descripcion, modo)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (clave) DO UPDATE SET
             valor = EXCLUDED.valor,
             descripcion = EXCLUDED.descripcion,
             modo = EXCLUDED.modo`,
          [def.clave, valor, def.descripcion, modo],
        );
        await manager.query(
          `INSERT INTO crm.parametro_hist
             (clave, valor_anterior, valor_nuevo, modo_anterior, modo_nuevo, responsable)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [
            def.clave,
            this.valorDef(actual, def),
            valor,
            modosAnteriores[def.clave] ?? null,
            modosNuevos[def.clave] ?? null,
            responsable,
          ],
        );
      }

      const datos = await this.datosBase();
      const recalculo = await this.recalcularCon(manager, datos, propuesto);
      const ultima =
        modificados.length > 0
          ? { fecha: new Date().toISOString(), responsable }
          : await this.ultimaActualizacion(manager);
      return {
        parametros: propuesto,
        ultimaActualizacion: ultima,
        ...recalculo,
        cambios: modificados.length,
      };
    });
  }

  /** Auditoría real cuando el PATCH no cambió nada (no fabrica fecha nueva). */
  private async ultimaActualizacion(
    manager: EntityManager,
  ): Promise<{ fecha: string; responsable: string } | null> {
    const filas = await manager.query<
      { fecha: Date | string; responsable: string }[]
    >(
      `SELECT fecha, responsable
         FROM crm.parametro_hist
        ORDER BY fecha DESC, id_hist DESC
        LIMIT 1`,
    );
    return filas[0]
      ? {
          fecha: new Date(filas[0].fecha).toISOString(),
          responsable: String(filas[0].responsable),
        }
      : null;
  }

  private async datosBase(): Promise<{
    hoy: string;
    clientes: ClienteMaestro[];
    metricas: Map<number, MetricasCliente>;
  }> {
    const hoy = todayInTimeZone();
    const clientes = await this.maestros.findAllClientes();
    const [compras, postventa, entregas, resenas] = await Promise.all([
      this.ecommerce.findResumenComprasPorCliente(),
      this.postventa.findMetricasPorCliente(),
      this.entregasFallidasPorCliente(),
      this.resenasPorCliente(),
    ]);
    const comprasPorCliente = new Map(
      compras.map((fila) => [fila.idCliente, fila]),
    );
    const postventaPorCliente = new Map(
      postventa.map((fila) => [fila.idCliente, fila]),
    );
    const metricas = new Map<number, MetricasCliente>();

    for (const cliente of clientes) {
      const resena = resenas.get(cliente.idCliente);
      metricas.set(
        cliente.idCliente,
        this.metricas(
          cliente.fechaRegistro ?? null,
          comprasPorCliente.get(cliente.idCliente),
          postventaPorCliente.get(cliente.idCliente),
          entregas.get(cliente.idCliente) ?? 0,
          resena?.resenas ?? 0,
          resena?.calificacionPromedio ?? null,
        ),
      );
    }

    return { hoy, clientes, metricas };
  }

  private segmentar(
    datos: {
      hoy: string;
      clientes: ClienteMaestro[];
      metricas: Map<number, MetricasCliente>;
    },
    parametros: Parametros,
  ) {
    const umbrales = umbralesDesde(
      parametros,
      [...datos.metricas.values()],
      datos.hoy,
    );
    return datos.clientes.map((cliente) => {
      const metricas = datos.metricas.get(cliente.idCliente);
      if (!metricas) {
        throw new Error(`Sin métricas para el cliente ${cliente.idCliente}`);
      }
      return {
        cliente,
        metricas,
        segmento: calcularSegmento(
          metricas,
          parametros,
          umbrales,
          datos.hoy,
        ),
      };
    });
  }

  private mezclar(
    actual: Parametros,
    cambios: UpdateParametrosDto,
  ): Parametros {
    const definidos = Object.fromEntries(
      Object.entries(cambios).filter(([, valor]) => valor !== undefined),
    );
    return { ...actual, ...definidos };
  }

  private contarCambios(actual: Parametros, propuesto: Parametros): number {
    return PARAMETRO_DEFS.filter((def) =>
      this.cambioEn(actual, propuesto, def),
    ).length;
  }

  private cambioEn(
    actual: Parametros,
    propuesto: Parametros,
    def: ParametroDef,
  ): boolean {
    if (this.valorDef(actual, def) !== this.valorDef(propuesto, def)) {
      return true;
    }
    return Boolean(
      def.modoCampo &&
        actual[def.modoCampo] !== propuesto[def.modoCampo],
    );
  }

  private valorDef(parametros: Parametros, def: ParametroDef): number {
    const valor = parametros[def.campo];
    return def.tipo === 'booleano'
      ? valor
        ? 1
        : 0
      : Number(valor);
  }

  /** Reglas acopladas que un DTO por campo no puede validar solo. */
  private validar(p: Parametros): void {
    const numero = (valor: unknown): number => Number(valor);
    const entre = (
      valor: number,
      minimo: number,
      maximo: number,
      etiqueta: string,
    ) => {
      if (!Number.isFinite(valor) || valor < minimo || valor > maximo) {
        throw new BadRequestException(
          `${etiqueta} debe estar entre ${minimo} y ${maximo}`,
        );
      }
    };
    const positivo = (valor: number, etiqueta: string) => {
      if (!Number.isFinite(valor) || valor <= 0) {
        throw new BadRequestException(`${etiqueta} debe ser mayor que 0`);
      }
    };
    const pesos = [
      p.pesoPoderAdquisitivo,
      p.pesoSatisfaccion,
      p.pesoFrecuencia,
      p.pesoVolumen,
    ];
    pesos.forEach((peso, indice) =>
      entre(
        numero(peso),
        0,
        1,
        `El peso ${indice + 1} (${['poder', 'satisfacción', 'frecuencia', 'volumen'][indice]})`,
      ),
    );
    const suma = pesos.reduce((total, peso) => total + numero(peso), 0);
    if (Math.abs(suma - 1) > 0.001) {
      throw new BadRequestException(
        `Los pesos deben sumar 100% (suma actual: ${(suma * 100).toFixed(1)}%)`,
      );
    }

    entre(p.vigenciaActivo, 0, 1, 'W_vig activo');
    entre(p.vigenciaNuevo, 0, 1, 'W_vig nuevo');
    entre(p.vigenciaInactivo, 0, 1, 'W_vig inactivo');
    entre(p.vigenciaSinCompras, 0, 1, 'W_vig sin compras');

    for (const [valor, etiqueta] of [
      [p.diasClienteNuevo, 'Días de cliente nuevo'],
      [p.diasUmbralInactividad, 'Días de inactividad'],
      [p.minOrdenesRecurrente, 'Mínimo de órdenes recurrentes'],
    ] as const) {
      positivo(numero(valor), etiqueta);
      if (!Number.isInteger(numero(valor))) {
        throw new BadRequestException(`${etiqueta} debe ser un entero`);
      }
    }

    for (const [bajo, alto, etiqueta] of [
      [p.umbralTicketBajo, p.umbralTicketAlto, 'Ticket'],
      [p.umbralVolumenBajo, p.umbralVolumenAlto, 'Volumen'],
      [p.umbralFrecuenciaBaja, p.umbralFrecuenciaAlta, 'Frecuencia'],
    ] as const) {
      if (numero(bajo) < 0) {
        throw new BadRequestException(`${etiqueta}: el umbral bajo no puede ser negativo`);
      }
      if (numero(alto) <= numero(bajo)) {
        throw new BadRequestException(
          `${etiqueta}: el umbral alto debe ser mayor que el bajo`,
        );
      }
    }

    if (
      !Number.isInteger(numero(p.maxReclamosMuySatisfecho)) ||
      numero(p.maxReclamosMuySatisfecho) < 0
    ) {
      throw new BadRequestException(
        'Máximo de reclamos para muy satisfecho debe ser un entero ≥ 0',
      );
    }
    entre(
      numero(p.maxHorasResolucionSatisfecho),
      0,
      Number.MAX_SAFE_INTEGER,
      'Máximo de horas de resolución',
    );
    entre(p.maxTasaAtrasoSatisfecho, 0, 1, 'Máxima tasa de atraso');

    entre(
      numero(p.pesoCalificacionSatisfaccion),
      0,
      1,
      'Peso de las reseñas en la satisfacción',
    );

    entre(p.umbralPotencialMedio, 0, 100, 'Umbral potencial medio');
    entre(p.umbralPotencialAlto, 0, 100, 'Umbral potencial alto');
    if (p.umbralPotencialAlto <= p.umbralPotencialMedio) {
      throw new BadRequestException(
        'El umbral potencial alto debe ser mayor que el medio',
      );
    }
  }


  async findSegmentos(): Promise<SegmentoCliente[]> {
    const [filas, clientes] = await Promise.all([
      this.dataSource.query<Record<string, unknown>[]>(
        `SELECT s.*, r.resenas, r.calificacion_promedio
           FROM crm.cliente_segmento s
           LEFT JOIN (
             SELECT id_cliente,
                    count(*)::int AS resenas,
                    round(avg(calificacion), 2)::float AS calificacion_promedio
               FROM crm.user_review
              GROUP BY id_cliente
           ) r ON r.id_cliente = s.id_cliente
          ORDER BY s.indice_potencial DESC, s.id_cliente ASC`,
      ),
      this.maestros.findAllClientes(),
    ]);
    const nombres = new Map(
      clientes.map((cliente) => [cliente.idCliente, cliente.nombre]),
    );

    return filas.map((fila) => {
      const tramo = String(fila.tramo) as SegmentoCalculado['tramo'];
      const esPotencial = Boolean(fila.es_potencial);
      return {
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
        resenas: fila.resenas == null ? 0 : Number(fila.resenas),
        calificacionPromedio:
          fila.calificacion_promedio == null
            ? null
            : Number(fila.calificacion_promedio),
        satisfaccion: String(fila.satisfaccion) as SegmentoCalculado['satisfaccion'],
        volumen: String(fila.volumen) as SegmentoCalculado['volumen'],
        frecuencia: String(fila.frecuencia) as SegmentoCalculado['frecuencia'],
        poderAdquisitivo: String(
          fila.poder_adquisitivo,
        ) as SegmentoCalculado['poderAdquisitivo'],
        vigencia: String(fila.vigencia) as SegmentoCalculado['vigencia'],
        indicePotencial: Number(fila.indice_potencial),
        tramo,
        esPotencial,
        categoriaComercial: categoriaComercial({ tramo, esPotencial }),
        fechaCalculo: String(fila.fecha_calculo),
      };
    });
  }

  async getClientePromedio(): Promise<ClientePromedio> {
    const [segmentos, productos, tipo] = await Promise.all([
      this.findSegmentos(),
      this.ecommerce.findProductosMasComprados(5),
      this.dataSource.query<{ nombre: string }[]>(
        `SELECT tc.nombre
           FROM master.cliente c
           JOIN crm.cliente_segmento cs
             ON cs.id_cliente = c.id_cliente AND cs.pedidos > 0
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
      { clave: string; valor: string; modo: string | null }[]
    >('SELECT clave, valor, modo FROM crm.parametro');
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

  /** Reseñas agregadas por cliente desde `crm.user_review`. */
  private async resenasPorCliente(): Promise<
    Map<number, { resenas: number; calificacionPromedio: number | null }>
  > {
    const filas = await this.dataSource.query<
      { id_cliente: number; total: number; promedio: number | null }[]
    >(
      `SELECT id_cliente,
              count(*)::int AS total,
              round(avg(calificacion), 2)::float AS promedio
         FROM crm.user_review
        GROUP BY id_cliente`,
    );
    return new Map(
      filas.map((fila) => [
        Number(fila.id_cliente),
        { resenas: Number(fila.total), calificacionPromedio: fila.promedio },
      ]),
    );
  }

  private metricas(
    fechaRegistro: string | null,
    compra: ResumenComprasCliente | undefined,
    postventa: MetricasPostventaCliente | undefined,
    entregasFallidas: number,
    resenas = 0,
    calificacionPromedio: number | null = null,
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
      resenas,
      calificacionPromedio,
    };
  }

  /** Escribe con el manager de `recalcular()` para participar de su transacción. */
  private async guardar(
    manager: EntityManager,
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

    await manager.query(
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
