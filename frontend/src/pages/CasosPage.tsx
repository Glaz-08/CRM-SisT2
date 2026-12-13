import { useState, type FormEvent } from 'react'
import { formatDate } from '../api/date'
import { endpoints } from '../api/endpoints'
import { opcionesClientes } from '../api/pickers'
import type { CasoCliente, ListCasosFilters } from '../api/types'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DateInput } from '../components/ui/DateInput'
import { DetailModal } from '../components/ui/DetailModal'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { GrafoCaso } from '../components/ui/GrafoCaso'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, form } from '../styles/ui'
import { cx } from '../styles/cx'

type Consulta = { idCliente: number; filtros: ListCasosFilters }

const columns = (onGrafo: (row: CasoCliente) => void): Column<CasoCliente>[] => [
  { key: 'id', header: 'Caso', sortValue: (row) => row.idInteraccion, render: (row) => <span className="font-mono text-xs">#{row.idInteraccion}</span> },
  { key: 'fecha', header: 'Fecha', className: 'whitespace-nowrap', sortValue: (row) => row.fecha, render: (row) => formatDate(row.fecha) },
  { key: 'tipo', header: 'Proceso', sortValue: (row) => row.tipoNombre, render: (row) => `${row.tipoNombre} (${row.familia})` },
  { key: 'canal', header: 'Canal', sortValue: (row) => row.canal, render: (row) => row.canal },
  {
    key: 'resultado',
    header: 'Resultado',
    sortValue: (row) => row.resultado,
    render: (row) => row.resultado ?? '—',
  },
  {
    key: 'estado',
    header: 'Estado',
    sortValue: (row) => row.estado,
    render: (row) => (row.estado ? <StatusBadge estado={row.estado} /> : '—'),
  },
  {
    key: 'detalle',
    header: 'Detalle',
    className: 'max-w-xs',
    sortValue: (row) => row.detalle,
    render: (row) => <span className="line-clamp-2">{row.detalle}</span>,
  },
  {
    key: 'origen',
    header: 'Origen',
    render: (row) => (row.origenTipo ? `${row.origenTipo} #${row.origenId ?? '—'}` : '—'),
  },
  {
    key: 'actions',
    header: '',
    render: (row) => (
      <button
        type="button"
        onClick={() => onGrafo(row)}
        className={button.small}
      >
        Flujo de interacción
      </button>
    ),
  },
]

/** Lista de casos del cliente con filtros por proceso, estado y fecha (2C.5). */
export function CasosPage() {
  const [idCliente, setIdCliente] = useState('')
  const [idTipo, setIdTipo] = useState('')
  const [estado, setEstado] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [consulta, setConsulta] = useState<Consulta | null>(null)
  const [casoGrafo, setCasoGrafo] = useState<CasoCliente | null>(null)
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])
  const grafo = useApiAction((idCliente: number, idCaso: number) =>
    endpoints.casos.grafo(idCliente, idCaso),
  )

  const abrirGrafo = (caso: CasoCliente) => {
    setCasoGrafo(caso)
    void grafo.run(consulta?.idCliente ?? caso.idCliente, caso.idInteraccion)
  }

  const casos = useApiResource(
    () =>
      consulta
        ? endpoints.casos.byCliente(consulta.idCliente, consulta.filtros)
        : Promise.resolve([]),
    [consulta],
  )

  const buscar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const id = Number(idCliente)
    if (!Number.isInteger(id) || id < 1) return
    setConsulta({
      idCliente: id,
      filtros: {
        idTipo: idTipo ? Number(idTipo) : undefined,
        estado: estado || undefined,
        desde: desde || undefined,
        hasta: hasta || undefined,
      },
    })
  }

  return (
    <>
      <PageHeader
        title="Casos por cliente"
        description="Cada disparador (pedido, entrega, reclamo o contacto) inicia un caso con su seguimiento."
      />

      <SectionNav
        items={[
          { id: 'casos-filtros', label: 'Filtros' },
          { id: 'casos-listado', label: 'Casos' },
        ]}
      />

      <Panel title="Filtros" id="casos-filtros">
        <form onSubmit={buscar} className={form.grid}>
          <EntityPicker
            id="casos-cliente"
            label="Cliente"
            hint="Busca por nombre, RUT o ID."
            value={idCliente ? Number(idCliente) : null}
            onChange={(id) => setIdCliente(id ? String(id) : '')}
            fetchOptions={opcionesClientes}
          />
          <Field label="Proceso" htmlFor="casos-proceso">
            <select
              id="casos-proceso"
              value={idTipo}
              onChange={(event) => setIdTipo(event.target.value)}
              className={form.input}
            >
              <option value="">Todos</option>
              {(catalogos.data?.tipos ?? []).map((tipo) => (
                <option key={tipo.idTipo} value={tipo.idTipo}>
                  {tipo.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Estado" htmlFor="casos-estado">
            <select
              id="casos-estado"
              value={estado}
              onChange={(event) => setEstado(event.target.value)}
              className={form.input}
            >
              <option value="">Todos</option>
              {(catalogos.data?.estadosSeguimiento ?? []).map((item) => (
                <option key={item.idEstado} value={item.codigo}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desde" htmlFor="casos-desde">
            <DateInput
              id="casos-desde"
              value={desde}
              onChange={setDesde}
            />
          </Field>
          <Field label="Hasta" htmlFor="casos-hasta">
            <DateInput
              id="casos-hasta"
              value={hasta}
              onChange={setHasta}
            />
          </Field>
          <div className={cx(form.actions, 'sm:col-span-2')}>
            <button type="submit" className={button.primary} disabled={!idCliente.trim()}>
              Buscar casos
            </button>
          </div>
        </form>
      </Panel>

      <Panel title="Casos" id="casos-listado" description={casos.data ? `${casos.data.length} caso(s)` : undefined}>
        <ApiErrorMessage error={casos.error} />
        <DataTable
          columns={columns(abrirGrafo)}
          rows={casos.data ?? []}
          getRowKey={(row) => row.idInteraccion}
          loading={casos.loading}
          error={casos.error}
          onRetry={casos.reload}
          emptyMessage={
            consulta
              ? 'El cliente no tiene casos con esos filtros.'
              : 'Selecciona un cliente para ver sus casos.'
          }
          caption="Casos del cliente"
          searchable={!!consulta}
        />
      </Panel>

      <DetailModal
        open={!!casoGrafo}
        size="xl"
        title={
          casoGrafo
            ? `Flujo de interacción · Caso #${casoGrafo.idInteraccion}: ${casoGrafo.tipoNombre}`
            : 'Flujo de interacción'
        }
        onClose={() => {
          setCasoGrafo(null)
          grafo.reset()
        }}
      >
        {grafo.pending ? (
          <LoadingState label="Cargando flujo de interacción…" />
        ) : grafo.error ? (
          <ApiErrorMessage error={grafo.error} />
        ) : grafo.data ? (
          <GrafoCaso grafo={grafo.data} />
        ) : null}
      </DetailModal>
    </>
  )
}
