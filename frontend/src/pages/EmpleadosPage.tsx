import { useState, type FormEvent } from 'react'
import { formatDate } from '../api/date'
import { endpoints } from '../api/endpoints'
import { opcionesEmpleados } from '../api/pickers'
import {
  mensajeRutInvalido,
  normalizarRut,
  rutValido,
} from '../api/rut'
import type {
  CreateEjecutivoDto,
  EmpleadoMaestro,
  TipoEmpleado,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, form } from '../styles/ui'
import { cx } from '../styles/cx'

const ejecutivosColumns: Column<EmpleadoMaestro>[] = [
  { key: 'id', header: 'ID', render: (row) => <span className="font-mono text-xs">{row.idEmpleado}</span> },
  { key: 'nombre', header: 'Empleado', render: (row) => row.nombre || '—' },
  { key: 'cargo', header: 'Roles RRHH', render: (row) => row.cargo ?? '—' },
]

const columns = (
  nombreEmpleado: (idEmpleado: number) => string,
): Column<Awaited<ReturnType<typeof endpoints.empleados.perfiles.list>>[number]>[] => [
  { key: 'id', header: 'ID empleado', sortValue: (row) => row.idEmpleado, render: (row) => <span className="font-mono text-xs">{row.idEmpleado}</span> },
  { key: 'nombre', header: 'Empleado', sortValue: (row) => nombreEmpleado(row.idEmpleado), render: (row) => nombreEmpleado(row.idEmpleado) },
  { key: 'tipo', header: 'Perfil', sortValue: (row) => row.tipo, render: (row) => (row.tipo === 'externo' ? 'Externo (Familia A)' : 'Interno (Familia B)') },
  { key: 'fecha', header: 'Actualizado', className: 'whitespace-nowrap', sortValue: (row) => row.fechaActualizacion, render: (row) => formatDate(row.fechaActualizacion) },
]

