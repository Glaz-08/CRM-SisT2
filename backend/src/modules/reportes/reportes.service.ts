import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface EstadoRow {
  estado: string;
  total: number;
}

export interface TiempoRespuestaRow {
  promedioDias: number | null;
  completados: number;
}

export interface CasoAbiertoRow {
  idEmpleado: number;
  abiertos: number;
}

export interface CanalRow {
  canal: string;
  total: number;
}

export interface ResumenReporte {
  generadoEn: string;
  seguimientosPorEstado: EstadoRow[];
  tiempoRespuestaPromedioDias: number | null;
  seguimientosCompletados: number;
  casosAbiertosPorEmpleado: CasoAbiertoRow[];
  interaccionesPorCanal: CanalRow[];
}

export interface IndicadorPorcentaje {
  numerador: number;
  denominador: number;
  porcentaje: number | null;
}

/** KPIs nuevos de la fase 3 (tarea 3C.1). */
export interface KpisCrm {
  generadoEn: string;
  seguimientosDentroDePlazo: IndicadorPorcentaje;
  tiempoRealRespuestaDias: number | null;
  tasaRespuestaEncuestas: IndicadorPorcentaje;
  csat: IndicadorPorcentaje;
  reclamosCada100Pedidos: number | null;
  clientesPorSegmento: { tramo: string; total: number }[];
  clientesPotenciales: number;
  clientesReactivados: number;
}

function indicador(numerador: number, denominador: number): IndicadorPorcentaje {
  return {
    numerador,
    denominador,
    porcentaje:
      denominador > 0
        ? Math.round((numerador / denominador) * 10000) / 100
        : null,
  };
}

/**
 * Calcula métricas agregadas directamente en PostgreSQL.
 * El tiempo de respuesta es planificado (`fecha_programada - fecha`), no real.
 */
@Injectable()
export class ReportesService {
  constructor(private readonly dataSource: DataSource) {}

  /** Ejecuta las cuatro consultas de métricas en paralelo. */
  async resumen(): Promise<ResumenReporte> {
    const [porEstado, tiempoRespuesta, casosAbiertos, porCanal] =
      await Promise.all([
        this.dataSource.query<EstadoRow[]>(`
          SELECT e.codigo AS estado, COUNT(*)::int AS total
          FROM crm.seguimiento_crm s
          JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
          GROUP BY e.codigo
          ORDER BY e.codigo
        `),
        this.dataSource.query<TiempoRespuestaRow[]>(`
          SELECT
            ROUND(AVG(s.fecha_programada - i.fecha)::numeric, 2)::float AS "promedioDias",
            COUNT(*)::int AS "completados"
          FROM crm.seguimiento_crm s
          JOIN crm.interaccion_crm i
            ON i.id_interaccion = s.id_interaccion
          JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
          WHERE e.codigo = 'completado'
        `),
        this.dataSource.query<CasoAbiertoRow[]>(`
          SELECT i.id_empleado AS "idEmpleado", COUNT(*)::int AS "abiertos"
          FROM crm.seguimiento_crm s
          JOIN crm.interaccion_crm i
            ON i.id_interaccion = s.id_interaccion
          JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
          WHERE e.codigo IN ('pendiente', 'en_proceso')
          GROUP BY i.id_empleado
          ORDER BY "abiertos" DESC, i.id_empleado ASC
        `),
        this.dataSource.query<CanalRow[]>(`
          SELECT c.codigo AS canal, COUNT(*)::int AS "total"
          FROM crm.interaccion_crm i
          JOIN crm.canal c ON c.id_canal = i.id_canal
          GROUP BY c.codigo
          ORDER BY "total" DESC, c.codigo ASC
        `),
      ]);

    const tiempo = tiempoRespuesta[0];

    return {
      generadoEn: new Date().toISOString(),
      seguimientosPorEstado: porEstado,
      tiempoRespuestaPromedioDias: tiempo?.promedioDias ?? null,
      seguimientosCompletados: tiempo?.completados ?? 0,
      casosAbiertosPorEmpleado: casosAbiertos,
      interaccionesPorCanal: porCanal,
    };
  }

