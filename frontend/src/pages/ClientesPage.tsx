import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { ClienteMaestro, CreateClienteDto, SegmentoCliente } from '../api/types'
import { endpoints } from '../api/endpoints'
import { opcionesClientes } from '../api/pickers'
import {
  mensajeRutInvalido,
  normalizarRut,
  rutValido,
} from '../api/rut'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DetailModal } from '../components/ui/DetailModal'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, form } from '../styles/ui'
import { cx } from '../styles/cx'

type SearchMode = 'id' | 'rut'

const CATEGORIA_LABEL: Record<string, string> = {
  premium: 'Premium',
  gold: 'Gold',
  basico: 'Básico',
}

type Filtros = {
  categoria: string
  tramo: string
  potencialMin: string
  soloPotenciales: boolean
  soloConCompras: boolean
  tipo: string
}

const filtrosIniciales: Filtros = {
  categoria: '',
  tramo: '',
  potencialMin: '',
  soloPotenciales: false,
  soloConCompras: false,
  tipo: '',
}

type FilaCliente = {
  cliente: ClienteMaestro
  segmento?: SegmentoCliente
  tipoNombre: string | null
  categoria: string | null
}

const columns = (onView: (cliente: ClienteMaestro) => void): Column<FilaCliente>[] => [
  { key: 'id', header: 'ID', sortValue: (f) => f.cliente.idCliente, render: (f) => <span className="font-mono text-xs">{f.cliente.idCliente}</span> },
  { key: 'rut', header: 'RUT', sortValue: (f) => f.cliente.rut, render: (f) => f.cliente.rut || '—' },
  { key: 'nombre', header: 'Nombre', sortValue: (f) => f.cliente.nombre, render: (f) => f.cliente.nombre || '—' },
  { key: 'email', header: 'Email', sortValue: (f) => f.cliente.email, render: (f) => f.cliente.email ?? '—' },
  { key: 'categoria', header: 'Categoría', sortValue: (f) => f.categoria ?? '', render: (f) => (f.categoria ? CATEGORIA_LABEL[f.categoria] ?? f.categoria : '—') },
  { key: 'potencial', header: 'Potencial', sortValue: (f) => f.segmento?.indicePotencial ?? null, render: (f) => (f.segmento ? f.segmento.indicePotencial.toFixed(1) : '—') },
  { key: 'gasto', header: 'Gasto total', sortValue: (f) => f.segmento?.gastoTotal ?? null, render: (f) => (f.segmento ? `$${f.segmento.gastoTotal.toLocaleString('es-CL')}` : '—') },
  {
    key: 'actions',
    header: '',
    render: (f) => (
      <div className="flex gap-2">
        <button type="button" onClick={() => onView(f.cliente)} className={button.small}>
          Ver
        </button>
        <Link
          to={`/clientes/${f.cliente.idCliente}/ficha`}
          className={button.small}
        >
          Ficha 360°
        </Link>
      </div>
    ),
  },
]

function ClienteDetalle({
  cliente,
  segmento,
}: {
  cliente: ClienteMaestro
  segmento?: SegmentoCliente
}) {
  return (
    <>
    <dl className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-xs font-semibold text-muted">ID</dt>
        <dd className="font-mono">{cliente.idCliente}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-muted">RUT</dt>
        <dd>{cliente.rut || '—'}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-muted">Nombre</dt>
        <dd>{cliente.nombre || '—'}</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-muted">Email</dt>
        <dd>{cliente.email ?? '—'}</dd>
      </div>
    </dl>
    {segmento && (
      <div className="mt-3 rounded-xl bg-panel p-3 text-sm">
        <p className="font-display font-semibold">
          Potencial {segmento.indicePotencial.toFixed(1)} · tramo {segmento.tramo}
          {segmento.esPotencial ? ' ★' : ''} ·{' '}
          {CATEGORIA_LABEL[segmento.categoriaComercial] ?? segmento.categoriaComercial}
        </p>
        <p className="mt-1 text-xs text-muted">
          Satisfacción {segmento.satisfaccion.replaceAll('_', ' ')} · Volumen {segmento.volumen} ·
          Frecuencia {segmento.frecuencia} · Poder {segmento.poderAdquisitivo} ·
          Vigencia {segmento.vigencia}
        </p>
      </div>
    )}
    <Link to={`/clientes/${cliente.idCliente}/ficha`} className={cx(button.primary, 'mt-3')}>
      Abrir ficha 360°
    </Link>
    </>
  )
}

