import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MaestroNoDisponibleError } from '../../common/ports/maestro.port';

export type EstadoReclamo =
  | 'abierto'
  | 'en_revision'
  | 'aprobado'
  | 'rechazado'
  | 'cerrado'
  | 'desconocido';

export interface PostventaReclamo {
  idReclamo: number;
  idVenta: number;
  idCliente: number;
  motivo: string;
  estado: string;
  estadoNormalizado: EstadoReclamo;
}

export interface PostventaKpi {
  idReclamo: number;
  idVenta: number;
  idCliente: number;
  tipoSolicitud: string | null;
  estadoActual: string;
  casoTerminal: boolean;
  cantidadEventos: number;
  resultadoFinal: string | null;
  fechaRegistro: string | null;
  fechaTermino: string | null;
}

export interface MetricasPostventaCliente {
  idCliente: number;
  reclamos: number;
  resueltos: number;
  diasResolucionPromedio: number | null;
  diasRecompra: number | null;
}

export interface PostventaReembolso {
  idReembolso: number;
  idReclamo: number;
  montoReembolsado: number;
  estado: string;
  fechaSolicitud: string;
}

export interface PostventaDevolucion {
  idDevolucion: number;
  idReclamo: number;
  idProducto: number;
  cantidad: number;
  fechaDevolucion: string;
  motivo: string;
  estadoReclamo: string;
}

export interface PostventaCambio {
  idCambio: number;
  idReclamo: number;
  idProductoNuevo: number;
  justificacion: string;
  estadoReclamo: string;
}

/** Normaliza los estados de Postventa a un código estable. */
export function normalizarEstadoReclamo(estado: string): EstadoReclamo {
  const limpio = estado
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
  return [
    'abierto',
    'en_revision',
    'aprobado',
    'rechazado',
    'cerrado',
  ].includes(limpio)
    ? (limpio as EstadoReclamo)
    : 'desconocido';
}

/** Lectura de solo lectura del esquema `postventa`. */
@Injectable()
export class PostventaReadAdapter {
  private readonly logger = new Logger(PostventaReadAdapter.name);

  constructor(private readonly dataSource: DataSource) {}

  async findReclamosByCliente(idCliente: number): Promise<PostventaReclamo[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_reclamo, id_venta, id_cliente, motivo, estado
         FROM postventa.reclamo
        WHERE id_cliente = $1
        ORDER BY id_reclamo DESC`,
      [idCliente],
    );

    return filas.map((fila) => ({
      idReclamo: Number(fila.id_reclamo),
      idVenta: Number(fila.id_venta),
      idCliente: Number(fila.id_cliente),
      motivo: String(fila.motivo ?? ''),
      estado: String(fila.estado ?? ''),
      estadoNormalizado: normalizarEstadoReclamo(String(fila.estado ?? '')),
    }));
  }

  /** Reclamos cerrados recientes para la detección automática 2B.1. */
  async findReclamosCerrados(limite = 50): Promise<PostventaReclamo[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_reclamo, id_venta, id_cliente, motivo, estado
         FROM postventa.reclamo
        WHERE estado = 'Cerrado'
        ORDER BY id_reclamo DESC
        LIMIT $1`,
      [limite],
    );

