import { useState, type ReactNode } from 'react'
import { formatDateTime } from '../api/date'
import { endpoints } from '../api/endpoints'
import { ErrorState, LoadingState } from '../components/ui/AsyncState'
import { KpiDetalleModal, type SolicitudDetalle } from '../components/reportes/KpiDetalleModal'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { ESTADO_LABELS } from '../components/ui/StatusBadge'
import type { EstadoSeguimiento } from '../api/types'
import { button, feedback, stat } from '../styles/ui'
import { cx } from '../styles/cx'

type BarItem = {
  label: string
  value: number
  key?: string
}

const CATEGORIA_LABEL: Record<string, string> = {
  premium: 'Premium',
  gold: 'Gold',
  basico: 'Básico',
}

/** Tarjeta clicable que abre el detalle del KPI; `extra` permite desgloses por grupo sin anidar botones. */
function Tarjeta({
  label,
  value,
  detail,
  onClick,
  extra,
}: {
  label: string
  value: ReactNode
  detail: ReactNode
  onClick: () => void
  extra?: ReactNode
}) {
  return (
    <div className={cx(stat.card, 'transition-colors hover:border-brick/40')}>
      <button
        type="button"
        onClick={onClick}
        className="flex flex-1 flex-col gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brick"
        aria-label={`Ver detalle de ${label}`}
      >
        <span className={stat.label}>{label}</span>
        <span className={stat.value}>{value}</span>
        <span className={stat.detail}>{detail}</span>
        <span className="mt-1 text-xs font-medium text-brick-dark">Ver detalle →</span>
      </button>
      {extra}
    </div>
  )
}