  /** KPIs de la fase 3: plazos, encuestas, CSAT, reclamos y segmentos. */
  async kpis(): Promise<KpisCrm> {
    const [plazo, tiempo, encuestas, csat, reclamos, segmentos, potenciales, reactivados] =
      await Promise.all([
        this.dataSource.query<{ en_plazo: number; total: number }[]>(`
          SELECT count(*) FILTER (
                   WHERE t.venc IS NULL OR t.completado_en <= t.venc
                 )::int AS en_plazo,
                 count(*)::int AS total
            FROM (
              SELECT s.id_seguimiento_crm,
                     s.fecha_vencimiento AS venc,
                     MIN(h.fecha) FILTER (
                       WHERE en.codigo = 'completado'
                     )::date AS completado_en
                FROM crm.seguimiento_crm s
                JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
                LEFT JOIN crm.seguimiento_estado_hist h
                  ON h.id_seguimiento = s.id_seguimiento_crm
                LEFT JOIN crm.estado_seguimiento en
                  ON en.id_estado = h.id_estado_nuevo
               WHERE e.codigo = 'completado'
               GROUP BY s.id_seguimiento_crm, s.fecha_vencimiento
            ) t
        `),
        this.dataSource.query<{ promedioDias: number | null }[]>(`
          SELECT ROUND(AVG(h.fecha::date - i.fecha)::numeric, 2)::float
                   AS "promedioDias"
            FROM crm.seguimiento_crm s
            JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
            JOIN crm.seguimiento_estado_hist h
              ON h.id_seguimiento = s.id_seguimiento_crm
            JOIN crm.estado_seguimiento e ON e.id_estado = h.id_estado_nuevo
           WHERE e.codigo = 'completado'
        `),
        this.dataSource.query<{ respondidas: number; total: number }[]>(`
          SELECT count(*) FILTER (WHERE estado = 'respondida')::int AS respondidas,
                 count(*)::int AS total
            FROM crm.encuesta_recepcion
        `),
        this.dataSource.query<{ bien: number; respondidas: number }[]>(`
          SELECT count(*) FILTER (WHERE r.codigo = 'me_llego_bien')::int AS bien,
                 count(*)::int AS respondidas
            FROM crm.encuesta_recepcion e
            JOIN crm.resultado r ON r.id_resultado = e.id_resultado
           WHERE e.estado = 'respondida'
        `),
        this.safeQuery<{ reclamos: number; pedidos: number }[]>(`
          SELECT (SELECT count(*) FROM postventa.reclamo)::int AS reclamos,
                 (SELECT count(*) FROM ecommerce_ventas.ecom_pedido)::int AS pedidos
        `),
        this.dataSource.query<{ tramo: string; total: number }[]>(`
          SELECT tramo, count(*)::int AS total
            FROM crm.cliente_segmento
           GROUP BY tramo
           ORDER BY tramo
        `),
        this.dataSource.query<{ total: number }[]>(`
          SELECT count(*)::int AS total
            FROM crm.cliente_segmento
           WHERE es_potencial
        `),
        this.safeQuery<{ total: number }[]>(`
          WITH p AS (
            SELECT id_cliente, fecha_pedido,
                   lag(fecha_pedido) OVER (
                     PARTITION BY id_cliente ORDER BY fecha_pedido
                   ) AS previa
              FROM ecommerce_ventas.ecom_pedido
          )
          SELECT count(DISTINCT id_cliente)::int AS total
            FROM p
           WHERE fecha_pedido >= CURRENT_DATE - 30
             AND previa IS NOT NULL
             AND fecha_pedido - previa > 90
        `),
      ]);

    const plazoFila = plazo[0] ?? { en_plazo: 0, total: 0 };
    const encuestasFila = encuestas[0] ?? { respondidas: 0, total: 0 };
    const csatFila = csat[0] ?? { bien: 0, respondidas: 0 };
    const reclamosFila = reclamos[0];

    return {
      generadoEn: new Date().toISOString(),
      seguimientosDentroDePlazo: indicador(
        Number(plazoFila.en_plazo),
        Number(plazoFila.total),
      ),
      tiempoRealRespuestaDias: tiempo[0]?.promedioDias ?? null,
      tasaRespuestaEncuestas: indicador(
        Number(encuestasFila.respondidas),
        Number(encuestasFila.total),
      ),
      csat: indicador(Number(csatFila.bien), Number(csatFila.respondidas)),
      reclamosCada100Pedidos:
        reclamosFila && Number(reclamosFila.pedidos) > 0
          ? Math.round(
              (Number(reclamosFila.reclamos) / Number(reclamosFila.pedidos)) *
                10000,
            ) / 100
          : null,
      clientesPorSegmento: segmentos,
      clientesPotenciales: Number(potenciales[0]?.total ?? 0),
      clientesReactivados: Number(reactivados[0]?.total ?? 0),
    };
  }

  private async safeQuery<T>(sql: string): Promise<T> {
    try {
      return await this.dataSource.query<T>(sql);
    } catch {
      return [] as unknown as T;
    }
  }
}
