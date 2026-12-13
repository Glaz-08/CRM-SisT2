import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';

interface CompraCliente {
  pedidos: number;
  primera: string | null;
  ultima: string | null;
}

interface ParametrosEstado {
  diasClienteNuevo: number;
  diasUmbralInactividad: number;
  diasRecuperado: number;
}

/** `pg` entrega las columnas `date` como Date a medianoche; se normaliza. */
function fechaSolo(valor: unknown): string | null {
  if (!valor) return null;
  const fecha = valor instanceof Date ? valor : new Date(String(valor));
  return Number.isNaN(fecha.getTime())
    ? null
    : fecha.toISOString().slice(0, 10);
}

/**
 * Ciclo de vida del cliente (D5): Nuevo → Activo → Inactivo → Recuperado.
 * Calcula el estado por recencia de compra, lo persiste en `crm.cliente_estado`
 * y deja trazabilidad en `crm.cliente_estado_hist`. No escribe en `master.cliente`.
 */
@Injectable()
export class ClienteEstadoService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(ClienteEstadoService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly dataSource: DataSource) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    const intervalo = Number(
      process.env.CLIENTE_ESTADO_INTERVAL_MS ?? 24 * 60 * 60 * 1000,
    );
    if (Number.isFinite(intervalo) && intervalo > 0) {
      this.timer = setInterval(() => {
        void this.recalcularTodos().catch((error: unknown) => {
          this.logger.error(
            `Recálculo de estados de cliente falló: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
      }, intervalo);
      this.timer.unref?.();
    }
    // Cálculo inicial al arrancar, para que la ficha muestre estados sin esperar el cron.
    const inicial = setTimeout(() => {
      void this.recalcularTodos().catch((error: unknown) => {
        this.logger.warn(
          `Recálculo inicial de estados falló: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
    }, 5000);
    inicial.unref?.();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async recalcularTodos(): Promise<{ clientes: number }> {
    const params = await this.parametros();
    const estados = await this.estados();
    const idPorCodigo = new Map(estados.map((e) => [e.codigo, Number(e.id_estado)]));
    const clientes = await this.dataSource.query<{
      id_cliente: number;
      fecha_registro: unknown;
    }[]>(`SELECT id_cliente, fecha_registro FROM master.cliente`);
    const compras = await this.comprasPorCliente();
    const previos = await this.estadosActuales();

    let cambios = 0;
    await this.dataSource.transaction(async (manager) => {
      for (const cliente of clientes) {
        const id = Number(cliente.id_cliente);
        const fechaRegistro = fechaSolo(cliente.fecha_registro);
        const previo = previos.get(id) ?? null;
        const codigo = this.calcularEstado(
          fechaRegistro,
          compras.get(id) ?? null,
          previo,
          params,
        );
        const guardado = await this.guardar(
          manager,
          id,
          codigo,
          compras.get(id)?.ultima ?? null,
          previo,
          idPorCodigo,
        );
        if (guardado) cambios += 1;
      }
    });

    return { clientes: cambios };
  }

  async recalcularUno(idCliente: number): Promise<void> {
    const params = await this.parametros();
    const estados = await this.estados();
    const idPorCodigo = new Map(estados.map((e) => [e.codigo, Number(e.id_estado)]));
    const cliente = await this.dataSource
      .query<{ id_cliente: number; fecha_registro: unknown }[]>(
        `SELECT id_cliente, fecha_registro FROM master.cliente WHERE id_cliente = $1`,
        [idCliente],
      )
      .then((filas) => filas[0]);
    if (!cliente) return;

    const compra = await this.comprasPorCliente(idCliente).then((m) => m.get(idCliente) ?? null);
    const previo = (await this.estadosActuales()).get(idCliente) ?? null;
    const codigo = this.calcularEstado(
      fechaSolo(cliente.fecha_registro),
      compra,
      previo,
      params,
    );

    await this.dataSource.transaction((manager) =>
      this.guardar(
        manager,
        idCliente,
        codigo,
        compra?.ultima ?? null,
        previo,
        idPorCodigo,
      ),
    );
  }

  /** Estado actual + historial para la ficha y el endpoint de lectura. */
  async getEstado(idCliente: number) {
    const [estado, historial] = await Promise.all([
      this.dataSource.query<
        {
          id_estado: number;
          codigo: string;
          fecha_cambio: string;
          fecha_ultima_compra: string | null;
          motivo: string | null;
        }[]
      >(
        `SELECT ce.id_estado, ec.codigo, ce.fecha_cambio,
                ce.fecha_ultima_compra, ce.motivo
           FROM crm.cliente_estado ce
           JOIN crm.estado_cliente ec ON ec.id_estado = ce.id_estado
          WHERE ce.id_cliente = $1`,
        [idCliente],
      ),
      this.dataSource.query<
        {
          estadoAnterior: string | null;
          estadoNuevo: string;
          fecha: string;
          responsable: string;
          motivo: string | null;
        }[]
      >(
        `SELECT ea.codigo AS "estadoAnterior", en.codigo AS "estadoNuevo",
                h.fecha, h.responsable, h.motivo
           FROM crm.cliente_estado_hist h
           LEFT JOIN crm.estado_cliente ea ON ea.id_estado = h.id_estado_anterior
           JOIN crm.estado_cliente en ON en.id_estado = h.id_estado_nuevo
          WHERE h.id_cliente = $1
          ORDER BY h.fecha DESC, h.id_hist DESC`,
        [idCliente],
      ),
    ]);

    return {
      estado: estado[0]?.codigo ?? null,
      fechaCambio: estado[0]?.fecha_cambio ?? null,
      fechaUltimaCompra: estado[0]?.fecha_ultima_compra ?? null,
      historial,
    };
  }

  // ---- internos ----

  private calcularEstado(
    fechaRegistro: string | null,
    compra: CompraCliente | null,
    previo: string | null,
    params: ParametrosEstado,
  ): string {
    const hoy = todayInTimeZone();
    const dias = (fecha: string): number =>
      (new Date(`${hoy}T00:00:00.000Z`).getTime() -
        new Date(`${fecha}T00:00:00.000Z`).getTime()) /
      (1000 * 60 * 60 * 24);

    const pedidos = compra?.pedidos ?? 0;
    if (pedidos === 0) {
      return fechaRegistro && dias(fechaRegistro) <= params.diasClienteNuevo
        ? 'nuevo'
        : 'inactivo';
    }

    const primera = compra?.primera ?? null;
    const ultima = compra?.ultima ?? null;
    if (primera && dias(primera) <= params.diasClienteNuevo) return 'nuevo';
    if (ultima && dias(ultima) <= params.diasUmbralInactividad) {
      // shortcut: "recuperado" = recompra tras inactividad dentro de la ventana;
      // al vencer la ventana vuelve a "activo" en el siguiente recálculo.
      if (previo === 'inactivo' && dias(ultima) <= params.diasRecuperado) {
        return 'recuperado';
      }
      return 'activo';
    }
    return 'inactivo';
  }

  private async guardar(
    manager: EntityManager,
    idCliente: number,
    codigo: string,
    fechaUltimaCompra: string | null,
    previoCodigo: string | null,
    idPorCodigo: Map<string, number>,
  ): Promise<boolean> {
    if (previoCodigo === codigo) return false;

    const idEstado = idPorCodigo.get(codigo);
    if (idEstado == null) return false;

    await manager.query(
      `INSERT INTO crm.cliente_estado
         (id_cliente, id_estado, fecha_cambio, fecha_ultima_compra, motivo)
       VALUES ($1, $2, now(), $3, 'Recálculo automático')
       ON CONFLICT (id_cliente) DO UPDATE SET
         id_estado = EXCLUDED.id_estado,
         fecha_cambio = EXCLUDED.fecha_cambio,
         fecha_ultima_compra = EXCLUDED.fecha_ultima_compra,
         motivo = EXCLUDED.motivo`,
      [idCliente, idEstado, fechaUltimaCompra],
    );
    await manager.query(
      `INSERT INTO crm.cliente_estado_hist
         (id_cliente, id_estado_anterior, id_estado_nuevo, responsable, motivo)
       VALUES ($1, $2, $3, 'Sistema', 'Recálculo automático')`,
      [
        idCliente,
        previoCodigo ? idPorCodigo.get(previoCodigo) ?? null : null,
        idEstado,
      ],
    );
    return true;
  }

  private async estados(): Promise<{ id_estado: number; codigo: string }[]> {
    return this.dataSource.query(
      `SELECT id_estado, codigo FROM crm.estado_cliente`,
    );
  }

  private async estadosActuales(): Promise<Map<number, string>> {
    const filas = await this.dataSource.query<
      { id_cliente: number; codigo: string }[]
    >(
      `SELECT ce.id_cliente, ec.codigo
         FROM crm.cliente_estado ce
         JOIN crm.estado_cliente ec ON ec.id_estado = ce.id_estado`,
    );
    return new Map(filas.map((fila) => [Number(fila.id_cliente), fila.codigo]));
  }

  private async comprasPorCliente(
    idCliente?: number,
  ): Promise<Map<number, CompraCliente>> {
    try {
      const filas = await this.dataSource.query<
        { id_cliente: number; pedidos: number; primera: unknown; ultima: unknown }[]
      >(
        `SELECT id_cliente, count(*)::int AS pedidos,
                min(fecha_pedido)::date AS primera, max(fecha_pedido)::date AS ultima
           FROM ecommerce_ventas.ecom_pedido
          ${idCliente ? 'WHERE id_cliente = $1' : ''}
          GROUP BY id_cliente`,
        idCliente ? [idCliente] : [],
      );
      return new Map(
        filas.map((fila) => [
          Number(fila.id_cliente),
          {
            pedidos: Number(fila.pedidos),
            primera: fechaSolo(fila.primera),
            ultima: fechaSolo(fila.ultima),
          },
        ]),
      );
    } catch {
      // Sin esquema de E-Commerce disponible, no hay compras que considerar.
      return new Map();
    }
  }

  private async parametros(): Promise<ParametrosEstado> {
    const filas = await this.dataSource.query<
      { clave: string; valor: string }[]
    >(
      `SELECT clave, valor FROM crm.parametro
        WHERE clave IN ('dias_cliente_nuevo', 'dias_umbral_inactividad', 'dias_recuperado')`,
    );
    const mapa = new Map(filas.map((fila) => [fila.clave, Number(fila.valor)]));
    return {
      diasClienteNuevo: mapa.get('dias_cliente_nuevo') ?? 30,
      diasUmbralInactividad: mapa.get('dias_umbral_inactividad') ?? 90,
      diasRecuperado: mapa.get('dias_recuperado') ?? 30,
    };
  }
}
