import { useState, type FormEvent } from 'react'
import { formatDate } from '../api/date'
import { endpoints } from '../api/endpoints'
import { opcionesClientes } from '../api/pickers'
import type { Historial, ListHistorialFilters } from '../api/types'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/AsyncState'
import { DateInput } from '../components/ui/DateInput'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { badge, button, feedback, form, timeline } from '../styles/ui'
import { cx } from '../styles/cx'

type Consulta = { idCliente: number | null; filtros: ListHistorialFilters }

const PAGE_SIZE = 20

const ORIGENES: NonNullable<ListHistorialFilters['origen']>[] = [
  'CRM',
  'E-Commerce',
  'Postventa',
  'Logística',
]

function agrupar(eventos: Historial[]): { clave: string; titulo: string; eventos: Historial[] }[] {
  const grupos = new Map<string, Historial[]>()
  for (const evento of eventos) {
    const clave = evento.origenId ?? 'sin-pedido'
    grupos.set(clave, [...(grupos.get(clave) ?? []), evento])
  }
  return [...grupos.entries()].map(([clave, lista]) => ({
    clave,
    titulo: clave === 'sin-pedido' ? 'Sin pedido asociado' : `Pedido #${clave}`,
    eventos: lista,
  }))
}

/** Historial 360° con filtros tipificados y agrupación por pedido (2C.4). */
export function HistorialPage() {
  const nombres = useNombres()
  const [cliente, setCliente] = useState('')
  const [origen, setOrigen] = useState('')
  const [tipoEvento, setTipoEvento] = useState('')
  const [idPedido, setIdPedido] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [consulta, setConsulta] = useState<Consulta>({ idCliente: null, filtros: {} })
  const [pagina, setPagina] = useState(0)
  const [formError, setFormError] = useState<string | null>(null)

  const historial = useApiResource(
    () => {
      const paginacion = { limit: PAGE_SIZE, offset: pagina * PAGE_SIZE }
      return consulta.idCliente
        ? endpoints.historial.byCliente(
            consulta.idCliente,
            consulta.filtros,
            paginacion,
          )
        : endpoints.historial.list(paginacion)
    },
    [consulta, pagina],
  )

  const envios = useApiResource(
    () =>
      consulta.idCliente
        ? endpoints.logistica.tracking({ idCliente: consulta.idCliente })
        : Promise.resolve({ disponible: false, mensaje: 'Selecciona un cliente.', guias: [] }),
    [consulta.idCliente],
  )

  const aplicar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    let idCliente: number | null = null
    if (cliente.trim()) {
      const parsed = Number(cliente)
      if (!Number.isInteger(parsed) || parsed < 1) {
        setFormError('El ID del cliente debe ser un entero positivo.')
        return
      }
      idCliente = parsed
    }
    const pedido = idPedido.trim() ? Number(idPedido) : undefined
    if (pedido != null && (!Number.isInteger(pedido) || pedido < 1)) {
      setFormError('El ID de pedido debe ser un entero positivo.')
      return
    }
    setConsulta({
      idCliente,
      filtros: {
        origen: (origen || undefined) as ListHistorialFilters['origen'],
        tipoEvento: tipoEvento.trim() || undefined,
        idPedido: pedido,
        desde: desde || undefined,
        hasta: hasta || undefined,
      },
    })
    setPagina(0)
  }

  const limpiar = () => {
    setCliente('')
    setOrigen('')
    setTipoEvento('')
    setIdPedido('')
    setDesde('')
    setHasta('')
    setFormError(null)
    setConsulta({ idCliente: null, filtros: {} })
    setPagina(0)
  }

  const eventos = historial.data?.items ?? []
  const total = historial.data?.total ?? 0
  const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const grupos = agrupar(eventos)

  return (
    <>
      <PageHeader
        title="Historial"
        description="Vista 360° de lo ocurrido con los clientes, con filtros por origen, tipo, pedido y fecha."
      />

      <SectionNav
        items={[
          { id: 'historial-filtros', label: 'Filtros' },
          ...(consulta.idCliente != null
            ? [{ id: 'historial-envios', label: 'Envíos' }]
            : []),
          { id: 'historial-eventos', label: 'Eventos' },
        ]}
      />

      <Panel title="Filtros" id="historial-filtros">
        <form onSubmit={aplicar} className={form.grid}>
          <EntityPicker
            id="historial-cliente"
            label="Cliente"
            hint="Vacío = historial global."
            fieldError={formError ?? undefined}
            value={cliente ? Number(cliente) : null}
            onChange={(id) => setCliente(id ? String(id) : '')}
            fetchOptions={opcionesClientes}
          />
          <Field label="Origen" htmlFor="historial-origen">
            <select
              id="historial-origen"
              value={origen}
              onChange={(event) => setOrigen(event.target.value)}
              className={form.input}
            >
              <option value="">Todos</option>
              {ORIGENES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de evento" htmlFor="historial-tipo" hint="Ej. interaccion_reclamo_creado.">
            <input
              id="historial-tipo"
              value={tipoEvento}
              onChange={(event) => setTipoEvento(event.target.value)}
              className={form.input}
            />
          </Field>
          <Field label="ID pedido" htmlFor="historial-pedido">
            <input
              id="historial-pedido"
              type="number"
              min={1}
              value={idPedido}
              onChange={(event) => setIdPedido(event.target.value)}
              className={form.input}
            />
          </Field>
          <Field label="Desde" htmlFor="historial-desde">
            <DateInput
              id="historial-desde"
              value={desde}
              onChange={setDesde}
            />
          </Field>
          <Field label="Hasta" htmlFor="historial-hasta">
            <DateInput
              id="historial-hasta"
              value={hasta}
              onChange={setHasta}
            />
          </Field>
          <div className={cx(form.actions, 'sm:col-span-2')}>
            <button type="submit" className={button.primary}>
              Consultar
            </button>
            <button type="button" onClick={limpiar} className={button.secondary}>
              Limpiar
            </button>
          </div>
        </form>
        <p className={feedback.info}>
          {consulta.idCliente
            ? `Cliente ${consulta.idCliente} · ${historial.data?.total ?? 0} evento(s)`
            : 'Mostrando el historial global.'}
        </p>
      </Panel>

      {consulta.idCliente != null && (
        <Panel title="Envíos" id="historial-envios" description="Despachos del cliente y su estado de entrega.">
          {envios.loading && <LoadingState />}
          {!envios.loading && envios.error && (
            <ErrorState error={envios.error} onRetry={envios.reload} />
          )}
          {!envios.loading && !envios.error && envios.data && !envios.data.disponible && (
            <EmptyState message="La información de envíos no está disponible en este momento." />
          )}
          {!envios.loading && !envios.error && envios.data?.disponible && (envios.data.guias.length ?? 0) === 0 && (
            <EmptyState message="Este cliente no tiene envíos registrados." />
          )}
          {!envios.loading && !envios.error && envios.data?.disponible && (envios.data.guias.length ?? 0) > 0 && (
            <ol className={timeline.list}>
              {envios.data.guias.map((guia) => (
                <li key={guia.idGuia} className={timeline.item}>
                  <div className={timeline.meta}>
                    <span className={cx(badge.base, badge.neutral)}>{guia.estadoActual}</span>
                    {guia.fechaEmision && <span>{formatDate(guia.fechaEmision.slice(0, 10))}</span>}
                    {guia.numSeguimiento && <span className="font-mono">#{guia.numSeguimiento}</span>}
                    {guia.transportista && <span>{guia.transportista}</span>}
                  </div>
                  <p className={timeline.text}>
                    Guía {guia.idGuia}
                    {guia.clienteNombre ? ` · ${guia.clienteNombre}` : ''}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      )}

      <Panel
        title="Eventos"
        id="historial-eventos"
        description={historial.data ? `${total} evento(s), agrupados por pedido.` : undefined}
      >
        {historial.loading && <LoadingState />}
        {!historial.loading && historial.error && (
          <ErrorState error={historial.error} onRetry={historial.reload} />
        )}
        {!historial.loading && !historial.error && grupos.length === 0 && (
          <EmptyState message="No hay eventos de historial para este filtro." />
        )}
        {!historial.loading && !historial.error && (
          <div className="flex flex-col gap-4">
            {grupos.map((grupo) => (
              <section key={grupo.clave}>
                <h3 className="mb-2 font-display text-sm font-semibold text-ink">{grupo.titulo}</h3>
                <ol className={timeline.list}>
                  {grupo.eventos.map((evento) => (
                    <li key={evento.idHistorial} className={timeline.item}>
                      <div className={timeline.meta}>
                        <span className={cx(badge.base, badge.neutral)}>{evento.tipoEvento}</span>
                        {evento.origen && <span>{evento.origen}</span>}
                        <span>{formatDate(evento.fecha)}</span>
                        <span>Cliente {nombres.cliente(evento.idCliente)}</span>
                      </div>
                      <p className={timeline.text}>{evento.descripcion}</p>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
            <span>
              Mostrando {eventos.length} de {total} evento(s).
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagina === 0}
                onClick={() => setPagina((actual) => Math.max(0, actual - 1))}
                className={button.small}
              >
                Anterior
              </button>
              <span>
                Página {pagina + 1} de {totalPaginas}
              </span>
              <button
                type="button"
                disabled={pagina >= totalPaginas - 1}
                onClick={() =>
                  setPagina((actual) => Math.min(totalPaginas - 1, actual + 1))
                }
                className={button.small}
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </Panel>
    </>
  )
}
