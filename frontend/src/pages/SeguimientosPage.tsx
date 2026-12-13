import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { formatDate, formatDateTime, todayInSantiago } from '../api/date'
import { endpoints } from '../api/endpoints'
import { opcionesClientes, opcionesInteracciones } from '../api/pickers'
import { useAuth } from '../auth/AuthContext'
import {
  type CatalogosListado,
  type CreateSeguimientoDto,
  type ListSeguimientosFilters,
  type Seguimiento,
  type SeguimientoHistorial,
} from '../api/types'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DateInput } from '../components/ui/DateInput'
import { DetailModal } from '../components/ui/DetailModal'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { FlujoCaso } from '../components/ui/FlujoCaso'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { button, feedback, form, table } from '../styles/ui'
import { cx } from '../styles/cx'

type FilterDraft = {
  idInteraccion: string
  idCliente: string
  idEstado: string
  desde: string
  hasta: string
}

type CreateDraft = {
  idInteraccion: string
  fechaProgramada: string
  accionRequerida: string
  idAccion: string
  prioridad: 'baja' | 'media' | 'alta'
  fechaVencimiento: string
}

const emptyFilters: FilterDraft = {
  idInteraccion: '',
  idCliente: '',
  idEstado: '',
  desde: '',
  hasta: '',
}

function optionalId(value: string): number | undefined {
  if (!value.trim()) return undefined
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : undefined
}

function makeCreateDraft(): CreateDraft {
  return {
    idInteraccion: '',
    fechaProgramada: todayInSantiago(),
    accionRequerida: '',
    idAccion: '',
    prioridad: 'media',
    fechaVencimiento: '',
  }
}

