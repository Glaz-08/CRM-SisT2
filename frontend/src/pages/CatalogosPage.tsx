import { useState, type FormEvent, type ReactNode } from 'react'
import { endpoints } from '../api/endpoints'
import type {
  Accion,
  Canal,
  CatalogosListado,
  EstadoSeguimientoCatalogo,
  Resultado,
  TipoInteraccion,
} from '../api/types'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { DetailModal } from '../components/ui/DetailModal'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, form } from '../styles/ui'
import { cx } from '../styles/cx'

type Tab = 'canales' | 'tipos' | 'resultados' | 'acciones' | 'estados'

const TABS: { id: Tab; label: string }[] = [
  { id: 'canales', label: 'Canales' },
  { id: 'tipos', label: 'Tipos de interacción' },
  { id: 'resultados', label: 'Resultados' },
  { id: 'acciones', label: 'Acciones' },
  { id: 'estados', label: 'Estados de seguimiento' },
]

function Lista({
  children,
  empty,
}: {
  children: ReactNode
  empty: boolean
}) {
  if (empty) return <p className={feedback.info}>Aún no hay registros en este catálogo.</p>
  return <ul className="flex flex-col divide-y divide-panel-strong">{children}</ul>
}

function EditarModal({
  open,
  title,
  onClose,
  onSubmit,
  pending,
  error,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  onSubmit: (event: FormEvent) => void
  pending: boolean
  error: Parameters<typeof ApiErrorMessage>[0]['error']
  children: ReactNode
}) {
  return (
    <DetailModal open={open} title={title} onClose={onClose}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {children}
        <ApiErrorMessage error={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={button.secondary}>
            Cancelar
          </button>
          <button type="submit" disabled={pending} className={button.primary}>
            {pending ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </DetailModal>
  )
}

function Fila({
  codigo,
  nombre,
  detalle,
  activo,
  onEdit,
}: {
  codigo: string
  nombre: string
  detalle?: string
  activo: boolean
  onEdit: () => void
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <div>
        <p className="font-medium">
          {nombre} <span className="font-mono text-xs text-muted">{codigo}</span>
        </p>
        {detalle && <p className="text-xs text-muted">{detalle}</p>}
      </div>
      <div className="flex items-center gap-2">
        <span className={cx('text-xs', activo ? 'text-lego-green' : 'text-muted')}>
          {activo ? 'Activo' : 'Inactivo'}
        </span>
        <button
          type="button"
          onClick={onEdit}
          className={button.small}
        >
          Editar
        </button>
      </div>
    </li>
  )
}

function CanalesPanel({
  canales,
  onReload,
}: {
  canales: Canal[]
  onReload: () => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const crear = useApiAction(endpoints.catalogos.canales.crear)
  const actualizar = useApiAction(endpoints.catalogos.canales.actualizar)
  const [editando, setEditando] = useState<Canal | null>(null)
  const [codigoEdit, setCodigoEdit] = useState('')
  const [nombreEdit, setNombreEdit] = useState('')
  const [activoEdit, setActivoEdit] = useState(true)

  const guardarEdicion = async (event: FormEvent) => {
    event.preventDefault()
    if (!editando) return
    const guardado = await actualizar.run(editando.idCanal, {
      codigo: codigoEdit.trim(),
      nombre: nombreEdit.trim(),
      activo: activoEdit,
    })
    if (guardado) {
      setEditando(null)
      onReload()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const creado = await crear.run({ codigo: codigo.trim(), nombre: nombre.trim() })
    if (creado) {
      setCodigo('')
      setNombre('')
      onReload()
    }
  }

  return (
    <>
      <form onSubmit={submit} className={form.inline}>
        <Field
          label="Código"
          htmlFor="canal-codigo"
          hint="Ej. messenger."
          className={form.inlineField}
        >
          <input
            id="canal-codigo"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field
          label="Nombre visible"
          htmlFor="canal-nombre"
          className={form.inlineField}
        >
          <input
            id="canal-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <button type="submit" disabled={crear.pending} className={cx(button.primary, 'flex-none')}>
          {crear.pending ? 'Agregando…' : 'Agregar canal'}
        </button>
      </form>
      <ApiErrorMessage error={crear.error} />
      <Lista empty={canales.length === 0}>
        {canales.map((canal) => (
          <Fila
            key={canal.idCanal}
            codigo={canal.codigo}
            nombre={canal.nombre}
            activo={canal.activo}
            onEdit={() => {
              setEditando(canal)
              setCodigoEdit(canal.codigo)
              setNombreEdit(canal.nombre)
              setActivoEdit(canal.activo)
            }}
          />
        ))}
      </Lista>
      <EditarModal
        open={!!editando}
        title={`Editar canal ${editando?.codigo ?? ''}`}
        onClose={() => setEditando(null)}
        onSubmit={guardarEdicion}
        pending={actualizar.pending}
        error={actualizar.error}
      >
        <Field
          label="Código"
          htmlFor="editar-canal-codigo"
          hint="Cambiarlo puede afectar automatizaciones que lo referencian."
        >
          <input
            id="editar-canal-codigo"
            value={codigoEdit}
            onChange={(event) => setCodigoEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre" htmlFor="editar-canal-nombre">
          <input
            id="editar-canal-nombre"
            value={nombreEdit}
            onChange={(event) => setNombreEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={activoEdit}
            onChange={(event) => setActivoEdit(event.target.checked)}
          />
          Canal activo
        </label>
      </EditarModal>
    </>
  )
}

function TiposPanel({
  tipos,
  categorias,
  onReload,
}: {
  tipos: TipoInteraccion[]
  categorias: CatalogosListado['categorias']
  onReload: () => void
}) {
  const [idCategoria, setIdCategoria] = useState('')
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const crear = useApiAction(endpoints.catalogos.tipos.crear)
  const actualizar = useApiAction(endpoints.catalogos.tipos.actualizar)
  const [editando, setEditando] = useState<TipoInteraccion | null>(null)
  const [codigoEdit, setCodigoEdit] = useState('')
  const [nombreEdit, setNombreEdit] = useState('')
  const [activoEdit, setActivoEdit] = useState(true)

  const guardarEdicion = async (event: FormEvent) => {
    event.preventDefault()
    if (!editando) return
    const guardado = await actualizar.run(editando.idTipo, {
      codigo: codigoEdit.trim(),
      nombre: nombreEdit.trim(),
      activo: activoEdit,
    })
    if (guardado) {
      setEditando(null)
      onReload()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const creado = await crear.run({
      idCategoria: Number(idCategoria),
      codigo: codigo.trim(),
      nombre: nombre.trim(),
    })
    if (creado) {
      setCodigo('')
      setNombre('')
      onReload()
    }
  }

  return (
    <>
      <form onSubmit={submit} className={form.inline}>
        <Field label="Categoría" htmlFor="tipo-categoria" className={form.inlineField}>
          <select
            id="tipo-categoria"
            value={idCategoria}
            onChange={(event) => setIdCategoria(event.target.value)}
            required
            className={form.input}
          >
            <option value="">Selecciona una categoría</option>
            {categorias.map((categoria) => (
              <option key={categoria.idCategoria} value={categoria.idCategoria}>
                {categoria.nombre}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Código" htmlFor="tipo-codigo" className={form.inlineField}>
          <input
            id="tipo-codigo"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="tipo-nombre" className={form.inlineField}>
          <input
            id="tipo-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <button type="submit" disabled={crear.pending} className={cx(button.primary, 'flex-none')}>
          {crear.pending ? 'Agregando…' : 'Agregar tipo'}
        </button>
      </form>
      <ApiErrorMessage error={crear.error} />
      <Lista empty={tipos.length === 0}>
        {tipos.map((tipo) => (
          <Fila
            key={tipo.idTipo}
            codigo={tipo.codigo}
            nombre={tipo.nombre}
            detalle={categorias.find((c) => c.idCategoria === tipo.idCategoria)?.nombre}
            activo={tipo.activo}
            onEdit={() => {
              setEditando(tipo)
              setCodigoEdit(tipo.codigo)
              setNombreEdit(tipo.nombre)
              setActivoEdit(tipo.activo)
            }}
          />
        ))}
      </Lista>
      <EditarModal
        open={!!editando}
        title={`Editar tipo ${editando?.codigo ?? ''}`}
        onClose={() => setEditando(null)}
        onSubmit={guardarEdicion}
        pending={actualizar.pending}
        error={actualizar.error}
      >
        <Field
          label="Código"
          htmlFor="editar-tipo-codigo"
          hint="Cambiarlo puede afectar automatizaciones que lo referencian."
        >
          <input
            id="editar-tipo-codigo"
            value={codigoEdit}
            onChange={(event) => setCodigoEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="editar-tipo-nombre">
          <input
            id="editar-tipo-nombre"
            value={nombreEdit}
            onChange={(event) => setNombreEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={activoEdit}
            onChange={(event) => setActivoEdit(event.target.checked)}
          />
          Tipo activo
        </label>
      </EditarModal>
    </>
  )
}

function ResultadosPanel({
  resultados,
  onReload,
}: {
  resultados: Resultado[]
  onReload: () => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const crear = useApiAction(endpoints.catalogos.resultados.crear)
  const actualizar = useApiAction(endpoints.catalogos.resultados.actualizar)
  const [editando, setEditando] = useState<Resultado | null>(null)
  const [codigoEdit, setCodigoEdit] = useState('')
  const [nombreEdit, setNombreEdit] = useState('')
  const [activoEdit, setActivoEdit] = useState(true)

  const guardarEdicion = async (event: FormEvent) => {
    event.preventDefault()
    if (!editando) return
    const guardado = await actualizar.run(editando.idResultado, {
      codigo: codigoEdit.trim(),
      nombre: nombreEdit.trim(),
      activo: activoEdit,
    })
    if (guardado) {
      setEditando(null)
      onReload()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const creado = await crear.run({ codigo: codigo.trim(), nombre: nombre.trim() })
    if (creado) {
      setCodigo('')
      setNombre('')
      onReload()
    }
  }

  return (
    <>
      <form onSubmit={submit} className={form.inline}>
        <Field label="Código" htmlFor="resultado-codigo" className={form.inlineField}>
          <input
            id="resultado-codigo"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="resultado-nombre" className={form.inlineField}>
          <input
            id="resultado-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <button type="submit" disabled={crear.pending} className={cx(button.primary, 'flex-none')}>
          {crear.pending ? 'Agregando…' : 'Agregar resultado'}
        </button>
      </form>
      <ApiErrorMessage error={crear.error} />
      <Lista empty={resultados.length === 0}>
        {resultados.map((resultado) => (
          <Fila
            key={resultado.idResultado}
            codigo={resultado.codigo}
            nombre={resultado.nombre}
            activo={resultado.activo}
            onEdit={() => {
              setEditando(resultado)
              setCodigoEdit(resultado.codigo)
              setNombreEdit(resultado.nombre)
              setActivoEdit(resultado.activo)
            }}
          />
        ))}
      </Lista>
      <EditarModal
        open={!!editando}
        title={`Editar resultado ${editando?.codigo ?? ''}`}
        onClose={() => setEditando(null)}
        onSubmit={guardarEdicion}
        pending={actualizar.pending}
        error={actualizar.error}
      >
        <Field
          label="Código"
          htmlFor="editar-resultado-codigo"
          hint="Cambiarlo puede afectar automatizaciones que lo referencian."
        >
          <input
            id="editar-resultado-codigo"
            value={codigoEdit}
            onChange={(event) => setCodigoEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="editar-resultado-nombre">
          <input
            id="editar-resultado-nombre"
            value={nombreEdit}
            onChange={(event) => setNombreEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={activoEdit}
            onChange={(event) => setActivoEdit(event.target.checked)}
          />
          Resultado activo
        </label>
      </EditarModal>
    </>
  )
}

function AccionesPanel({
  acciones,
  onReload,
}: {
  acciones: Accion[]
  onReload: () => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [plazoDias, setPlazoDias] = useState('2')
  const [prioridad, setPrioridad] = useState<'baja' | 'media' | 'alta'>('media')
  const crear = useApiAction(endpoints.catalogos.acciones.crear)
  const actualizar = useApiAction(endpoints.catalogos.acciones.actualizar)
  const [editando, setEditando] = useState<Accion | null>(null)
  const [codigoEdit, setCodigoEdit] = useState('')
  const [nombreEdit, setNombreEdit] = useState('')
  const [plazoEdit, setPlazoEdit] = useState('1')
  const [prioridadEdit, setPrioridadEdit] = useState<'baja' | 'media' | 'alta'>('media')
  const [activoEdit, setActivoEdit] = useState(true)

  const guardarEdicion = async (event: FormEvent) => {
    event.preventDefault()
    if (!editando) return
    const guardado = await actualizar.run(editando.idAccion, {
      codigo: codigoEdit.trim(),
      nombre: nombreEdit.trim(),
      plazoDias: Number(plazoEdit),
      prioridad: prioridadEdit,
      activo: activoEdit,
    })
    if (guardado) {
      setEditando(null)
      onReload()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const creado = await crear.run({
      codigo: codigo.trim(),
      nombre: nombre.trim(),
      plazoDias: Number(plazoDias),
      prioridad,
    })
    if (creado) {
      setCodigo('')
      setNombre('')
      onReload()
    }
  }

  return (
    <>
      <form onSubmit={submit} className={form.inline}>
        <Field label="Código" htmlFor="accion-codigo" className={form.inlineField}>
          <input
            id="accion-codigo"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="accion-nombre" className={form.inlineField}>
          <input
            id="accion-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Plazo (días)" htmlFor="accion-plazo" className="w-28 flex-none">
          <input
            id="accion-plazo"
            type="number"
            min={0}
            value={plazoDias}
            onChange={(event) => setPlazoDias(event.target.value)}
            className={form.input}
          />
        </Field>
        <Field label="Prioridad" htmlFor="accion-prioridad" className="w-36 flex-none">
          <select
            id="accion-prioridad"
            value={prioridad}
            onChange={(event) => setPrioridad(event.target.value as typeof prioridad)}
            className={form.input}
          >
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
          </select>
        </Field>
        <button type="submit" disabled={crear.pending} className={cx(button.primary, 'flex-none')}>
          {crear.pending ? 'Agregando…' : 'Agregar acción'}
        </button>
      </form>
      <ApiErrorMessage error={crear.error} />
      <Lista empty={acciones.length === 0}>
        {acciones.map((accion) => (
          <Fila
            key={accion.idAccion}
            codigo={accion.codigo}
            nombre={accion.nombre}
            detalle={`${accion.plazoDias} día(s) · ${accion.prioridad}`}
            activo={accion.activo}
            onEdit={() => {
              setEditando(accion)
              setCodigoEdit(accion.codigo)
              setNombreEdit(accion.nombre)
              setPlazoEdit(String(accion.plazoDias))
              setPrioridadEdit(accion.prioridad)
              setActivoEdit(accion.activo)
            }}
          />
        ))}
      </Lista>
      <EditarModal
        open={!!editando}
        title={`Editar acción ${editando?.codigo ?? ''}`}
        onClose={() => setEditando(null)}
        onSubmit={guardarEdicion}
        pending={actualizar.pending}
        error={actualizar.error}
      >
        <Field
          label="Código"
          htmlFor="editar-accion-codigo"
          hint="Cambiarlo puede afectar automatizaciones que lo referencian."
        >
          <input
            id="editar-accion-codigo"
            value={codigoEdit}
            onChange={(event) => setCodigoEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="editar-accion-nombre">
          <input
            id="editar-accion-nombre"
            value={nombreEdit}
            onChange={(event) => setNombreEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Plazo (días)" htmlFor="editar-accion-plazo">
          <input
            id="editar-accion-plazo"
            type="number"
            min={0}
            value={plazoEdit}
            onChange={(event) => setPlazoEdit(event.target.value)}
            className={form.input}
          />
        </Field>
        <Field label="Prioridad" htmlFor="editar-accion-prioridad">
          <select
            id="editar-accion-prioridad"
            value={prioridadEdit}
            onChange={(event) => setPrioridadEdit(event.target.value as typeof prioridadEdit)}
            className={form.input}
          >
            <option value="baja">Baja</option>
            <option value="media">Media</option>
            <option value="alta">Alta</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={activoEdit}
            onChange={(event) => setActivoEdit(event.target.checked)}
          />
          Acción activa
        </label>
      </EditarModal>
    </>
  )
}

function EstadosPanel({
  estados,
  onReload,
}: {
  estados: EstadoSeguimientoCatalogo[]
  onReload: () => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [esTerminal, setEsTerminal] = useState(false)
  const crear = useApiAction(endpoints.catalogos.estados.crear)
  const actualizar = useApiAction(endpoints.catalogos.estados.actualizar)
  const [editando, setEditando] = useState<EstadoSeguimientoCatalogo | null>(null)
  const [codigoEdit, setCodigoEdit] = useState('')
  const [nombreEdit, setNombreEdit] = useState('')
  const [terminalEdit, setTerminalEdit] = useState(false)
  const [activoEdit, setActivoEdit] = useState(true)

  const guardarEdicion = async (event: FormEvent) => {
    event.preventDefault()
    if (!editando) return
    const guardado = await actualizar.run(editando.idEstado, {
      codigo: codigoEdit.trim(),
      nombre: nombreEdit.trim(),
      esTerminal: terminalEdit,
      activo: activoEdit,
    })
    if (guardado) {
      setEditando(null)
      onReload()
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const creado = await crear.run({ codigo: codigo.trim(), nombre: nombre.trim(), esTerminal })
    if (creado) {
      setCodigo('')
      setNombre('')
      setEsTerminal(false)
      onReload()
    }
  }

  return (
    <>
      <form onSubmit={submit} className={form.inline}>
        <Field label="Código" htmlFor="estado-codigo" className={form.inlineField}>
          <input
            id="estado-codigo"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="estado-nombre" className={form.inlineField}>
          <input
            id="estado-nombre"
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <label className="flex items-center gap-1 pb-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={esTerminal}
            onChange={(event) => setEsTerminal(event.target.checked)}
          />
          Terminal
        </label>
        <button type="submit" disabled={crear.pending} className={cx(button.primary, 'flex-none')}>
          {crear.pending ? 'Agregando…' : 'Agregar estado'}
        </button>
      </form>
      <ApiErrorMessage error={crear.error} />
      <Lista empty={estados.length === 0}>
        {estados.map((estado) => (
          <Fila
            key={estado.idEstado}
            codigo={estado.codigo}
            nombre={estado.nombre}
            detalle={estado.esTerminal ? 'Terminal' : 'No terminal'}
            activo={estado.activo}
            onEdit={() => {
              setEditando(estado)
              setCodigoEdit(estado.codigo)
              setNombreEdit(estado.nombre)
              setTerminalEdit(estado.esTerminal)
              setActivoEdit(estado.activo)
            }}
          />
        ))}
      </Lista>
      <EditarModal
        open={!!editando}
        title={`Editar estado ${editando?.codigo ?? ''}`}
        onClose={() => setEditando(null)}
        onSubmit={guardarEdicion}
        pending={actualizar.pending}
        error={actualizar.error}
      >
        <Field
          label="Código"
          htmlFor="editar-estado-codigo"
          hint="Cambiarlo puede afectar automatizaciones que lo referencian."
        >
          <input
            id="editar-estado-codigo"
            value={codigoEdit}
            onChange={(event) => setCodigoEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <Field label="Nombre visible" htmlFor="editar-estado-nombre">
          <input
            id="editar-estado-nombre"
            value={nombreEdit}
            onChange={(event) => setNombreEdit(event.target.value)}
            required
            className={form.input}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={terminalEdit}
            onChange={(event) => setTerminalEdit(event.target.checked)}
          />
          Estado terminal (cierra el seguimiento)
        </label>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={activoEdit}
            onChange={(event) => setActivoEdit(event.target.checked)}
          />
          Estado activo
        </label>
      </EditarModal>
    </>
  )
}

/** Mantenimiento de catálogos: canales, tipos, resultados, acciones y estados. */
export function CatalogosPage() {
  const [tab, setTab] = useState<Tab>('canales')
  const catalogos = useApiResource(() => endpoints.catalogos.list(), [])

  return (
    <>
      <PageHeader
        title="Catálogos"
        description="Agrega o desactiva canales, tipos de interacción, resultados, acciones y estados."
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={tab === item.id ? button.tabActive : button.tab}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Panel title={TABS.find((item) => item.id === tab)?.label ?? 'Catálogo'}>
        {catalogos.loading ? (
          <LoadingState label="Cargando catálogos…" />
        ) : catalogos.error ? (
          <ApiErrorMessage error={catalogos.error} />
        ) : catalogos.data ? (
          tab === 'canales' ? (
            <CanalesPanel canales={catalogos.data.canales} onReload={catalogos.reload} />
          ) : tab === 'tipos' ? (
            <TiposPanel
              tipos={catalogos.data.tipos}
              categorias={catalogos.data.categorias}
              onReload={catalogos.reload}
            />
          ) : tab === 'resultados' ? (
            <ResultadosPanel resultados={catalogos.data.resultados} onReload={catalogos.reload} />
          ) : tab === 'acciones' ? (
            <AccionesPanel acciones={catalogos.data.acciones} onReload={catalogos.reload} />
          ) : (
            <EstadosPanel
              estados={catalogos.data.estadosSeguimiento}
              onReload={catalogos.reload}
            />
          )
        ) : null}
      </Panel>
    </>
  )
}