/** Barras de distribución; `onSelect` abre el detalle filtrado al grupo pulsado. */
function BarList({
  items,
  emptyMessage,
  onSelect,
}: {
  items: BarItem[]
  emptyMessage: string
  onSelect?: (item: BarItem) => void
}) {
  if (items.length === 0) {
    return <p className={feedback.info}>{emptyMessage}</p>
  }

  const max = Math.max(1, ...items.map((item) => item.value))

  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => {
        const contenido = (
          <>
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
          </>
        )
        return (
          <li key={item.key ?? item.label} className="flex flex-col gap-1">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex w-full flex-col gap-1 rounded-lg text-left outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-brick"
                aria-label={`Ver detalle de ${item.label}`}
              >
                {contenido}
              </button>
            ) : (
              contenido
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Reportes: métricas de seguimientos, tiempos y canales, con detalle por KPI. */
export function ReportesPage() {
  const reporte = useApiResource(() => endpoints.reportes.resumen(), [])
  const kpis = useApiResource(() => endpoints.reportes.kpis(), [])
  const nombres = useNombres()
  const [detalle, setDetalle] = useState<SolicitudDetalle | null>(null)

  const abrir = (id: string, bucket?: string, bucketLabel?: string) =>
    setDetalle({ id, bucket, bucketLabel })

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
        <Tarjeta
          label="Seguimientos"
          value={totalSeguimientos}
          detail="Total registrado en todos los estados"
          onClick={() => abrir('seguimientosTotales')}
        />
        <Tarjeta
          label="Completados"
          value={data.seguimientosCompletados}
          detail="Con medición de tiempo disponible"
          onClick={() => abrir('seguimientosCompletados')}
        />
        <Tarjeta
          label="Tiempo promedio planificado"
          value={data.tiempoRespuestaPromedioDias === null ? '—' : `${data.tiempoRespuestaPromedioDias} d`}
          detail="Días planificados entre interacción y seguimiento"
          onClick={() => abrir('tiempoRespuestaPromedioDias')}
        />
        <Tarjeta
          label="Casos abiertos"
          value={totalAbiertos}
          detail="Pendientes, en proceso, vencidos o escalados"
          onClick={() => abrir('casosAbiertos')}
        />
        <Tarjeta
          label="Interacciones"
          value={totalInteracciones}
          detail="Contactos agrupados por canal"
          onClick={() => abrir('interaccionesTotales')}
        />
        <Tarjeta
          label="Responsables con casos"
          value={data.casosAbiertosPorEmpleado.length}
          detail="Empleados de la interacción de origen con seguimientos abiertos"
          onClick={() => abrir('casosAbiertosPorEmpleado')}
        />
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
            <Tarjeta
              label="Seguimientos dentro de plazo"
              value={`${kpis.data.seguimientosDentroDePlazo.porcentaje ?? '—'}%`}
              detail={`Completados dentro de plazo: ${kpis.data.seguimientosDentroDePlazo.numerador} de ${kpis.data.seguimientosDentroDePlazo.denominador} (vencimiento o fecha programada)`}
              onClick={() => abrir('seguimientosDentroDePlazo')}
            />
            <Tarjeta
              label="Tiempo real de respuesta"
              value={`${kpis.data.tiempoRealRespuestaDias ?? '—'} d`}
              detail="Desde la interacción hasta completar"
              onClick={() => abrir('tiempoRealRespuestaDias')}
            />
            <Tarjeta
              label="Tasa de respuesta"
              value={`${kpis.data.tasaRespuestaEncuestas.porcentaje ?? '—'}%`}
              detail="Encuestas de recepción respondidas"
              onClick={() => abrir('tasaRespuestaEncuestas')}
            />
            <Tarjeta
              label="CSAT"
              value={`${kpis.data.csat.porcentaje ?? '—'}%`}
              detail="«Me llegó bien» sobre respuestas"
              onClick={() => abrir('csat')}
            />
            <Tarjeta
              label="Calificación promedio"
              value={kpis.data.calificacionPromedio === null ? '—' : `★ ${kpis.data.calificacionPromedio.toFixed(1)}`}
              detail="Reseñas de clientes (0–5)"
              onClick={() => abrir('calificacionPromedio')}
            />
            <Tarjeta
              label="Total reseñas"
              value={kpis.data.totalResenas}
              detail="Registradas en el portal de clientes"
              onClick={() => abrir('totalResenas')}
            />
            <Tarjeta
              label="Reseñas positivas"
              value={`${kpis.data.resenasPositivas.porcentaje ?? '—'}%`}
              detail={`${kpis.data.resenasPositivas.numerador} de ${kpis.data.resenasPositivas.denominador} con calificación ≥ 4`}
              onClick={() => abrir('resenasPositivas')}
            />
            <Tarjeta
              label="Reclamos cada 100 pedidos"
              value={kpis.data.reclamosCada100Pedidos ?? '—'}
              detail="Postventa sobre E-Commerce"
              onClick={() => abrir('reclamosCada100Pedidos')}
            />
            <Tarjeta
              label="Clientes potenciales"
              value={kpis.data.clientesPotenciales}
              detail="Cartera por tramo (incluye sin compras)"
              onClick={() => abrir('clientesPotenciales')}
              extra={
                <div className="flex flex-wrap gap-2 text-xs">
                  {kpis.data.clientesPorSegmento.map((row) => (
                    <button
                      key={row.tramo}
                      type="button"
                      onClick={() => abrir('clientesPorSegmento', row.tramo, row.tramo)}
                      className="underline decoration-dotted hover:text-ink"
                    >
                      {row.tramo}: {row.total}
                    </button>
                  ))}
                </div>
              }
            />
            <Tarjeta
              label="Clientes reactivados"
              value={kpis.data.clientesReactivados}
              detail="Compraron tras más de 90 días"
              onClick={() => abrir('clientesReactivados')}
            />
            <Tarjeta
              label="LTV promedio"
              value={kpis.data.ltvPromedio === null ? '—' : `$${kpis.data.ltvPromedio.toLocaleString('es-CL')}`}
              detail="Gasto total acumulado por cliente con compras"
              onClick={() => abrir('ltvPromedio')}
            />
            <Tarjeta
              label="Ticket promedio global"
              value={kpis.data.ticketPromedioGlobal === null ? '—' : `$${kpis.data.ticketPromedioGlobal.toLocaleString('es-CL')}`}
              detail="AOV: gasto total / pedidos completados"
              onClick={() => abrir('ticketPromedioGlobal')}
            />
            <Tarjeta
              label="Tasa de recompra"
              value={`${kpis.data.tasaRecompra.porcentaje ?? '—'}%`}
              detail={`${kpis.data.tasaRecompra.numerador} de ${kpis.data.tasaRecompra.denominador} clientes`}
              onClick={() => abrir('tasaRecompra')}
            />
            <Tarjeta
              label="Churn (inactivos)"
              value={`${kpis.data.tasaChurn.porcentaje ?? '—'}%`}
              detail="Inactivos con compras sobre clientes con compras"
              onClick={() => abrir('tasaChurn')}
            />
            <Tarjeta
              label="Clientes recuperados"
              value={kpis.data.clientesRecuperados}
              detail="Estado «Recuperado» del ciclo de vida"
              onClick={() => abrir('clientesRecuperados')}
            />
            <Tarjeta
              label="Devoluciones / 100 pedidos"
              value={kpis.data.tasaDevolucion ?? '—'}
              detail="Postventa sobre E-Commerce"
              onClick={() => abrir('tasaDevolucion')}
            />
            <Tarjeta
              label="Cambios / 100 pedidos"
              value={kpis.data.tasaCambio ?? '—'}
              detail="Postventa sobre E-Commerce"
              onClick={() => abrir('tasaCambio')}
            />
            <Tarjeta
              label="Ventas por categoría de potencial"
              value={kpis.data.ventasPorCategoria.length === 0 ? '—' : ''}
              detail="Gasto total por categoría de la cartera"
              onClick={() => abrir('ventasPorCategoria')}
              extra={
                <div className="flex flex-wrap gap-2 text-xs">
                  {kpis.data.ventasPorCategoria.map((row) => (
                    <button
                      key={row.categoria}
                      type="button"
                      onClick={() => abrir('ventasPorCategoria', row.categoria, CATEGORIA_LABEL[row.categoria] ?? row.categoria)}
                      className="underline decoration-dotted hover:text-ink"
                    >
                      {CATEGORIA_LABEL[row.categoria] ?? row.categoria}: ${row.total.toLocaleString('es-CL')}
                    </button>
                  ))}
                </div>
              }
            />
            <Tarjeta
              label="Ventas B2C / B2B"
              value=""
              detail="Gasto total separando personas y empresas"
              onClick={() => abrir('ventasPorTipoCliente')}
              extra={
                <div className="flex flex-wrap gap-2 text-xs">
                  {kpis.data.ventasPorTipoCliente.map((row) => (
                    <button
                      key={row.tipo}
                      type="button"
                      onClick={() => abrir('ventasPorTipoCliente', row.tipo, row.tipo)}
                      className="underline decoration-dotted hover:text-ink"
                    >
                      {row.tipo}: ${row.total.toLocaleString('es-CL')}
                    </button>
                  ))}
                </div>
              }
            />
          </div>
        )}
      </Panel>

      <div id="reportes-distribucion" className="grid grid-cols-1 gap-4 scroll-mt-40 lg:grid-cols-2">
        <Panel title="Seguimientos por estado">
          <BarList
            items={data.seguimientosPorEstado.map((row) => ({
              key: row.estado,
              label: ESTADO_LABELS[row.estado as EstadoSeguimiento] ?? row.estado,
              value: row.total,
            }))}
            emptyMessage="Todavía no hay seguimientos registrados."
            onSelect={(item) => abrir('seguimientosPorEstado', item.key, item.label)}
          />
        </Panel>

        <Panel title="Interacciones por canal">
          <BarList
            items={data.interaccionesPorCanal.map((row) => ({
              key: row.canal,
              label: row.canal,
              value: row.total,
            }))}
            emptyMessage="Todavía no hay interacciones registradas."
            onSelect={(item) => abrir('interaccionesPorCanal', item.key, item.label)}
          />
        </Panel>

        <Panel title="Casos abiertos por empleado" className="lg:col-span-2">
          <BarList
            items={data.casosAbiertosPorEmpleado.map((row) => ({
              key: String(row.idEmpleado),
              label: nombres.empleado(row.idEmpleado),
              value: row.abiertos,
            }))}
            emptyMessage="No hay casos abiertos."
            onSelect={(item) => abrir('casosAbiertosPorEmpleado', item.key, item.label)}
          />
        </Panel>

        <Panel title="Clientes por categoría">
          <BarList
            items={(kpis.data?.clientesPorCategoria ?? []).map((row) => ({
              key: row.categoria,
              label: CATEGORIA_LABEL[row.categoria] ?? row.categoria,
              value: row.total,
            }))}
            emptyMessage="Todavía no hay datos de categorías."
            onSelect={(item) => abrir('clientesPorCategoria', item.key, item.label)}
          />
        </Panel>

        <Panel title="Cotizaciones por estado">
          <BarList
            items={(kpis.data?.cotizacionesPorEstado ?? []).map((row) => ({
              key: row.estado,
              label: ESTADO_LABELS[row.estado] ?? row.estado,
              value: row.total,
            }))}
            emptyMessage="Todavía no hay cotizaciones registradas."
            onSelect={(item) => abrir('cotizacionesPorEstado', item.key, item.label)}
          />
        </Panel>

        <Panel title="Clientes por estado del ciclo de vida" className="lg:col-span-2">
          <BarList
            items={(kpis.data?.clientesPorEstadoCicloVida ?? []).map((row) => ({
              key: row.estado,
              label: ESTADO_LABELS[row.estado] ?? row.estado,
              value: row.total,
            }))}
            emptyMessage="Todavía no hay datos del ciclo de vida."
            onSelect={(item) => abrir('clientesPorEstadoCicloVida', item.key, item.label)}
          />
        </Panel>
      </div>

      <p className="text-xs text-muted">
        El tiempo promedio se calcula con la fecha programada de los seguimientos completados.
      </p>

      <KpiDetalleModal
        solicitud={detalle}
        kpis={kpis.data}
        resumen={data}
        onClose={() => setDetalle(null)}
      />
    </>
  )
}
