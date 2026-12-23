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
  ltvPromedio: number | null;
  ticketPromedioGlobal: number | null;
  tasaRecompra: IndicadorPorcentaje;
  tasaChurn: IndicadorPorcentaje;
  clientesRecuperados: number;
  ventasPorCategoria: { categoria: string; total: number }[];
  clientesPorCategoria: { categoria: string; total: number }[];
  ventasPorTipoCliente: { tipo: string; total: number }[];
  cotizacionesPorEstado: { estado: string; total: number }[];
  clientesPorEstadoCicloVida: { estado: string; total: number }[];
  tasaDevolucion: number | null;
  tasaCambio: number | null;
  /** Promedio de las reseñas (0–5); null si no hay reseñas. */
  calificacionPromedio: number | null;
  totalResenas: number;
  /** Reseñas con calificación >= 4 sobre el total de reseñas. */
  resenasPositivas: IndicadorPorcentaje;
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
          -- No terminales incluye vencido/escalado; se atribuye a i.id_empleado (empleado inicial).
          WHERE NOT e.es_terminal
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
    const [
      plazo,
      tiempo,
      encuestas,
      csat,
      reclamos,
      segmentos,
      potenciales,
      reactivados,
      ltv,
      ticketGlobal,
      recompra,
      churn,
      recuperados,
      ventasPorCategoria,
      clientesPorCategoria,
      ventasPorTipo,
      cotizaciones,
      porEstadoVida,
      devoluciones,
      cambios,
      resenas,
    ] = await Promise.all([
        this.dataSource.query<{ en_plazo: number; total: number }[]>(`
          SELECT count(*) FILTER (
                   WHERE t.completado_en <= t.venc
                 )::int AS en_plazo,
                 count(*)::int AS total
            FROM (
              SELECT s.id_seguimiento_crm,
                     COALESCE(s.fecha_vencimiento, s.fecha_programada) AS venc,
                     MIN((h.fecha AT TIME ZONE 'America/Santiago')::date)
                       FILTER (
                         WHERE en.codigo = 'completado'
                       ) AS completado_en
                FROM crm.seguimiento_crm s
                JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
                LEFT JOIN crm.seguimiento_estado_hist h
                  ON h.id_seguimiento = s.id_seguimiento_crm
                LEFT JOIN crm.estado_seguimiento en
                  ON en.id_estado = h.id_estado_nuevo
               WHERE e.codigo = 'completado'
               GROUP BY s.id_seguimiento_crm,
                         COALESCE(s.fecha_vencimiento, s.fecha_programada)
            ) t
        `),
        this.dataSource.query<{ promedioDias: number | null }[]>(`
          SELECT ROUND(AVG(t.completado_en - i.fecha)::numeric, 2)::float
                   AS "promedioDias"
            FROM (
              SELECT s.id_seguimiento_crm,
                     MIN((h.fecha AT TIME ZONE 'America/Santiago')::date)
                       AS completado_en
                FROM crm.seguimiento_crm s
                JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
                LEFT JOIN crm.seguimiento_estado_hist h
                  ON h.id_seguimiento = s.id_seguimiento_crm
                LEFT JOIN crm.estado_seguimiento en
                  ON en.id_estado = h.id_estado_nuevo
               WHERE e.codigo = 'completado'
                 AND en.codigo = 'completado'
               GROUP BY s.id_seguimiento_crm
            ) t
            JOIN crm.seguimiento_crm s
              ON s.id_seguimiento_crm = t.id_seguimiento_crm
            JOIN crm.interaccion_crm i ON i.id_interaccion = s.id_interaccion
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
             WHERE lower(estado) IN ('pagada', 'enviada', 'entregada')
          )
          SELECT count(DISTINCT id_cliente)::int AS total
            FROM p
           WHERE previa IS NOT NULL
             AND fecha_pedido - previa > 90
             AND fecha_pedido >= (now() AT TIME ZONE 'America/Santiago')::date - 30
        `),
        this.safeQuery<{ promedio: number | null }[]>(`
          -- LTV solo sobre compradores: las cuentas sin compras diluyen el promedio.
          SELECT round(avg(gasto_total)::numeric, 2)::float AS promedio
            FROM crm.cliente_segmento
           WHERE pedidos > 0
        `),
        this.safeQuery<{ promedio: number | null }[]>(`
          -- AOV ponderado por pedidos (no promedio de tickets por cliente).
          SELECT round((sum(gasto_total)::numeric
                        / NULLIF(sum(pedidos), 0)), 2)::float AS promedio
            FROM crm.cliente_segmento
           WHERE pedidos > 0
        `),
        this.safeQuery<{ recurrentes: number; compradores: number }[]>(`
          SELECT count(*) FILTER (WHERE pedidos >= 2)::int AS recurrentes,
                 count(*) FILTER (WHERE pedidos >= 1)::int AS compradores
            FROM crm.cliente_segmento
        `),
        this.safeQuery<{ inactivos: number; total: number }[]>(`
          SELECT count(*) FILTER (WHERE ec.codigo = 'inactivo')::int AS inactivos,
                 count(*)::int AS total
            FROM crm.cliente_estado ce
            JOIN crm.estado_cliente ec ON ec.id_estado = ce.id_estado
            JOIN crm.cliente_segmento cs
              ON cs.id_cliente = ce.id_cliente AND cs.pedidos > 0
        `),
        this.safeQuery<{ total: number }[]>(`
          SELECT count(*)::int AS total
            FROM crm.cliente_estado ce
            JOIN crm.estado_cliente ec ON ec.id_estado = ce.id_estado
           WHERE ec.codigo = 'recuperado'
        `),
        this.safeQuery<{ categoria: string; total: number }[]>(`
          SELECT CASE
                   WHEN es_potencial AND tramo = 'alto' THEN 'premium'
                   WHEN es_potencial AND tramo = 'medio' THEN 'gold'
                   ELSE 'basico'
                 END AS categoria,
                 round(sum(gasto_total)::numeric, 2)::float AS total
            FROM crm.cliente_segmento
           GROUP BY 1
           ORDER BY 1
        `),
        this.safeQuery<{ categoria: string; total: number }[]>(`
          SELECT CASE
                   WHEN es_potencial AND tramo = 'alto' THEN 'premium'
                   WHEN es_potencial AND tramo = 'medio' THEN 'gold'
                   ELSE 'basico'
                 END AS categoria,
                 count(*)::int AS total
            FROM crm.cliente_segmento
           GROUP BY 1
           ORDER BY 1
        `),
        this.safeQuery<{ tipo: string; total: number }[]>(`
          SELECT COALESCE(tc.nombre, 'Sin tipo') AS tipo,
                 round(sum(cs.gasto_total)::numeric, 2)::float AS total
            FROM crm.cliente_segmento cs
            LEFT JOIN master.cliente c ON c.id_cliente = cs.id_cliente
            LEFT JOIN crm.tipo_cliente tc ON tc.id_tipo_cliente = c.id_tipo_cliente
           GROUP BY 1
           ORDER BY 1
        `),
        this.safeQuery<{ estado: string; total: number }[]>(`
          SELECT ei.codigo AS estado, count(*)::int AS total
            FROM crm.interaccion_crm i
            JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
            JOIN crm.estado_interaccion ei ON ei.id_estado = i.id_estado
           WHERE t.codigo = 'solicitud_cotizacion'
           GROUP BY ei.codigo
           ORDER BY ei.codigo
        `),
        this.safeQuery<{ estado: string; total: number }[]>(`
          SELECT ec.codigo AS estado, count(*)::int AS total
            FROM crm.cliente_estado ce
            JOIN crm.estado_cliente ec ON ec.id_estado = ce.id_estado
           GROUP BY ec.codigo
           ORDER BY ec.codigo
        `),
        this.safeQuery<{ devoluciones: number; pedidos: number }[]>(`
          SELECT (SELECT count(*) FROM postventa.devolucion)::int AS devoluciones,
                 (SELECT count(*) FROM ecommerce_ventas.ecom_pedido)::int AS pedidos
        `),
        this.safeQuery<{ cambios: number; pedidos: number }[]>(`
          SELECT (SELECT count(*) FROM postventa.cambio_producto)::int AS cambios,
                 (SELECT count(*) FROM ecommerce_ventas.ecom_pedido)::int AS pedidos
        `),
        this.safeQuery<{ total: number; promedio: number | null; positivas: number }[]>(`
          SELECT count(*)::int AS total,
                 round(avg(calificacion), 2)::float AS promedio,
                 count(*) FILTER (WHERE calificacion >= 4)::int AS positivas
            FROM crm.user_review
        `),
      ]);

    const plazoFila = plazo[0] ?? { en_plazo: 0, total: 0 };
    const encuestasFila = encuestas[0] ?? { respondidas: 0, total: 0 };
    const csatFila = csat[0] ?? { bien: 0, respondidas: 0 };
    const reclamosFila = reclamos[0];
    const recompraFila = recompra[0] ?? { recurrentes: 0, compradores: 0 };
    const churnFila = churn[0] ?? { inactivos: 0, total: 0 };
    const devolucionesFila = devoluciones[0];
    const cambiosFila = cambios[0];
    const resenasFila = resenas[0] ?? { total: 0, promedio: null, positivas: 0 };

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
      ltvPromedio: ltv[0]?.promedio ?? null,
      ticketPromedioGlobal: ticketGlobal[0]?.promedio ?? null,
      tasaRecompra: indicador(
        Number(recompraFila.recurrentes),
        Number(recompraFila.compradores),
      ),
      tasaChurn: indicador(Number(churnFila.inactivos), Number(churnFila.total)),
      clientesRecuperados: Number(recuperados[0]?.total ?? 0),
      ventasPorCategoria: ventasPorCategoria,
      clientesPorCategoria: clientesPorCategoria,
      ventasPorTipoCliente: ventasPorTipo,
      cotizacionesPorEstado: cotizaciones,
      clientesPorEstadoCicloVida: porEstadoVida,
      tasaDevolucion:
        devolucionesFila && Number(devolucionesFila.pedidos) > 0
          ? Math.round(
              (Number(devolucionesFila.devoluciones) /
                Number(devolucionesFila.pedidos)) *
                10000,
            ) / 100
          : null,
      tasaCambio:
        cambiosFila && Number(cambiosFila.pedidos) > 0
          ? Math.round(
              (Number(cambiosFila.cambios) / Number(cambiosFila.pedidos)) * 10000,
            ) / 100
          : null,
      calificacionPromedio: resenasFila.promedio ?? null,
      totalResenas: Number(resenasFila.total),
      resenasPositivas: indicador(
        Number(resenasFila.positivas),
        Number(resenasFila.total),
      ),
    };
  }

  private async safeQuery<T>(sql: string): Promise<T> {
    try {
      const filas = await this.dataSource.query<T>(sql);
      return (filas ?? []) as unknown as T;
    } catch {
      return [] as unknown as T;
    }
  }
}