/** Maestro de clientes: listado y búsqueda por ID o RUT. */
const emptyNuevo: CreateClienteDto = {
  idTipoCliente: 0,
  rut: '',
  nombre: '',
  email: '',
  password: '',
}

export function ClientesPage() {
  const auth = useAuth()
  const clientes = useApiResource(() => endpoints.clientes.list(), [])
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])
  const segmentos = useApiResource(() => endpoints.segmentacion.clientes(), [])
  const lookup = useApiAction((mode: SearchMode, value: string) =>
    mode === 'id' ? endpoints.clientes.byId(Number(value)) : endpoints.clientes.byRut(value),
  )
  const crear = useApiAction((dto: CreateClienteDto) => endpoints.clientes.create(dto))
  const [mode, setMode] = useState<SearchMode>('id')
  const [value, setValue] = useState('')
  const [detailAbierto, setDetailAbierto] = useState(false)
  const [nuevo, setNuevo] = useState(emptyNuevo)
  const [nuevoMensaje, setNuevoMensaje] = useState<string | null>(null)
  const [nuevoError, setNuevoError] = useState<string | null>(null)
  const [filtros, setFiltros] = useState<Filtros>(filtrosIniciales)

  const tiposCliente = catalogos.data?.tiposCliente ?? []

  // Une maestro, segmentos y catálogos para filtrar por potencial sin cambios en el backend.
  const filas = useMemo<FilaCliente[]>(() => {
    const porId = new Map((segmentos.data ?? []).map((s) => [s.idCliente, s]))
    const tipos = new Map(tiposCliente.map((t) => [t.idTipoCliente, t.nombre]))
    return (clientes.data ?? []).map((cliente) => {
      const segmento = porId.get(cliente.idCliente)
      return {
        cliente,
        segmento,
        tipoNombre: cliente.idTipoCliente != null ? tipos.get(cliente.idTipoCliente) ?? null : null,
        categoria: segmento?.categoriaComercial ?? null,
      }
    })
  }, [clientes.data, segmentos.data, tiposCliente])

  const filtradas = useMemo(() => {
    const min = filtros.potencialMin === '' ? null : Number(filtros.potencialMin)
    return filas.filter(({ segmento, tipoNombre, categoria }) => {
      if (filtros.categoria && categoria !== filtros.categoria) return false
      if (filtros.tramo && segmento?.tramo !== filtros.tramo) return false
      if (min !== null && !Number.isNaN(min) && (segmento?.indicePotencial ?? 0) < min) return false
      if (filtros.soloPotenciales && !segmento?.esPotencial) return false
      if (filtros.soloConCompras && !(segmento && segmento.pedidos > 0)) return false
      if (filtros.tipo && tipoNombre !== filtros.tipo) return false
      return true
    })
  }, [filas, filtros])

  const submitNuevo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setNuevoError(null)
    setNuevoMensaje(null)
    const idTipoCliente = Number(nuevo.idTipoCliente)
    if (!Number.isInteger(idTipoCliente) || idTipoCliente < 1) {
      setNuevoError('Selecciona el tipo de cliente.')
      return
    }
    if (!nuevo.rut.trim() || !nuevo.nombre.trim() || !nuevo.email.trim()) {
      setNuevoError('RUT, nombre y correo son obligatorios.')
      return
    }
    if (nuevo.password.length < 8) {
      setNuevoError('La clave debe tener al menos 8 caracteres.')
      return
    }
    if (!rutValido(nuevo.rut)) {
      setNuevoError(mensajeRutInvalido(nuevo.rut))
      return
    }
    const creado = await crear.run({
      idTipoCliente,
      rut: normalizarRut(nuevo.rut),
      nombre: nuevo.nombre.trim(),
      email: nuevo.email.trim(),
      password: nuevo.password,
    })
    if (creado) {
      setNuevo(emptyNuevo)
      setNuevoMensaje(`Cliente #${creado.idCliente} creado con acceso a E-Commerce.`)
      clientes.reload()
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = value.trim()
    if (!trimmed) return
    void lookup.run(mode, trimmed)
  }

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Consulta la información de los clientes del ecommerce."
      />

      <SectionNav
        items={[
          ...(auth.canWrite
            ? [{ id: 'clientes-agregar', label: 'Agregar cliente' }]
            : []),
          { id: 'clientes-buscar', label: 'Buscar cliente' },
          { id: 'clientes-listado', label: 'Listado' },
        ]}
      />

      {auth.canWrite && (
        <Panel title="Agregar cliente" id="clientes-agregar" description="Crea el cliente y su clave; podrá entrar a E-Commerce con ese correo.">
          <form onSubmit={submitNuevo} className={form.grid}>
            <Field label="Tipo de cliente" htmlFor="nuevo-cliente-tipo">
              <select
                id="nuevo-cliente-tipo"
                required
                value={nuevo.idTipoCliente || ''}
                onChange={(event) => setNuevo({ ...nuevo, idTipoCliente: Number(event.target.value) })}
                className={form.input}
              >
                <option value="">Selecciona un tipo</option>
                {tiposCliente.map((tipo) => (
                  <option key={tipo.idTipoCliente} value={tipo.idTipoCliente}>
                    {tipo.nombre}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="RUT"
              htmlFor="nuevo-cliente-rut"
              hint="Ej. 12345678-5 (dígito verificador válido)."
            >
              <input
                id="nuevo-cliente-rut"
                required
                value={nuevo.rut}
                onChange={(event) => setNuevo({ ...nuevo, rut: event.target.value })}
                className={form.input}
                placeholder="12345678-5"
              />
            </Field>
            <Field label="Nombre" htmlFor="nuevo-cliente-nombre">
              <input
                id="nuevo-cliente-nombre"
                required
                value={nuevo.nombre}
                onChange={(event) => setNuevo({ ...nuevo, nombre: event.target.value })}
                className={form.input}
              />
            </Field>
            <Field label="Correo" htmlFor="nuevo-cliente-email">
              <input
                id="nuevo-cliente-email"
                type="email"
                required
                value={nuevo.email}
                onChange={(event) => setNuevo({ ...nuevo, email: event.target.value })}
                className={form.input}
              />
            </Field>
            <Field label="Clave" htmlFor="nuevo-cliente-password" hint="Mínimo 8 caracteres.">
              <input
                id="nuevo-cliente-password"
                type="password"
                required
                minLength={8}
                value={nuevo.password}
                onChange={(event) => setNuevo({ ...nuevo, password: event.target.value })}
                className={form.input}
              />
            </Field>
            <div className="sm:col-span-2">
              <ApiErrorMessage error={crear.error} />
            </div>
            {nuevoError && <p className={cx(form.error, 'sm:col-span-2')}>{nuevoError}</p>}
            {nuevoMensaje && <p className={cx(feedback.success, 'sm:col-span-2')}>{nuevoMensaje}</p>}
            <div className={cx(form.actions, 'sm:col-span-2')}>
              <button type="submit" disabled={crear.pending} className={button.primary}>
                {crear.pending ? 'Creando…' : 'Crear cliente'}
              </button>
            </div>
          </form>
        </Panel>
      )}

      <Panel title="Buscar cliente" id="clientes-buscar" description="Encuentra la ficha de un cliente por su ID o RUT.">
        <form onSubmit={submit} className={form.inline}>
          <Field label="Buscar por" htmlFor="clientes-search-mode" className={form.inlineField}>
            <select
              id="clientes-search-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value as SearchMode)}
              className={form.input}
            >
              <option value="id">ID</option>
              <option value="rut">RUT</option>
            </select>
          </Field>
          {mode === 'id' ? (
            <div className={form.inlineField}>
              <EntityPicker
                id="clientes-search-value"
                label="Cliente"
                value={value ? Number(value) : null}
                onChange={(id) => setValue(id ? String(id) : '')}
                fetchOptions={opcionesClientes}
              />
            </div>
          ) : (
            <Field label="RUT" htmlFor="clientes-search-value" className={form.inlineField}>
              <input
                id="clientes-search-value"
                type="text"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="11.111.111-1"
                className={form.input}
              />
            </Field>
          )}
          <button type="submit" disabled={lookup.pending || !value.trim()} className={cx(button.primary, 'flex-none')}>
            {lookup.pending ? 'Buscando…' : 'Buscar'}
          </button>
          <button
            type="button"
            onClick={() => {
              setValue('')
              lookup.reset()
            }}
            className={cx(button.secondary, 'flex-none')}
          >
            Limpiar
          </button>
        </form>

        <ApiErrorMessage error={lookup.error} />

        {lookup.data && (
          <div className={feedback.success}>
            <p className="font-display font-semibold">Cliente encontrado</p>
            <ClienteDetalle
              cliente={lookup.data}
              segmento={segmentos.data?.find((item) => item.idCliente === lookup.data?.idCliente)}
            />
          </div>
        )}
      </Panel>

      <Panel title="Listado de clientes" id="clientes-listado" description="Clientes registrados en el ecommerce.">
        <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl bg-panel p-3">
          <Field label="Categoría" htmlFor="filtro-categoria" className={form.inlineField}>
            <select
              id="filtro-categoria"
              value={filtros.categoria}
              onChange={(event) => setFiltros({ ...filtros, categoria: event.target.value })}
              className={form.input}
            >
              <option value="">Todas</option>
              <option value="premium">Premium</option>
              <option value="gold">Gold</option>
              <option value="basico">Básico</option>
            </select>
          </Field>
          <Field label="Tramo" htmlFor="filtro-tramo" className={form.inlineField}>
            <select
              id="filtro-tramo"
              value={filtros.tramo}
              onChange={(event) => setFiltros({ ...filtros, tramo: event.target.value })}
              className={form.input}
            >
              <option value="">Todos</option>
              <option value="alto">Alto</option>
              <option value="medio">Medio</option>
              <option value="bajo">Bajo</option>
            </select>
          </Field>
          <Field label="Potencial mínimo" htmlFor="filtro-potencial" className={form.inlineField}>
            <input
              id="filtro-potencial"
              type="number"
              min={0}
              max={100}
              step={5}
              value={filtros.potencialMin}
              onChange={(event) => setFiltros({ ...filtros, potencialMin: event.target.value })}
              className={form.input}
              placeholder="Ej. 80"
            />
          </Field>
          <Field label="Tipo de cliente" htmlFor="filtro-tipo" className={form.inlineField}>
            <select
              id="filtro-tipo"
              value={filtros.tipo}
              onChange={(event) => setFiltros({ ...filtros, tipo: event.target.value })}
              className={form.input}
            >
              <option value="">Todos</option>
              {[...new Set(tiposCliente.map((t) => t.nombre))].map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-1 text-xs text-muted">
            <input
              type="checkbox"
              checked={filtros.soloPotenciales}
              onChange={(event) => setFiltros({ ...filtros, soloPotenciales: event.target.checked })}
            />
            Solo potenciales
          </label>
          <label className="flex items-center gap-1 text-xs text-muted">
            <input
              type="checkbox"
              checked={filtros.soloConCompras}
              onChange={(event) => setFiltros({ ...filtros, soloConCompras: event.target.checked })}
            />
            Solo con compras
          </label>
          <button
            type="button"
            onClick={() => setFiltros(filtrosIniciales)}
            className={cx(button.secondary, 'flex-none')}
          >
            Limpiar filtros
          </button>
          <span className="text-xs text-muted">
            {filtradas.length} de {filas.length} clientes
          </span>
        </div>
        <DataTable
          columns={columns((cliente) => {
            setDetailAbierto(true)
            void lookup.run('id', String(cliente.idCliente))
          })}
          rows={filtradas}
          getRowKey={(f) => f.cliente.idCliente}
          loading={clientes.loading}
          error={clientes.error}
          onRetry={clientes.reload}
          emptyMessage="Aún no hay clientes registrados."
          caption="Listado de clientes"
        />
        {clientes.error?.status === 503 && (
          <p className={feedback.info}>
            El listado de clientes no está disponible en este momento. Inténtalo de nuevo más tarde.
          </p>
        )}
      </Panel>

      <DetailModal
        open={detailAbierto}
        title={lookup.data ? `Cliente #${lookup.data.idCliente}` : 'Detalle de cliente'}
        onClose={() => {
          setDetailAbierto(false)
          lookup.reset()
        }}
      >
        {lookup.pending ? (
          <LoadingState label="Cargando detalle…" />
        ) : lookup.error ? (
          <ApiErrorMessage error={lookup.error} />
        ) : lookup.data ? (
          <ClienteDetalle
            cliente={lookup.data}
            segmento={segmentos.data?.find((item) => item.idCliente === lookup.data?.idCliente)}
          />
        ) : null}
      </DetailModal>
    </>
  )
}