    return filas.map((fila) => ({
      idReclamo: Number(fila.id_reclamo),
      idVenta: Number(fila.id_venta),
      idCliente: Number(fila.id_cliente),
      motivo: String(fila.motivo ?? ''),
      estado: String(fila.estado ?? ''),
      estadoNormalizado: normalizarEstadoReclamo(String(fila.estado ?? '')),
    }));
  }

  /**
   * Métricas agregadas por cliente para segmentación (tarea 2D.2).
   * El pedido se busca con LATERAL por `id_venta` del reclamo: unir por
   * `id_cliente` multiplicaba `dias_resolucion` por cada pedido histórico.
   */
  async findMetricasPorCliente(): Promise<MetricasPostventaCliente[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT r.id_cliente,
              count(DISTINCT r.id_reclamo)::int AS reclamos,
              count(DISTINCT r.id_reclamo)
                FILTER (WHERE r.estado IN ('Cerrado', 'Rechazado'))::int AS resueltos,
              avg(EXTRACT(EPOCH FROM (
                    k.fecha_termino::timestamptz - k.fecha_registro::timestamptz
                  )) / 86400)::float8 AS dias_resolucion,
              min(rec.fecha_pedido - k.fecha_registro::date)
                FILTER (WHERE rec.fecha_pedido > k.fecha_registro::date)::float8
                AS dias_recompra
         FROM postventa.reclamo r
         LEFT JOIN postventa.postventa_datos_kpi k USING (id_reclamo)
         LEFT JOIN LATERAL (
           SELECT p.fecha_pedido
             FROM ecommerce_ventas.ecom_venta v
             JOIN ecommerce_ventas.ecom_pedido p ON p.id_pedido = v.id_pedido
            WHERE v.id_venta = r.id_venta
         ) rec ON TRUE
        GROUP BY r.id_cliente`,
    );

    return filas.map((fila) => ({
      idCliente: Number(fila.id_cliente),
      reclamos: Number(fila.reclamos ?? 0),
      resueltos: Number(fila.resueltos ?? 0),
      diasResolucionPromedio:
        fila.dias_resolucion == null ? null : Number(fila.dias_resolucion),
      diasRecompra: fila.dias_recompra == null ? null : Number(fila.dias_recompra),
    }));
  }

  async findKpiByReclamo(idReclamo: number): Promise<PostventaKpi | null> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT id_reclamo, id_venta, id_cliente, tipo_solicitud, estado_actual,
              caso_terminal, cantidad_eventos, resultado_final,
              fecha_registro, fecha_termino
         FROM postventa.postventa_datos_kpi
        WHERE id_reclamo = $1`,
      [idReclamo],
    );

    const fila = filas[0];
    if (!fila) return null;

    return {
      idReclamo: Number(fila.id_reclamo),
      idVenta: Number(fila.id_venta),
      idCliente: Number(fila.id_cliente),
      tipoSolicitud: fila.tipo_solicitud ? String(fila.tipo_solicitud) : null,
      estadoActual: String(fila.estado_actual ?? ''),
      casoTerminal: Boolean(fila.caso_terminal),
      cantidadEventos: Number(fila.cantidad_eventos ?? 0),
      resultadoFinal: fila.resultado_final ? String(fila.resultado_final) : null,
      fechaRegistro: fila.fecha_registro ? String(fila.fecha_registro) : null,
      fechaTermino: fila.fecha_termino ? String(fila.fecha_termino) : null,
    };
  }

  async findReembolsosByCliente(
    idCliente: number,
  ): Promise<PostventaReembolso[]> {
    const filas = await this.query<Record<string, unknown>>(
      `SELECT re.id_reembolso, re.id_reclamo, re.monto_reembolsado,
              re.estado, re.fecha_solicitud
         FROM postventa.reembolso re
         JOIN postventa.reclamo r ON r.id_reclamo = re.id_reclamo
        WHERE r.id_cliente = $1
        ORDER BY re.fecha_solicitud DESC, re.id_reembolso DESC`,
      [idCliente],
    );

    return filas.map((fila) => ({
      idReembolso: Number(fila.id_reembolso),
      idReclamo: Number(fila.id_reclamo),
      montoReembolsado: Number(fila.monto_reembolsado),
      estado: String(fila.estado ?? ''),
      fechaSolicitud: String(fila.fecha_solicitud),
    }));
  }

  async findDevolucionesByCliente(
    idCliente: number,
  ): Promise<PostventaDevolucion[]> {
    const filas = await this.queryOpcional<Record<string, unknown>>(
      `SELECT d.id_devolucion, d.id_reclamo, d.id_producto, d.cantidad,
              d.fecha_devolucion, d.motivo, r.estado AS estado_reclamo
         FROM postventa.devolucion d
         JOIN postventa.reclamo r ON r.id_reclamo = d.id_reclamo
        WHERE r.id_cliente = $1
        ORDER BY d.fecha_devolucion DESC, d.id_devolucion DESC`,
      [idCliente],
    );

    return filas.map((fila) => ({
      idDevolucion: Number(fila.id_devolucion),
      idReclamo: Number(fila.id_reclamo),
      idProducto: Number(fila.id_producto),
      cantidad: Number(fila.cantidad),
      fechaDevolucion: String(fila.fecha_devolucion),
      motivo: String(fila.motivo ?? ''),
      estadoReclamo: String(fila.estado_reclamo ?? ''),
    }));
  }

  async findCambiosByCliente(idCliente: number): Promise<PostventaCambio[]> {
    const filas = await this.queryOpcional<Record<string, unknown>>(
      `SELECT c.id_cambio, c.id_reclamo, c.id_producto_nuevo, c.justificacion,
              r.estado AS estado_reclamo
         FROM postventa.cambio_producto c
         JOIN postventa.reclamo r ON r.id_reclamo = c.id_reclamo
        WHERE r.id_cliente = $1
        ORDER BY c.id_cambio DESC`,
      [idCliente],
    );

    return filas.map((fila) => ({
      idCambio: Number(fila.id_cambio),
      idReclamo: Number(fila.id_reclamo),
      idProductoNuevo: Number(fila.id_producto_nuevo),
      justificacion: String(fila.justificacion ?? ''),
      estadoReclamo: String(fila.estado_reclamo ?? ''),
    }));
  }

  private async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    try {
      return await this.dataSource.query<T[]>(sql, params);
    } catch (error) {
      this.logger.warn(
        `No se pudo leer postventa: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new MaestroNoDisponibleError(
        'No se pudo leer los datos de Postventa',
      );
    }
  }

  /** Lectura degradable: si la tabla no existe devuelve [] sin romper la ficha. */
  private async queryOpcional<T>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    try {
      return await this.dataSource.query<T[]>(sql, params);
    } catch (error) {
      this.logger.warn(
        `Dato opcional de Postventa no disponible: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return [];
    }
  }
}