/** Asignación de perfiles internos/externos: solo Administrador o CRM_ADMIN. */
export function EmpleadosPage() {
  const auth = useAuth()
  const esAdmin =
    auth.user?.role?.toLowerCase() === 'administrador' ||
    auth.user?.role?.toLowerCase() === 'crm_admin' ||
    (auth.user?.roles ?? []).some((rol) =>
      ['administrador', 'crm_admin'].includes(rol.toLowerCase()),
    )

  const perfiles = useApiResource(() => endpoints.empleados.perfiles.list(), [])
  const ejecutivos = useApiResource(() => endpoints.empleados.list(), [])
  const nombreEmpleado = (idEmpleado: number) =>
    ejecutivos.data?.find((empleado) => empleado.idEmpleado === idEmpleado)?.nombre ??
    `#${idEmpleado}`
  const guardar = useApiAction((idEmpleado: number, tipo: TipoEmpleado) =>
    endpoints.empleados.perfiles.update(idEmpleado, tipo),
  )
  const crear = useApiAction((dto: CreateEjecutivoDto) =>
    endpoints.empleados.create(dto),
  )
  const [idEmpleado, setIdEmpleado] = useState('')
  const [tipo, setTipo] = useState<TipoEmpleado>('interno')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState<CreateEjecutivoDto>({
    nombre: '',
    apellido: '',
    rut: '',
    email: '',
    password: '',
    role: 'CRM_EJECUTIVO',
    tipo: 'interno',
  })
  const [crearMensaje, setCrearMensaje] = useState<string | null>(null)

  const submitCrear = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCrearMensaje(null)
    if (!nuevo.nombre.trim() || !nuevo.apellido.trim() || !nuevo.rut.trim()) {
      setCrearMensaje('Nombre, apellido y RUT son obligatorios.')
      return
    }
    if (!nuevo.email.trim() || nuevo.password.length < 8) {
      setCrearMensaje('Correo válido y clave de al menos 8 caracteres.')
      return
    }
    if (!rutValido(nuevo.rut)) {
      setCrearMensaje(mensajeRutInvalido(nuevo.rut))
      return
    }
    const creado = await crear.run({
      ...nuevo,
      nombre: nuevo.nombre.trim(),
      apellido: nuevo.apellido.trim(),
      rut: normalizarRut(nuevo.rut),
      email: nuevo.email.trim(),
      tipo: nuevo.role === 'CRM_EJECUTIVO' ? nuevo.tipo : undefined,
    })
    if (creado) {
      setCrearMensaje(
        `Empleado #${creado.idEmpleado} creado en RRHH como ${creado.role}` +
          (creado.tipo ? ` (${creado.tipo}).` : '.'),
      )
      setNuevo({
        nombre: '',
        apellido: '',
        rut: '',
        email: '',
        password: '',
        role: 'CRM_EJECUTIVO',
        tipo: 'interno',
      })
      ejecutivos.reload()
      perfiles.reload()
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMensaje(null)
    const id = Number(idEmpleado)
    if (!Number.isInteger(id) || id < 1) {
      setMensaje('El ID de empleado debe ser un entero positivo.')
      return
    }
    const resultado = await guardar.run(id, tipo)
    if (resultado) {
      setMensaje(`Perfil de #${id} guardado como ${tipo}.`)
      setIdEmpleado('')
      perfiles.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Empleados CRM"
        description="Crea ejecutivos y analistas del CRM, y clasifica a los ejecutivos como internos (Familia B) o externos (Familia A)."
      />

      <p className={feedback.info}>
        Tu usuario es #{auth.user?.employeeId ?? '—'} ·{' '}
        {auth.user?.perfil === 'externo' ? 'Externo (Familia A)' : 'Interno (Familia B)'}.
        Los ejecutivos externos no pueden registrar interacciones ni seguimientos
        manuales; asigna su ID como Interno si deben hacerlo.
      </p>

      {!esAdmin ? (
        <Panel title="Sin permisos">
          <p className={feedback.info}>
            Solo un Administrador o CRM_ADMIN puede asignar perfiles.
          </p>
        </Panel>
      ) : (
        <>
          <SectionNav
            items={[
              { id: 'empleados-crear', label: 'Crear empleado' },
              { id: 'empleados-perfil', label: 'Asignar perfil' },
              { id: 'empleados-perfiles', label: 'Perfiles' },
              { id: 'empleados-vigentes', label: 'Empleados' },
            ]}
          />

          <Panel
            title="Crear empleado CRM"
            id="empleados-crear"
            description="Crea el empleado y usuario en RRHH con rol CRM_EJECUTIVO (interno/externo) o CRM_ANALISTA. Requiere permisos de administración en RRHH."
          >
            <form onSubmit={submitCrear} className={form.grid}>
              <Field label="Nombre" htmlFor="nuevo-ejecutivo-nombre">
                <input
                  id="nuevo-ejecutivo-nombre"
                  required
                  value={nuevo.nombre}
                  onChange={(event) => setNuevo({ ...nuevo, nombre: event.target.value })}
                  className={form.input}
                />
              </Field>
              <Field label="Apellido" htmlFor="nuevo-ejecutivo-apellido">
                <input
                  id="nuevo-ejecutivo-apellido"
                  required
                  value={nuevo.apellido}
                  onChange={(event) => setNuevo({ ...nuevo, apellido: event.target.value })}
                  className={form.input}
                />
              </Field>
              <Field
                label="RUT"
                htmlFor="nuevo-ejecutivo-rut"
                hint="Ej. 12345678-5 (el dígito verificador debe ser correcto)."
              >
                <input
                  id="nuevo-ejecutivo-rut"
                  required
                  value={nuevo.rut}
                  onChange={(event) => setNuevo({ ...nuevo, rut: event.target.value })}
                  className={form.input}
                  placeholder="12345678-5"
                />
              </Field>
              <Field label="Correo" htmlFor="nuevo-ejecutivo-email">
                <input
                  id="nuevo-ejecutivo-email"
                  type="email"
                  required
                  value={nuevo.email}
                  onChange={(event) => setNuevo({ ...nuevo, email: event.target.value })}
                  className={form.input}
                />
              </Field>
              <Field label="Clave" htmlFor="nuevo-ejecutivo-password" hint="Mínimo 8 caracteres.">
                <input
                  id="nuevo-ejecutivo-password"
                  type="password"
                  required
                  minLength={8}
                  value={nuevo.password}
                  onChange={(event) => setNuevo({ ...nuevo, password: event.target.value })}
                  className={form.input}
                />
              </Field>
              <Field
                label="Rol CRM"
                htmlFor="nuevo-empleado-role"
                hint="El analista es solo lectura, salvo el modelo de potencial."
              >
                <select
                  id="nuevo-empleado-role"
                  value={nuevo.role}
                  onChange={(event) =>
                    setNuevo({
                      ...nuevo,
                      role: event.target.value as CreateEjecutivoDto['role'],
                    })
                  }
                  className={form.input}
                >
                  <option value="CRM_EJECUTIVO">CRM_EJECUTIVO · ejecutivo</option>
                  <option value="CRM_ANALISTA">CRM_ANALISTA · analista</option>
                </select>
              </Field>
              {nuevo.role === 'CRM_EJECUTIVO' && (
                <Field
                  label="Perfil"
                  htmlFor="nuevo-ejecutivo-tipo"
                  hint="Externo no registra interacciones/seguimientos manuales; elige Interno si los necesitará."
                >
                  <select
                    id="nuevo-ejecutivo-tipo"
                    value={nuevo.tipo ?? 'interno'}
                    onChange={(event) =>
                      setNuevo({ ...nuevo, tipo: event.target.value as TipoEmpleado })
                    }
                    className={form.input}
                  >
                    <option value="interno">Interno · Familia B</option>
                    <option value="externo">Externo · Familia A</option>
                  </select>
                </Field>
              )}
              <div className="sm:col-span-2">
                <ApiErrorMessage error={crear.error} />
              </div>
              {crearMensaje && (
                <p className={cx(feedback.success, 'sm:col-span-2')}>{crearMensaje}</p>
              )}
              <div className={cx(form.actions, 'sm:col-span-2')}>
                <button type="submit" disabled={crear.pending} className={button.primary}>
                  {crear.pending ? 'Creando…' : 'Crear empleado'}
                </button>
              </div>
            </form>
          </Panel>

          <Panel title="Asignar perfil" id="empleados-perfil" description="Solo aplica a CRM_EJECUTIVO; el analista no tiene familia.">
            <form onSubmit={submit} className={form.inline}>
              <div className={form.inlineField}>
                <EntityPicker
                  id="perfil-empleado"
                  label="Empleado"
                  value={idEmpleado ? Number(idEmpleado) : null}
                  onChange={(id) => setIdEmpleado(id ? String(id) : '')}
                  fetchOptions={opcionesEmpleados}
                  searchPlaceholder="Buscar por nombre, cargo o ID…"
                />
              </div>
              <Field label="Perfil" htmlFor="perfil-tipo" className={form.inlineField}>
                <select
                  id="perfil-tipo"
                  value={tipo}
                  onChange={(event) => setTipo(event.target.value as TipoEmpleado)}
                  className={form.input}
                >
                  <option value="interno">Interno · Familia B</option>
                  <option value="externo">Externo · Familia A</option>
                </select>
              </Field>
              <button type="submit" disabled={guardar.pending || !idEmpleado.trim()} className={cx(button.primary, 'flex-none')}>
                {guardar.pending ? 'Guardando…' : 'Guardar'}
              </button>
            </form>
            <ApiErrorMessage error={guardar.error} />
            {mensaje && <p className={feedback.success}>{mensaje}</p>}
          </Panel>

          <Panel title="Perfiles asignados" id="empleados-perfiles">
            <DataTable
              columns={columns(nombreEmpleado)}
              rows={perfiles.data ?? []}
              getRowKey={(row) => row.idEmpleado}
              loading={perfiles.loading}
              error={perfiles.error}
              onRetry={perfiles.reload}
              emptyMessage="Aún no hay perfiles asignados; los ejecutivos se consideran internos."
              caption="Perfiles de ejecutivos"
            />
          </Panel>

          <Panel title="Empleados CRM vigentes en RRHH" id="empleados-vigentes">
            <DataTable
              columns={ejecutivosColumns}
              rows={ejecutivos.data ?? []}
              getRowKey={(row) => row.idEmpleado}
              loading={ejecutivos.loading}
              error={ejecutivos.error}
              onRetry={ejecutivos.reload}
              emptyMessage="RRHH no devolvió empleados del CRM."
              caption="Empleados del CRM"
            />
          </Panel>
        </>
      )}
    </>
  )
}
