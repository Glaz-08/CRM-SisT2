import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { endpoints } from '../api/endpoints'
import { opcionesClientes, opcionesEmpleados } from '../api/pickers'
import { todayInSantiago, formatDate } from '../api/date'
import type {
  Canal,
  CatalogosListado,
  CreateInteraccionDto,
  Interaccion,
  ListInteraccionesFilters,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DateInput } from '../components/ui/DateInput'
import { DetailModal } from '../components/ui/DetailModal'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { button, feedback, form, table } from '../styles/ui'
import { cx } from '../styles/cx'

type FilterDraft = {
  idCliente: string
  idEmpleado: string
  idCanal: string
  desde: string
  hasta: string
}

type CreateDraft = {
  idCliente: string
  idEmpleado: string
  fecha: string
  idCanal: string
  idTipo: string
  idResultado: string
  detalle: string
}

const emptyFilters: FilterDraft = {
  idCliente: '',
  idEmpleado: '',
  idCanal: '',
  desde: '',
  hasta: '',
}

function optionalId(value: string): number | undefined {
  if (!value.trim()) return undefined
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : undefined
}

function makeCreateDraft(employeeId?: number): CreateDraft {
  return {
    idCliente: '',
    idEmpleado: employeeId ? String(employeeId) : '',
    fecha: todayInSantiago(),
    idCanal: '',
    idTipo: '',
    idResultado: '',
    detalle: '',
  }
}

const nombreCanal = (canales: Canal[], id: number): string =>
  canales.find((canal) => canal.idCanal === id)?.nombre ?? `Canal ${id}`

const columns = (
  canales: Canal[],
  estados: { idEstado: number; codigo: string; nombre: string }[],
  onView: (row: Interaccion) => void,
  clienteNombre: (id: number) => string,
  empleadoNombre: (id: number) => string,
): Column<Interaccion>[] => [
  {
    key: 'id',
    header: 'ID',
    sortValue: (row) => row.idInteraccion,
    render: (row) => <span className={table.mono}>{row.idInteraccion}</span>,
  },
  { key: 'fecha', header: 'Fecha', className: 'whitespace-nowrap', sortValue: (row) => row.fecha, render: (row) => formatDate(row.fecha) },
  { key: 'cliente', header: 'Cliente', sortValue: (row) => clienteNombre(row.idCliente), render: (row) => clienteNombre(row.idCliente) },
  { key: 'empleado', header: 'Responsable', sortValue: (row) => empleadoNombre(row.idEmpleadoAsignado ?? row.idEmpleado), render: (row) => empleadoNombre(row.idEmpleadoAsignado ?? row.idEmpleado) },
  { key: 'canal', header: 'Canal', sortValue: (row) => nombreCanal(canales, row.idCanal), render: (row) => nombreCanal(canales, row.idCanal) },
  {
    key: 'estado',
    header: 'Estado',
    sortValue: (row) => estados.find((e) => e.idEstado === row.idEstado)?.nombre ?? '',
    render: (row) => (
      <StatusBadge estado={estados.find((e) => e.idEstado === row.idEstado)?.codigo ?? 'registrada'} />
    ),
  },
  {
    key: 'detalle',
    header: 'Detalle',
    className: 'max-w-xs',
    sortValue: (row) => row.detalle,
    render: (row) => <span className="line-clamp-2">{row.detalle}</span>,
  },
  {
    key: 'seguimientos',
    header: 'Seguimientos',
    sortValue: (row) => row.seguimientos?.length ?? 0,
    render: (row) => row.seguimientos?.length ?? 0,
  },
  {
    key: 'actions',
    header: '',
    render: (row) => (
      <button type="button" onClick={() => onView(row)} className={button.small}>
        Ver
      </button>
    ),
  },
]

