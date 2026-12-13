import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { ApiError } from '../api/client'
import { formatDate, todayInSantiago } from '../api/date'
import { endpoints } from '../api/endpoints'
import type { EstadoSeguimientoCatalogo, Seguimiento } from '../api/types'
import { ErrorState, LoadingState } from '../components/ui/AsyncState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { button, feedback } from '../styles/ui'
import { cx } from '../styles/cx'

type StatusItemProps = {
  label: string
  okLabel: string
  loading: boolean
  error: ApiError | null
  ok: boolean
  onRetry: () => void
}

/** Fila compacta de estado del sistema, sin detalles técnicos. */
function StatusItem({ label, okLabel, loading, error, ok, onRetry }: StatusItemProps) {
  const healthy = !loading && !error && ok
  const tone = loading ? 'bg-panel-strong animate-pulse' : healthy ? 'bg-lego-green' : 'bg-brick'
  const status = loading ? 'Verificando…' : healthy ? okLabel : 'No disponible'

  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2">
      <span aria-hidden="true" className={cx('size-2.5 shrink-0 rounded-full', tone)} />
      <div className="flex flex-1 flex-col leading-tight">
        <span className="text-[11px] font-semibold text-muted">{label}</span>
        <span className="font-display text-sm font-bold text-ink">{status}</span>
      </div>
      {!loading && !healthy && (
        <button type="button" onClick={onRetry} className={button.small}>
          Reintentar
        </button>
      )}
    </div>
  )
}

function QueueStat({
  label,
  value,
  href,
  tone,
}: {
  label: string
  value: number
  href: string
  tone: string
}) {
  return (
    <Link
      to={href}
      className={cx(
        'flex flex-col gap-1 rounded-xl border border-line border-l-4 bg-white p-3 outline-none transition-colors hover:bg-panel/60 focus-visible:ring-2 focus-visible:ring-brick',
        tone,
      )}
    >
      <span className="text-[11px] font-semibold text-muted">{label}</span>
      <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
        {value}
      </span>
    </Link>
  )
}

function SignalRow({
  label,
  value,
  detail,
  href,
}: {
  label: string
  value: string | number
  detail?: string
  href: string
}) {
  return (
    <Link
      to={href}
      className="flex items-center justify-between gap-3 border-t border-line py-2 text-sm outline-none first:border-t-0 hover:text-brick-dark focus-visible:ring-2 focus-visible:ring-brick"
    >
      <span>
        <span className="block font-medium text-ink">{label}</span>
        {detail && <span className="text-xs text-muted">{detail}</span>}
      </span>
      <span className="font-display text-lg font-extrabold tabular-nums text-ink">
        {value}
      </span>
    </Link>
  )
}