/** Seguimientos: filtros, detalle, creación y cambio de estado. */
export function SeguimientosPage() {
  const auth = useAuth()
  const nombres = useNombres()
  const esAdmin =
    auth.user?.role?.toLowerCase() === 'administrador' ||
    auth.user?.role?.toLowerCase() === 'crm_admin' ||
    (auth.user?.roles ?? []).some((rol) =>
      ['administrador', 'crm_admin'].includes(rol.toLowerCase()),
    )
  const esExterno = auth.user?.perfil === 'externo' && !esAdmin
  const [draft, setDraft] = useState<FilterDraft>(emptyFilters)
  const [filters, setFilters] = useState<ListSeguimientosFilters>({})
  const [createDraft, setCreateDraft] = useState<CreateDraft>(makeCreateDraft)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const list = useApiResource(
    () => endpoints.seguimientos.list(filters),
    [filters.idInteraccion, filters.idCliente, filters.idEstado, filters.desde, filters.hasta],
  )
  const detail = useApiAction((seguimientoId: number) => endpoints.seguimientos.byId(seguimientoId))
  const historial = useApiAction((seguimientoId: number) =>
    endpoints.seguimientos.historial(seguimientoId),
  )
  const create = useApiAction((dto: CreateSeguimientoDto) => endpoints.seguimientos.create(dto))
  const update = useApiAction((seguimientoId: number, idEstado: number) =>
    endpoints.seguimientos.updateEstado(seguimientoId, idEstado),
  )
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])
  const estados = catalogos.data?.estadosSeguimiento ?? []
  const acciones = catalogos.data?.acciones ?? []

  const applyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFilters({
      idInteraccion: optionalId(draft.idInteraccion),
      idCliente: optionalId(draft.idCliente),
      idEstado: optionalId(draft.idEstado),
      desde: draft.desde || undefined,
      hasta: draft.hasta || undefined,
    })
  }

  const clearFilters = () => {
    setDraft(emptyFilters)
    setFilters({})
  }

  const changeEstado = async (seguimiento: Seguimiento, idEstado: number) => {
    if (idEstado === seguimiento.idEstado) return
    setSuccessMessage(null)
    const result = await update.run(seguimiento.idSeguimientoCrm, idEstado)
    if (result) {
      const nombre =
        estados.find((estado) => estado.idEstado === result.idEstado)?.nombre ??
        `Estado ${result.idEstado}`
      setSuccessMessage(`Seguimiento #${result.idSeguimientoCrm} actualizado a "${nombre}".`)
      list.reload()
      if (detail.data?.idSeguimientoCrm === result.idSeguimientoCrm) {
        void detail.run(result.idSeguimientoCrm)
        void historial.run(result.idSeguimientoCrm)
      }
    }
  }

  const columns: Column<Seguimiento>[] = [
    {
      key: 'id',
      header: 'ID',
      sortValue: (row) => row.idSeguimientoCrm,
      render: (row) => <span className={table.mono}>{row.idSeguimientoCrm}</span>,
    },
    {
      key: 'fecha',
      header: 'Programado',
      className: 'whitespace-nowrap',
      sortValue: (row) => row.fechaProgramada,
      render: (row) => formatDate(row.fechaProgramada),
    },
    {
      key: 'interaccion',
      header: 'Interacción',
      sortValue: (row) => row.idInteraccion,
      render: (row) => <span className={table.mono}>#{row.idInteraccion}</span>,
    },
    {
      key: 'cliente',
      header: 'Cliente',
      sortValue: (row) => (row.interaccion ? nombres.cliente(row.interaccion.idCliente) : ''),
      render: (row) =>
        row.interaccion ? nombres.cliente(row.interaccion.idCliente) : '—',
    },
    {
      key: 'accion',
      header: 'Acción requerida',
      className: 'max-w-xs',
      sortValue: (row) => row.accionRequerida,
      render: (row) => <span className="line-clamp-2">{row.accionRequerida}</span>,
    },
    {
      key: 'estado',
      header: 'Estado',
      sortValue: (row) =>
        estados.find((estado) => estado.idEstado === row.idEstado)?.nombre ?? '',
      render: (row) => (
        <select
          aria-label={`Cambiar estado del seguimiento ${row.idSeguimientoCrm}`}
          value={row.idEstado}
          disabled={update.pending}
          onChange={(event) => void changeEstado(row, Number(event.target.value))}
          className={cx(form.input, 'min-w-32 px-2 py-1 text-xs')}
        >
          {estados.map((estado) => (
            <option key={estado.idEstado} value={estado.idEstado}>
              {estado.nombre}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <button
          type="button"
          onClick={() => {
            void detail.run(row.idSeguimientoCrm)
            void historial.run(row.idSeguimientoCrm)
          }}
          className={button.small}
        >
          Ver
        </button>
      ),
    },
  ]

  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSuccessMessage(null)
    setFormError(null)

    const idInteraccion = Number(createDraft.idInteraccion)
    const accionRequerida = createDraft.accionRequerida.trim()

    if (!Number.isInteger(idInteraccion) || idInteraccion < 1) {
      setFormError('El ID de interacción debe ser un entero positivo.')
      return
    }

    if (!createDraft.fechaProgramada || !accionRequerida) {
      setFormError('La fecha programada y la acción requerida son obligatorias.')
      return
    }

    const idAccion = optionalId(createDraft.idAccion)
    const result = await create.run({
      idInteraccion,
      fechaProgramada: createDraft.fechaProgramada,
      accionRequerida,
      idAccion,
      prioridad: createDraft.prioridad,
      fechaVencimiento: createDraft.fechaVencimiento || undefined,
    })

    if (result) {
      setCreateDraft({ ...makeCreateDraft(), idInteraccion: createDraft.idInteraccion })
      setSuccessMessage(`Seguimiento #${result.idSeguimientoCrm} creado en estado pendiente.`)
      list.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Seguimientos"
        description="Programa acciones, consulta su detalle y actualiza el estado de cada seguimiento."
      />

      {successMessage && <p className={feedback.success}>{successMessage}</p>}

      <SectionNav
        items={[
          { id: 'seguimientos-filtros', label: 'Filtros' },
          { id: 'seguimientos-listado', label: 'Listado' },
          { id: 'seguimientos-nuevo', label: 'Nuevo seguimiento' },
        ]}
      />

      <Panel title="Filtros" id="seguimientos-filtros">
        <form onSubmit={applyFilters} className={form.grid}>
          <EntityPicker
            id="filter-seguimiento-interaccion"
            label="Interacción"
            value={draft.idInteraccion ? Number(draft.idInteraccion) : null}
            onChange={(id) =>
              setDraft({ ...draft, idInteraccion: id ? String(id) : '' })
            }
            fetchOptions={opcionesInteracciones}
            searchPlaceholder="Buscar por ID, detalle o fecha…"
          />
          <EntityPicker
            id="filter-seguimiento-cliente"
            label="Cliente"
            value={draft.idCliente ? Number(draft.idCliente) : null}
            onChange={(id) => setDraft({ ...draft, idCliente: id ? String(id) : '' })}
            fetchOptions={opcionesClientes}
          />
          <Field label="Estado" htmlFor="filter-seguimiento-estado">
            <select
              id="filter-seguimiento-estado"
              value={draft.idEstado}
              onChange={(event) => setDraft({ ...draft, idEstado: event.target.value })}
              className={form.input}
            >
              <option value="">Todos</option>
              {estados.map((estado) => (
                <option key={estado.idEstado} value={estado.idEstado}>
                  {estado.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Desde" htmlFor="filter-seguimiento-desde">
            <DateInput
              id="filter-seguimiento-desde"
              value={draft.desde}
              onChange={(value) => setDraft({ ...draft, desde: value })}
            />
          </Field>
          <Field label="Hasta" htmlFor="filter-seguimiento-hasta">
            <DateInput
              id="filter-seguimiento-hasta"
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

      <Panel title="Listado" id="seguimientos-listado" description={list.data ? `${list.data.length} ${list.data.length === 1 ? 'seguimiento' : 'seguimientos'}` : undefined}>
        {update.error && (
          <div className="mb-3">
            <ApiErrorMessage error={update.error} />
          </div>
        )}
        <DataTable
          columns={columns}
          rows={list.data ?? []}
          getRowKey={(row) => row.idSeguimientoCrm}
          loading={list.loading}
          error={list.error}
          onRetry={list.reload}
          emptyMessage="No hay seguimientos con esos filtros."
          caption="Listado de seguimientos"
        />
      </Panel>

      <DetailModal
        open={detail.pending || !!detail.error || !!detail.data}
        size="xl"
        title={detail.data ? `Seguimiento #${detail.data.idSeguimientoCrm}` : 'Detalle de seguimiento'}
        onClose={detail.reset}
      >
        {detail.pending ? (
          <LoadingState label="Cargando detalle…" />
        ) : detail.error ? (
          <ApiErrorMessage error={detail.error} />
        ) : detail.data ? (
          <SeguimientoDetail
            seguimiento={detail.data}
            catalogos={catalogos.data ?? undefined}
            historial={historial.data ?? []}
            clienteNombre={nombres.cliente}
            empleadoNombre={nombres.empleado}
          />
        ) : null}
      </DetailModal>

      <Panel title="Nuevo seguimiento" id="seguimientos-nuevo" description="Programa una acción pendiente asociada a una interacción.">
        {catalogos.error && <ApiErrorMessage error={catalogos.error} />}
        {!catalogos.loading && !catalogos.error && estados.length === 0 && (
          <p className={feedback.info}>
            No hay estados de seguimiento configurados.{' '}
            <Link to="/catalogos" className="underline">
              Agrégalos en Catálogos
            </Link>
            .
          </p>
        )}
        {esExterno && (
          <p className={feedback.info}>
            Tu perfil es <strong>Externo (Familia A)</strong>: los seguimientos
            manuales son de Familia B y los gestionan ejecutivos internos. Un
            CRM_ADMIN puede cambiarte a Interno en «Perfiles de ejecutivos».
          </p>
        )}
        {!esExterno && (
        <form onSubmit={submitCreate} className={form.grid}>
          <EntityPicker
            id="create-seguimiento-interaccion"
            label="Interacción"
            hint="Busca por ID, detalle o cliente."
            value={createDraft.idInteraccion ? Number(createDraft.idInteraccion) : null}
            onChange={(id) =>
              setCreateDraft({
                ...createDraft,
                idInteraccion: id ? String(id) : '',
              })
            }
            fetchOptions={opcionesInteracciones}
            searchPlaceholder="Buscar por ID, detalle o fecha…"
          />
          <Field label="Fecha programada" htmlFor="create-seguimiento-fecha" hint="Hoy o una fecha posterior.">
            <DateInput
              id="create-seguimiento-fecha"
              required
              min={todayInSantiago()}
              value={createDraft.fechaProgramada}
              onChange={(value) =>
                setCreateDraft({ ...createDraft, fechaProgramada: value })
              }
            />
          </Field>
          <Field label="Acción del catálogo" htmlFor="create-seguimiento-accion-catalogo" hint="Opcional: se guarda junto al texto libre.">
            <select
              id="create-seguimiento-accion-catalogo"
              value={createDraft.idAccion}
              onChange={(event) => setCreateDraft({ ...createDraft, idAccion: event.target.value })}
              className={form.input}
            >
              <option value="">Sin acción del catálogo</option>
              {acciones.map((accion) => (
                <option key={accion.idAccion} value={accion.idAccion}>
                  {accion.nombre}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Prioridad" htmlFor="create-seguimiento-prioridad">
            <select
              id="create-seguimiento-prioridad"
              value={createDraft.prioridad}
              onChange={(event) =>
                setCreateDraft({
                  ...createDraft,
                  prioridad: event.target.value as CreateDraft['prioridad'],
                })
              }
              className={form.input}
            >
              <option value="baja">Baja</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
            </select>
          </Field>
          <Field label="Vencimiento" htmlFor="create-seguimiento-vencimiento" hint="Opcional.">
            <DateInput
              id="create-seguimiento-vencimiento"
              value={createDraft.fechaVencimiento}
              onChange={(value) =>
                setCreateDraft({ ...createDraft, fechaVencimiento: value })
              }
            />
          </Field>
          <Field
            label="Acción requerida"
            htmlFor="create-seguimiento-accion"
            hint="Máximo 2000 caracteres."
            className="sm:col-span-2"
          >
            <textarea
              id="create-seguimiento-accion"
              required
              maxLength={2000}
              value={createDraft.accionRequerida}
              onChange={(event) => setCreateDraft({ ...createDraft, accionRequerida: event.target.value })}
              className={form.textarea}
              placeholder="Llamar al cliente para confirmar la entrega"
            />
          </Field>
          {formError && <p className={cx(form.error, 'sm:col-span-2')}>{formError}</p>}
          <div className="sm:col-span-2">
            <ApiErrorMessage error={create.error} />
          </div>
          <div className={cx(form.actions, 'sm:col-span-2')}>
            <button type="submit" disabled={create.pending} className={button.primary}>
              {create.pending ? 'Guardando…' : 'Crear seguimiento'}
            </button>
          </div>
        </form>
        )}
      </Panel>
    </>
  )
}

function SeguimientoDetail({
  seguimiento,
  catalogos,
  historial,
  clienteNombre,
  empleadoNombre,
}: {
  seguimiento: Seguimiento
  catalogos?: CatalogosListado
  historial: SeguimientoHistorial[]
  clienteNombre: (id: number | null | undefined) => string
  empleadoNombre: (id: number | null | undefined) => string
}) {
  const [tab, setTab] = useState<'flujo' | 'datos'>('flujo')
  const estado = catalogos?.estadosSeguimiento.find(
    (item) => item.idEstado === seguimiento.idEstado,
  )
  const accion = catalogos?.acciones.find((item) => item.idAccion === seguimiento.idAccion)
  const canal = catalogos?.canales.find(
    (item) => item.idCanal === seguimiento.interaccion?.idCanal,
  )
  const nombreResponsable = (valor: string) =>
    /^\d+$/.test(valor) ? empleadoNombre(Number(valor)) : valor
  const ultimoCambio = historial.at(-1)
  const fechaVence = seguimiento.fechaVencimiento ?? seguimiento.fechaProgramada

  useEffect(() => {
    setTab('flujo')
  }, [seguimiento.idSeguimientoCrm])

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <StatusBadge estado={estado?.codigo ?? 'pendiente'} />
          <span className="rounded-full bg-panel px-2.5 py-0.5 font-display text-xs font-bold text-ink">
            Prioridad {seguimiento.prioridad}
          </span>
          <span className="rounded-full bg-panel px-2.5 py-0.5 font-display text-xs font-bold text-ink">
            Vence {formatDate(fechaVence)}
          </span>
          <span className="rounded-full bg-panel px-2.5 py-0.5 font-display text-xs font-bold text-ink">
            {seguimiento.intentos} intento(s)
          </span>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <p>
            <span className="text-xs font-semibold text-muted">Cliente: </span>
            {clienteNombre(seguimiento.interaccion?.idCliente)}
          </p>
          <p>
            <span className="text-xs font-semibold text-muted">Responsable: </span>
            {empleadoNombre(seguimiento.interaccion?.idEmpleado)}
          </p>
        </div>
        <p className="text-sm text-muted">
          {ultimoCambio ? (
            <>
              Último cambio:{' '}
              <span className="font-semibold text-ink">
                {ultimoCambio.estadoAnterior ?? 'inicial'} → {ultimoCambio.estadoNuevo}
              </span>{' '}
              · {formatDateTime(ultimoCambio.fecha)} ·{' '}
              {nombreResponsable(ultimoCambio.responsable)}
            </>
          ) : (
            'Sin cambios de estado registrados.'
          )}
        </p>
        <p className="line-clamp-2 text-sm leading-relaxed text-ink">
          {seguimiento.accionRequerida}
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vista del seguimiento">
        <button
          type="button"
          role="tab"
          id="seguimiento-tab-flujo"
          aria-controls="seguimiento-panel-flujo"
          aria-selected={tab === 'flujo'}
          onClick={() => setTab('flujo')}
          className={tab === 'flujo' ? button.tabActive : button.tab}
        >
          Flujo del caso
        </button>
        <button
          type="button"
          role="tab"
          id="seguimiento-tab-datos"
          aria-controls="seguimiento-panel-datos"
          aria-selected={tab === 'datos'}
          onClick={() => setTab('datos')}
          className={tab === 'datos' ? button.tabActive : button.tab}
        >
          Datos
        </button>
      </div>

      {tab === 'flujo' ? (
        <div
          role="tabpanel"
          id="seguimiento-panel-flujo"
          aria-labelledby="seguimiento-tab-flujo"
        >
          <FlujoCaso
            idCliente={seguimiento.interaccion?.idCliente}
            idCaso={seguimiento.idInteraccion}
            enabled={tab === 'flujo'}
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="seguimiento-panel-datos"
          aria-labelledby="seguimiento-tab-datos"
          className="flex flex-col gap-4"
        >
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-muted">ID de interacción</dt>
              <dd className="font-mono">#{seguimiento.idInteraccion}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Acción del catálogo</dt>
              <dd>{accion?.nombre ?? (seguimiento.idAccion ? `Acción ${seguimiento.idAccion}` : '—')}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Empleado asignado</dt>
              <dd>{empleadoNombre(seguimiento.idEmpleadoAsignado)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Intentos</dt>
              <dd>{seguimiento.intentos}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Fecha programada</dt>
              <dd>{formatDate(seguimiento.fechaProgramada)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Vencimiento</dt>
              <dd>{seguimiento.fechaVencimiento ? formatDate(seguimiento.fechaVencimiento) : '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-muted">Acción requerida completa</dt>
              <dd className="leading-relaxed">{seguimiento.accionRequerida}</dd>
            </div>
          </dl>

          {seguimiento.interaccion && (
            <div className="rounded-xl bg-panel p-3 text-sm">
              <p className="font-display font-semibold">Interacción de origen</p>
              <p className="mt-1 text-muted">
                {formatDate(seguimiento.interaccion.fecha)} ·{' '}
                {canal?.nombre ?? `Canal ${seguimiento.interaccion.idCanal}`}
              </p>
              <p className="mt-1 leading-relaxed">{seguimiento.interaccion.detalle}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