/** Interacciones: filtros, detalle con seguimientos y creación. */
export function InteraccionesPage() {
  const auth = useAuth()
  const nombres = useNombres()
  const employeeId = auth.user?.employeeId
  const [draft, setDraft] = useState<FilterDraft>(emptyFilters)
  const [filters, setFilters] = useState<ListInteraccionesFilters>({})
  const [createDraft, setCreateDraft] = useState<CreateDraft>(() => makeCreateDraft(employeeId))
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    setCreateDraft((current) => ({
      ...current,
      idEmpleado: employeeId ? String(employeeId) : '',
    }))
  }, [employeeId])

  const list = useApiResource(
    () => endpoints.interacciones.list(filters),
    [filters.idCliente, filters.idEmpleado, filters.idCanal, filters.desde, filters.hasta],
  )
  const detail = useApiAction((interaccionId: number) => endpoints.interacciones.byId(interaccionId))
  const create = useApiAction((dto: CreateInteraccionDto) => endpoints.interacciones.create(dto))
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])
  const canales = catalogos.data?.canales ?? []
  const tipos = catalogos.data?.tipos ?? []
  const resultados = catalogos.data?.resultados ?? []
  const categorias = catalogos.data?.categorias ?? []
  const estadosInteraccion = catalogos.data?.estadosInteraccion ?? []
  const esAdmin =
    auth.user?.role?.toLowerCase() === 'administrador' ||
    auth.user?.role?.toLowerCase() === 'crm_admin' ||
    (auth.user?.roles ?? []).some((rol) =>
      ['administrador', 'crm_admin'].includes(rol.toLowerCase()),
    )
  const esExterno = auth.user?.perfil === 'externo' && !esAdmin
  const familia = auth.user?.perfil === 'externo' ? 'A' : 'B'
  const tiposDisponibles = esAdmin
    ? tipos
    : tipos.filter(
        (tipo) =>
          categorias.find((categoria) => categoria.idCategoria === tipo.idCategoria)
            ?.familia === familia,
      )

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFilters({
      idCliente: optionalId(draft.idCliente),
      idEmpleado: optionalId(draft.idEmpleado),
      idCanal: optionalId(draft.idCanal),
      desde: draft.desde || undefined,
      hasta: draft.hasta || undefined,
    })
  }

  const clearFilters = () => {
    setDraft(emptyFilters)
    setFilters({})
  }

  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSuccessMessage(null)
    setFormError(null)

    const idCliente = Number(createDraft.idCliente)
    const idEmpleado = Number(createDraft.idEmpleado)
    const idCanal = Number(createDraft.idCanal)
    const idTipo = Number(createDraft.idTipo)
    const idResultado = optionalId(createDraft.idResultado)
    const detalle = createDraft.detalle.trim()

    if (
      !Number.isInteger(idCliente) || idCliente < 1 ||
      !Number.isInteger(idEmpleado) || idEmpleado < 1 ||
      !Number.isInteger(idCanal) || idCanal < 1 ||
      !Number.isInteger(idTipo) || idTipo < 1
    ) {
      setFormError('Los IDs de cliente, empleado, tipo y canal deben ser enteros positivos.')
      return
    }

    if (!createDraft.fecha || !detalle) {
      setFormError('Fecha y detalle son obligatorios.')
      return
    }

    const result = await create.run({
      idCliente,
      fecha: createDraft.fecha,
      idCanal,
      idTipo,
      idResultado,
      detalle,
    })
    if (result) {
      setCreateDraft({ ...makeCreateDraft(employeeId), idCliente: createDraft.idCliente })
      setSuccessMessage(
        `Interacción #${result.idInteraccion} registrada correctamente.`,
      )
      list.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Interacciones"
        description="Registra contactos comerciales y consulta su detalle con los seguimientos asociados."
      />

      <SectionNav
        items={[
          { id: 'interacciones-filtros', label: 'Filtros' },
          { id: 'interacciones-listado', label: 'Listado' },
          { id: 'interacciones-nueva', label: 'Nueva interacción' },
        ]}
      />

      <Panel title="Filtros" id="interacciones-filtros">
        <form onSubmit={applyFilters} className={form.grid}>
          <EntityPicker
            id="filter-interaccion-cliente"
            label="Cliente"
            value={draft.idCliente ? Number(draft.idCliente) : null}
            onChange={(id) => setDraft({ ...draft, idCliente: id ? String(id) : '' })}
            fetchOptions={opcionesClientes}
          />
          <EntityPicker
            id="filter-interaccion-empleado"
            label="Responsable"
            value={draft.idEmpleado ? Number(draft.idEmpleado) : null}
            onChange={(id) => setDraft({ ...draft, idEmpleado: id ? String(id) : '' })}
            fetchOptions={opcionesEmpleados}
          />
          <Field label="Canal" htmlFor="filter-interaccion-canal">
            <select
              id="filter-interaccion-canal"
              value={draft.idCanal}
              onChange={(event) => setDraft({ ...draft, idCanal: event.target.value })}
              className={form.input}
            >
              <option value="">Todos</option>
              {canales.map((canal) => (
                <option key={canal.idCanal} value={canal.idCanal}>
                  {canal.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desde" htmlFor="filter-interaccion-desde">
            <DateInput
              id="filter-interaccion-desde"
              value={draft.desde}
              onChange={(value) => setDraft({ ...draft, desde: value })}
            />
          </Field>
          <Field label="Hasta" htmlFor="filter-interaccion-hasta">
            <DateInput
              id="filter-interaccion-hasta"
              value={draft.hasta}
              onChange={(value) => setDraft({ ...draft, hasta: value })}
            />
          </Field>
          <div className={cx(form.actions, 'sm:col-span-2')}>
            <button type="submit" className={button.primary}>
              Aplicar filtros
            </button>
            <button type="button" onClick={clearFilters} className={button.secondary}>
              Limpiar
            </button>
          </div>
        </form>
      </Panel>

      <Panel title="Listado" id="interacciones-listado" description={list.data ? `${list.data.length} ${list.data.length === 1 ? 'interacción' : 'interacciones'}` : undefined}>
        <DataTable
          columns={columns(
            canales,
            estadosInteraccion,
            (row) => void detail.run(row.idInteraccion),
            nombres.cliente,
            nombres.empleado,
          )}
          rows={list.data ?? []}
          getRowKey={(row) => row.idInteraccion}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyMessage="No hay interacciones con esos filtros."
          caption="Listado de interacciones"
        />
      </Panel>

      <DetailModal
        open={detail.pending || !!detail.error || !!detail.data}
        title={detail.data ? `Interacción #${detail.data.idInteraccion}` : 'Detalle de interacción'}
        onClose={detail.reset}
      >
        {detail.pending ? (
          <LoadingState label="Cargando detalle…" />
        ) : detail.error ? (
          <ApiErrorMessage error={detail.error} />
        ) : detail.data ? (
          <InteraccionDetail
            interaccion={detail.data}
            catalogos={catalogos.data ?? undefined}
            clienteNombre={nombres.cliente}
            empleadoNombre={nombres.empleado}
          />
        ) : null}
      </DetailModal>

      <Panel title="Nueva interacción" id="interacciones-nueva" description="Registra un nuevo contacto con un cliente.">
        {!auth.canWrite ? (
          <p className={feedback.info}>
            Tu perfil es de solo lectura: puedes consultar interacciones, pero no registrar nuevas.
          </p>
        ) : null}
        {catalogos.error && <ApiErrorMessage error={catalogos.error} />}
        {!catalogos.loading &&
          !catalogos.error &&
          (canales.length === 0 || tiposDisponibles.length === 0) && (
            <p className={feedback.info}>
              No hay canales o tipos activos para tu familia.{' '}
              <Link to="/catalogos" className="underline">
                Agrégalos en Catálogos
              </Link>
              .
            </p>
          )}
        {esExterno && (
          <p className={feedback.info}>
            Tu perfil es <strong>Externo (Familia A)</strong>: las interacciones
            manuales son de Familia B y las registran ejecutivos internos. Un
            CRM_ADMIN puede cambiarte a Interno en «Perfiles de ejecutivos».
          </p>
        )}
        {!esExterno && (
        <form onSubmit={submitCreate} className={form.grid}>
          <EntityPicker
            id="create-interaccion-cliente"
            label="Cliente"
            hint="Busca por nombre, RUT o ID."
            value={createDraft.idCliente ? Number(createDraft.idCliente) : null}
            onChange={(id) =>
              setCreateDraft({ ...createDraft, idCliente: id ? String(id) : '' })
            }
            fetchOptions={opcionesClientes}
          />
          <Field
            label="Responsable"
            htmlFor="create-interaccion-empleado"
            hint="Se asigna automáticamente a tu usuario."
          >
            <input
              id="create-interaccion-empleado"
              type="number"
              min={1}
              required
              readOnly
              value={createDraft.idEmpleado}
              className={cx(form.input, 'bg-panel-strong/40')}
            />
          </Field>
          <Field label="Fecha" htmlFor="create-interaccion-fecha" hint="Hoy o una fecha posterior.">
            <DateInput
              id="create-interaccion-fecha"
              required
              min={todayInSantiago()}
              value={createDraft.fecha}
              onChange={(value) => setCreateDraft({ ...createDraft, fecha: value })}
            />
          </Field>
          <Field label="Tipo" htmlFor="create-interaccion-tipo">
            <select
              id="create-interaccion-tipo"
              required
              value={createDraft.idTipo}
              onChange={(event) => setCreateDraft({ ...createDraft, idTipo: event.target.value })}
              className={form.input}
            >
              <option value="">Selecciona un tipo</option>
              {tiposDisponibles.map((tipo) => (
                <option key={tipo.idTipo} value={tipo.idTipo}>
                  {tipo.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Canal" htmlFor="create-interaccion-canal">
            <select
              id="create-interaccion-canal"
              required
              value={createDraft.idCanal}
              onChange={(event) => setCreateDraft({ ...createDraft, idCanal: event.target.value })}
              className={form.input}
            >
              <option value="">Selecciona un canal</option>
              {canales.map((canal) => (
                <option key={canal.idCanal} value={canal.idCanal}>
                  {canal.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Resultado" htmlFor="create-interaccion-resultado" hint="Opcional; si hay regla, crea el seguimiento.">
            <select
              id="create-interaccion-resultado"
              value={createDraft.idResultado}
              onChange={(event) => setCreateDraft({ ...createDraft, idResultado: event.target.value })}
              className={form.input}
            >
              <option value="">Sin resultado</option>
              {resultados.map((resultado) => (
                <option key={resultado.idResultado} value={resultado.idResultado}>
                  {resultado.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Detalle" htmlFor="create-interaccion-detalle" hint="Máximo 2000 caracteres." className="sm:col-span-2">
            <textarea
              id="create-interaccion-detalle"
              required
              maxLength={2000}
              value={createDraft.detalle}
              onChange={(event) => setCreateDraft({ ...createDraft, detalle: event.target.value })}
              className={form.textarea}
              placeholder="Consulta por despacho"
            />
          </Field>
          {formError && <p className={cx(form.error, 'sm:col-span-2')}>{formError}</p>}
          <div className="sm:col-span-2">
            <ApiErrorMessage error={create.error} />
          </div>
          {successMessage && (
            <p className={cx(feedback.success, 'sm:col-span-2')}>{successMessage}</p>
          )}
          <div className={cx(form.actions, 'sm:col-span-2')}>
            <button
              type="submit"
              disabled={create.pending || !auth.canWrite}
              className={button.primary}
            >
              {create.pending ? 'Guardando…' : 'Registrar interacción'}
            </button>
          </div>
        </form>
        )}
      </Panel>
    </>
  )
}

function InteraccionDetail({
  interaccion,
  catalogos,
  clienteNombre,
  empleadoNombre,
}: {
  interaccion: Interaccion
  catalogos?: CatalogosListado
  clienteNombre: (id: number) => string
  empleadoNombre: (id: number) => string
}) {
  const auth = useAuth()
  const canales = catalogos?.canales ?? []
  const tipos = catalogos?.tipos ?? []
  const resultados = catalogos?.resultados ?? []
  const estados = catalogos?.estadosSeguimiento ?? []
  const estadosInt = catalogos?.estadosInteraccion ?? []
  const [empleadoId, setEmpleadoId] = useState('')

  const nombreEstado = (idEstado: number) =>
    estados.find((estado) => estado.idEstado === idEstado)?.codigo ?? 'pendiente'
  const estadoActual =
    estadosInt.find((estado) => estado.idEstado === interaccion.idEstado)?.codigo ??
    'registrada'
  const idEstado = (codigo: string) =>
    estadosInt.find((estado) => estado.codigo === codigo)?.idEstado

  const cambiar = useApiAction((nuevo: number) =>
    endpoints.interacciones.updateEstado(interaccion.idInteraccion, nuevo),
  )
  const asignar = useApiAction((idEmpleado: number) =>
    endpoints.interacciones.asignar(interaccion.idInteraccion, idEmpleado),
  )
  const historial = useApiResource(
    () => endpoints.interacciones.historial(interaccion.idInteraccion),
    [interaccion.idInteraccion],
  )

  const esAdmin =
    auth.user?.role?.toLowerCase() === 'administrador' ||
    auth.user?.role?.toLowerCase() === 'crm_admin' ||
    (auth.user?.roles ?? []).some((rol) =>
      ['administrador', 'crm_admin'].includes(rol.toLowerCase()),
    )

  const submitAsignar = async () => {
    const idEmpleado = Number(empleadoId)
    if (!Number.isInteger(idEmpleado) || idEmpleado < 1) return
    const result = await asignar.run(idEmpleado)
    if (result) {
      setEmpleadoId('')
      historial.reload()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold text-muted">Cliente</dt>
          <dd>{clienteNombre(interaccion.idCliente)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted">Responsable</dt>
          <dd>{empleadoNombre(interaccion.idEmpleadoAsignado ?? interaccion.idEmpleado)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted">Fecha</dt>
          <dd>{formatDate(interaccion.fecha)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted">Canal</dt>
          <dd>{nombreCanal(canales, interaccion.idCanal)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted">Tipo</dt>
          <dd>{tipos.find((tipo) => tipo.idTipo === interaccion.idTipo)?.nombre ?? `Tipo ${interaccion.idTipo}`}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-muted">Estado</dt>
          <dd>
            <StatusBadge estado={estadoActual} />
          </dd>
        </div>
        {interaccion.idResultado != null && (
          <div>
            <dt className="text-xs font-semibold text-muted">Resultado</dt>
            <dd>
              {resultados.find((resultado) => resultado.idResultado === interaccion.idResultado)?.nombre ??
                `Resultado ${interaccion.idResultado}`}
            </dd>
          </div>
        )}
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold text-muted">Detalle</dt>
          <dd className="leading-relaxed">{interaccion.detalle}</dd>
        </div>
      </dl>

      {auth.canWrite && estadoActual !== 'cerrada' && (
        <div className="rounded-xl bg-panel p-3">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {estadoActual === 'asignada' && idEstado('en_gestion') && (
                <button
                  type="button"
                  className={button.primary}
                  onClick={() => void cambiar.run(idEstado('en_gestion')!)}
                >
                  {cambiar.pending ? 'Guardando…' : 'En gestión'}
                </button>
              )}
              {estadoActual === 'en_gestion' && idEstado('cerrada') && (
                <button
                  type="button"
                  className={button.primary}
                  onClick={() => void cambiar.run(idEstado('cerrada')!)}
                >
                  {cambiar.pending ? 'Guardando…' : 'Cerrar'}
                </button>
              )}
              {estadoActual === 'registrada' && esAdmin && idEstado('cerrada') && (
                <button
                  type="button"
                  className={button.secondary}
                  onClick={() => void cambiar.run(idEstado('cerrada')!)}
                >
                  Cierre directo
                </button>
              )}
            </div>
            {['registrada', 'asignada', 'en_gestion'].includes(estadoActual) && (
              <div className="flex flex-wrap items-end gap-2">
                <EntityPicker
                  id={`asignar-interaccion-${interaccion.idInteraccion}`}
                  label="Asignar / reasignar"
                  value={empleadoId ? Number(empleadoId) : null}
                  onChange={(id) => setEmpleadoId(id ? String(id) : '')}
                  fetchOptions={opcionesEmpleados}
                />
                <button
                  type="button"
                  className={button.secondary}
                  disabled={asignar.pending || !empleadoId}
                  onClick={() => void submitAsignar()}
                >
                  {asignar.pending ? 'Guardando…' : 'Asignar'}
                </button>
              </div>
            )}
            {cambiar.error && <ApiErrorMessage error={cambiar.error} />}
            {asignar.error && <ApiErrorMessage error={asignar.error} />}
          </div>
        </div>
      )}

      {historial.data && historial.data.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-base font-semibold text-ink">Historial de estados</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {historial.data.map((h) => (
              <li key={h.idHist} className="flex flex-wrap items-center gap-2 text-muted">
                <span className="font-mono text-xs">{formatDate(String(h.fecha).slice(0, 10))}</span>
                <span>
                  {h.estadoAnterior ?? '—'} → {h.estadoNuevo}
                </span>
                <span className="text-xs">· {h.responsable}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="font-display text-base font-semibold text-ink">Seguimientos asociados</h3>
        {interaccion.seguimientos && interaccion.seguimientos.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {interaccion.seguimientos.map((seguimiento) => (
              <li key={seguimiento.idSeguimientoCrm} className="rounded-xl bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs">#{seguimiento.idSeguimientoCrm}</span>
                  <StatusBadge estado={nombreEstado(seguimiento.idEstado)} />
                </div>
                <p className="mt-1">{seguimiento.accionRequerida}</p>
                <p className="text-xs text-muted">Programado: {formatDate(seguimiento.fechaProgramada)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Esta interacción no tiene seguimientos.</p>
        )}
      </div>
    </div>
  )
}