/** Panel inicial: cola de trabajo del día y señales operativas del CRM. */
export function DashboardPage() {
  const nombres = useNombres()
  const seguimientos = useApiResource(() => endpoints.seguimientos.list(), [])
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])
  const resumen = useApiResource(() => endpoints.reportes.resumen(), [])
  const kpis = useApiResource(() => endpoints.reportes.kpis(), [])
  const historial = useApiResource(
    () => endpoints.historial.list({ limit: 6 }),
    [],
  )
  const health = useApiResource(() => endpoints.health.check(), [])
  const database = useApiResource(() => endpoints.health.db(), [])

  const hoy = todayInSantiago()
  const fechaLarga = useMemo(() => {
    const texto = new Intl.DateTimeFormat('es-CL', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Santiago',
    }).format(new Date())
    return texto.charAt(0).toUpperCase() + texto.slice(1)
  }, [])

  const estados = catalogos.data?.estadosSeguimiento ?? []
  const estadoPorId = useMemo(() => {
    const mapa = new Map<number, EstadoSeguimientoCatalogo>()
    for (const estado of estados) mapa.set(estado.idEstado, estado)
    return mapa
  }, [estados])

  const cola = useMemo(() => {
    const limite = new Date(`${hoy}T00:00:00.000Z`)
    limite.setUTCDate(limite.getUTCDate() + 7)
    const hasta = limite.toISOString().slice(0, 10)

    const abiertos = (seguimientos.data ?? []).filter((seguimiento) => {
      const estado = estadoPorId.get(seguimiento.idEstado)
      return !estado?.esTerminal
    })
    const vencimiento = (seguimiento: Seguimiento) =>
      seguimiento.fechaVencimiento ?? seguimiento.fechaProgramada

    const vencidos = abiertos
      .filter((seguimiento) => vencimiento(seguimiento) < hoy)
      .sort((a, b) => vencimiento(a).localeCompare(vencimiento(b)))
    const paraHoy = abiertos
      .filter((seguimiento) => vencimiento(seguimiento) === hoy)
      .sort((a, b) => vencimiento(a).localeCompare(vencimiento(b)))
    const proximos = abiertos
      .filter((seguimiento) => {
        const fecha = vencimiento(seguimiento)
        return fecha > hoy && fecha <= hasta
      })
      .sort((a, b) => vencimiento(a).localeCompare(vencimiento(b)))

    return {
      vencidos,
      paraHoy,
      proximos,
      lista: [...vencidos, ...paraHoy, ...proximos].slice(0, 6),
    }
  }, [seguimientos.data, estadoPorId, hoy])

  const casosAbiertos = useMemo(() => {
    const terminalPorCodigo = new Map(
      estados.map((estado) => [estado.codigo, estado.esTerminal]),
    )
    return (resumen.data?.seguimientosPorEstado ?? []).reduce(
      (total, fila) =>
        total + (terminalPorCodigo.get(fila.estado) === true ? 0 : fila.total),
      0,
    )
  }, [resumen.data, estados])

  const potenciales = kpis.data?.clientesPotenciales
  const tasaEncuestas = kpis.data?.tasaRespuestaEncuestas.porcentaje
  const csat = kpis.data?.csat.porcentaje
  const reclamos = kpis.data?.reclamosCada100Pedidos
  const eventos = historial.data?.items ?? []

  return (
    <>
      <PageHeader
        title="Hoy"
        description={`${fechaLarga} · tu cola de trabajo y las señales del CRM.`}
        actions={
          <>
            <Link to="/interacciones" className={button.primary}>
              Registrar interacción
            </Link>
            <Link to="/seguimientos" className={button.secondary}>
              Nuevo seguimiento
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Tu cola"
            description="Vencidos, para hoy y los próximos 7 días."
            actions={
              <Link to="/seguimientos" className={button.small}>
                Abrir cola completa
              </Link>
            }
          >
            <div className="grid grid-cols-3 gap-2">
              <QueueStat
                label="Vencidos"
                value={cola.vencidos.length}
                href="/seguimientos"
                tone="border-l-brick"
              />
              <QueueStat
                label="Para hoy"
                value={cola.paraHoy.length}
                href="/seguimientos"
                tone="border-l-stud"
              />
              <QueueStat
                label="Próximos 7 días"
                value={cola.proximos.length}
                href="/seguimientos"
                tone="border-l-lego-blue"
              />
            </div>

            {seguimientos.loading || catalogos.loading ? (
              <LoadingState label="Armando tu cola…" />
            ) : seguimientos.error ? (
              <ErrorState
                error={seguimientos.error}
                onRetry={seguimientos.reload}
              />
            ) : cola.lista.length === 0 ? (
              <p className={feedback.success}>
                Sin seguimientos vencidos ni para hoy. Buen trabajo.
              </p>
            ) : (
              <ol className="flex flex-col">
                {cola.lista.map((seguimiento) => {
                  const estado = estadoPorId.get(seguimiento.idEstado)
                  return (
                    <li
                      key={seguimiento.idSeguimientoCrm}
                      className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 first:border-t-0"
                    >
                      <div className="min-w-0">
                        <p className="font-display font-semibold text-ink">
                          {nombres.cliente(seguimiento.interaccion?.idCliente)}
                        </p>
                        <p className="line-clamp-1 text-sm text-muted">
                          {seguimiento.accionRequerida}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="whitespace-nowrap text-muted">
                          {formatDate(
                            seguimiento.fechaVencimiento ??
                              seguimiento.fechaProgramada,
                          )}
                        </span>
                        <StatusBadge estado={estado?.codigo ?? 'pendiente'} />
                        <Link
                          to="/seguimientos"
                          className="font-display font-bold text-brick-dark hover:underline"
                        >
                          Abrir
                        </Link>
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </Panel>

          <Panel
            title="Actividad reciente"
            description="Lo último que pasó con tus clientes."
            actions={
              <Link to="/historial" className={button.small}>
                Ver historial
              </Link>
            }
          >
            {historial.loading ? (
              <LoadingState label="Cargando actividad…" />
            ) : historial.error ? (
              <ErrorState
                error={historial.error}
                onRetry={historial.reload}
              />
            ) : eventos.length === 0 ? (
              <p className={feedback.info}>Todavía no hay actividad registrada.</p>
            ) : (
              <ol className="flex flex-col">
                {eventos.map((evento) => (
                  <li
                    key={evento.idHistorial}
                    className="border-t border-line py-2 text-sm first:border-t-0"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span>
                        {evento.origen ?? 'CRM'} ·{' '}
                        {evento.tipoEvento.replaceAll('_', ' ')}
                      </span>
                      <span>{formatDate(evento.fecha)}</span>
                    </div>
                    <p className="mt-1 text-ink">{evento.descripcion}</p>
                    <p className="text-xs text-muted">
                      {nombres.cliente(evento.idCliente)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel title="Señales" description="Lo que conviene mirar fuera de la cola.">
            <div className="flex flex-col">
              <SignalRow
                label="Clientes potenciales"
                value={potenciales ?? '—'}
                detail="Tramo medio o alto"
                href="/segmentos"
              />
              <SignalRow
                label="Encuestas respondidas"
                value={tasaEncuestas == null ? '—' : `${tasaEncuestas}%`}
                detail={
                  kpis.data
                    ? `${kpis.data.tasaRespuestaEncuestas.numerador} de ${kpis.data.tasaRespuestaEncuestas.denominador}`
                    : undefined
                }
                href="/reportes"
              />
              <SignalRow
                label="CSAT"
                value={csat == null ? '—' : `${csat}%`}
                detail="«Me llegó bien» sobre respuestas"
                href="/reportes"
              />
              <SignalRow
                label="Reclamos cada 100 pedidos"
                value={reclamos ?? '—'}
                detail="Postventa sobre E-Commerce"
                href="/reportes"
              />
              <SignalRow
                label="Casos abiertos"
                value={resumen.data ? casosAbiertos : '—'}
                detail="Pendientes, en proceso, escalados o vencidos"
                href="/seguimientos"
              />
            </div>
          </Panel>

          <Panel title="Estado del sistema">
            <div className="flex flex-col gap-2" aria-live="polite">
              <StatusItem
                label="Servicio CRM"
                okLabel="Operativo"
                loading={health.loading}
                error={health.error}
                ok={health.data?.status === 'ok'}
                onRetry={health.reload}
              />
              <StatusItem
                label="Base de datos"
                okLabel="Conectada"
                loading={database.loading}
                error={database.error}
                ok={database.data?.status === 'ok'}
                onRetry={database.reload}
              />
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
