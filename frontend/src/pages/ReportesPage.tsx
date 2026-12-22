import { formatDateTime } from '../api/date'
import { endpoints } from '../api/endpoints'
import { ErrorState, LoadingState } from '../components/ui/AsyncState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { ESTADO_LABELS } from '../components/ui/StatusBadge'
import type { EstadoSeguimiento } from '../api/types'
import { button, feedback, stat } from '../styles/ui'

type BarItem = {
  label: string
  value: number
}

function BarList({ items, emptyMessage }: { items: BarItem[]; emptyMessage: string }) {
  if (items.length === 0) {
    return <p className={feedback.info}>{emptyMessage}</p>
  }

  const max = Math.max(1, ...items.map((item) => item.value))

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.label} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">{item.label}</span>
            <span className="font-display font-semibold tabular-nums">{item.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-panel">
            <div
              className="h-full rounded-full bg-brick"
              style={{ width: `${Math.max(3, (item.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Reportes: métricas de seguimientos, tiempos y canales. */
export function ReportesPage() {
  const reporte = useApiResource(() => endpoints.reportes.resumen(), [])
  const kpis = useApiResource(() => endpoints.reportes.kpis(), [])
  const nombres = useNombres()

  if (reporte.loading) {
    return (
      <>
        <PageHeader title="Reportes" description="Métricas operativas del CRM." />
        <LoadingState label="Calculando métricas…" />
      </>
    )
  }

  if (reporte.error) {
    return (
      <>
        <PageHeader title="Reportes" description="Métricas operativas del CRM." />
        <ErrorState error={reporte.error} onRetry={reporte.reload} />
      </>
    )
  }

  const data = reporte.data
  if (!data) {
    return (
      <>
        <PageHeader title="Reportes" description="Métricas operativas del CRM." />
        <p className={feedback.info}>No hay datos disponibles para el reporte.</p>
      </>
    )
  }

  const totalSeguimientos = data.seguimientosPorEstado.reduce((sum, row) => sum + row.total, 0)
  const totalAbiertos = data.casosAbiertosPorEmpleado.reduce((sum, row) => sum + row.abiertos, 0)
  const totalInteracciones = data.interaccionesPorCanal.reduce((sum, row) => sum + row.total, 0)

  return (
    <>
      <PageHeader
        title="Reportes"
        description={`Actualizado el ${formatDateTime(data.generadoEn)}.`}
        actions={
          <button type="button" onClick={reporte.reload} className={button.primary}>
            Actualizar
          </button>
        }
      />

      <SectionNav
        items={[
          { id: 'reportes-resumen', label: 'Resumen' },
          { id: 'reportes-kpis', label: 'KPIs' },
          { id: 'reportes-distribucion', label: 'Distribución' },
        ]}
      />

      <div id="reportes-resumen" className={`${stat.grid} scroll-mt-40`}>
        <div className={stat.card}>
          <span className={stat.label}>Seguimientos</span>
          <span className={stat.value}>{totalSeguimientos}</span>
          <span className={stat.detail}>Total registrado en todos los estados</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Completados</span>
          <span className={stat.value}>{data.seguimientosCompletados}</span>
          <span className={stat.detail}>Con medición de tiempo disponible</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Tiempo promedio planificado</span>
          <span className={stat.value}>
            {data.tiempoRespuestaPromedioDias === null ? '—' : `${data.tiempoRespuestaPromedioDias} d`}
          </span>
          <span className={stat.detail}>Días planificados entre interacción y seguimiento</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Casos abiertos</span>
          <span className={stat.value}>{totalAbiertos}</span>
          <span className={stat.detail}>Pendientes, en proceso, vencidos o escalados</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Interacciones</span>
          <span className={stat.value}>{totalInteracciones}</span>
          <span className={stat.detail}>Contactos agrupados por canal</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Responsables con casos</span>
          <span className={stat.value}>{data.casosAbiertosPorEmpleado.length}</span>
          <span className={stat.detail}>Empleados de la interacción de origen con seguimientos abiertos</span>
        </div>
      </div>

      <Panel
        title="KPIs de la fase 3"
        id="reportes-kpis"
        actions={
          <button type="button" onClick={kpis.reload} className={button.secondary}>
            Actualizar KPIs
          </button>
        }
      >
        {kpis.error ? (
          <ErrorState error={kpis.error} onRetry={kpis.reload} />
        ) : !kpis.data ? (
          <LoadingState label="Calculando KPIs…" />
        ) : (
          <div className={stat.grid}>
            <div className={stat.card}>
              <span className={stat.label}>Seguimientos dentro de plazo</span>
              <span className={stat.value}>
                {kpis.data.seguimientosDentroDePlazo.porcentaje ?? '—'}%
              </span>
              <span className={stat.detail}>
                Completados dentro de plazo: {kpis.data.seguimientosDentroDePlazo.numerador} de{' '}
                {kpis.data.seguimientosDentroDePlazo.denominador} (vencimiento o fecha programada)
              </span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Tiempo real de respuesta</span>
              <span className={stat.value}>
                {kpis.data.tiempoRealRespuestaDias ?? '—'} d
              </span>
              <span className={stat.detail}>Desde la interacción hasta completar</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Tasa de respuesta</span>
              <span className={stat.value}>
                {kpis.data.tasaRespuestaEncuestas.porcentaje ?? '—'}%
              </span>
              <span className={stat.detail}>Encuestas de recepción respondidas</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>CSAT</span>
              <span className={stat.value}>{kpis.data.csat.porcentaje ?? '—'}%</span>
              <span className={stat.detail}>«Me llegó bien» sobre respuestas</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Calificación promedio</span>
              <span className={stat.value}>
                {kpis.data.calificacionPromedio === null ? '—' : `★ ${kpis.data.calificacionPromedio.toFixed(1)}`}
              </span>
              <span className={stat.detail}>Reseñas de clientes (0–5)</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Total reseñas</span>
              <span className={stat.value}>{kpis.data.totalResenas}</span>
              <span className={stat.detail}>Registradas en el portal de clientes</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Reseñas positivas</span>
              <span className={stat.value}>{kpis.data.resenasPositivas.porcentaje ?? '—'}%</span>
              <span className={stat.detail}>
                {kpis.data.resenasPositivas.numerador} de{' '}
                {kpis.data.resenasPositivas.denominador} con calificación ≥ 4
              </span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Reclamos cada 100 pedidos</span>
              <span className={stat.value}>{kpis.data.reclamosCada100Pedidos ?? '—'}</span>
              <span className={stat.detail}>Postventa sobre E-Commerce</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Clientes potenciales</span>
              <span className={stat.value}>{kpis.data.clientesPotenciales}</span>
              <span className={stat.detail}>
                Cartera por tramo (incluye sin compras):{' '}
                {kpis.data.clientesPorSegmento.map((row) => `${row.tramo}: ${row.total}`).join(', ')}
              </span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Clientes reactivados</span>
              <span className={stat.value}>{kpis.data.clientesReactivados}</span>
              <span className={stat.detail}>Compraron tras más de 90 días</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>LTV promedio</span>
              <span className={stat.value}>
                {kpis.data.ltvPromedio === null ? '—' : `$${kpis.data.ltvPromedio.toLocaleString('es-CL')}`}
              </span>
              <span className={stat.detail}>Gasto total acumulado por cliente con compras</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Ticket promedio global</span>
              <span className={stat.value}>
                {kpis.data.ticketPromedioGlobal === null ? '—' : `$${kpis.data.ticketPromedioGlobal.toLocaleString('es-CL')}`}
              </span>
              <span className={stat.detail}>AOV: gasto total / pedidos completados</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Tasa de recompra</span>
              <span className={stat.value}>{kpis.data.tasaRecompra.porcentaje ?? '—'}%</span>
              <span className={stat.detail}>
                {kpis.data.tasaRecompra.numerador} de {kpis.data.tasaRecompra.denominador} clientes
              </span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Churn (inactivos)</span>
              <span className={stat.value}>{kpis.data.tasaChurn.porcentaje ?? '—'}%</span>
              <span className={stat.detail}>Inactivos con compras sobre clientes con compras</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Clientes recuperados</span>
              <span className={stat.value}>{kpis.data.clientesRecuperados}</span>
              <span className={stat.detail}>Estado «Recuperado» del ciclo de vida</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Devoluciones / 100 pedidos</span>
              <span className={stat.value}>{kpis.data.tasaDevolucion ?? '—'}</span>
              <span className={stat.detail}>Postventa sobre E-Commerce</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Cambios / 100 pedidos</span>
              <span className={stat.value}>{kpis.data.tasaCambio ?? '—'}</span>
              <span className={stat.detail}>Postventa sobre E-Commerce</span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Ventas por categoría de potencial</span>
              <span className={stat.value}>
                {kpis.data.ventasPorCategoria.length === 0 ? '—' : ''}
              </span>
              <span className={stat.detail}>
                {kpis.data.ventasPorCategoria
                  .map((row) => `${row.categoria}: $${row.total.toLocaleString('es-CL')}`)
                  .join(' · ') || 'Sin datos'}
              </span>
            </div>
            <div className={stat.card}>
              <span className={stat.label}>Ventas B2C / B2B</span>
              <span className={stat.value} />
              <span className={stat.detail}>
                {kpis.data.ventasPorTipoCliente
                  .map((row) => `${row.tipo}: $${row.total.toLocaleString('es-CL')}`)
                  .join(' · ') || 'Sin datos'}
              </span>
            </div>
          </div>
        )}
      </Panel>

      <div id="reportes-distribucion" className="grid grid-cols-1 gap-4 scroll-mt-40 lg:grid-cols-2">
        <Panel title="Seguimientos por estado">
          <BarList
            items={data.seguimientosPorEstado.map((row) => ({ label: ESTADO_LABELS[row.estado as EstadoSeguimiento] ?? row.estado, value: row.total }))}
            emptyMessage="Todavía no hay seguimientos registrados."
          />
        </Panel>

        <Panel title="Interacciones por canal">
          <BarList
            items={data.interaccionesPorCanal.map((row) => ({ label: row.canal, value: row.total }))}
            emptyMessage="Todavía no hay interacciones registradas."
          />
        </Panel>

        <Panel title="Casos abiertos por empleado" className="lg:col-span-2">
          <BarList
            items={data.casosAbiertosPorEmpleado.map((row) => ({
              label: nombres.empleado(row.idEmpleado),
              value: row.abiertos,
            }))}
            emptyMessage="No hay casos abiertos."
          />
        </Panel>
      </div>

      <p className="text-xs text-muted">
        El tiempo promedio se calcula con la fecha programada de los seguimientos completados.
      </p>
    </>
  )
}
