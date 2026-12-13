import { useState, type FormEvent } from 'react'
import { endpoints } from '../api/endpoints'
import { opcionesEmpleados } from '../api/pickers'
import type { TipoEmpleado } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { EntityPicker } from '../components/ui/EntityPicker'
import { Field } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, form } from '../styles/ui'
import { cx } from '../styles/cx'

const columns: Column<Awaited<ReturnType<typeof endpoints.empleados.perfiles.list>>[number]>[] = [
  { key: 'id', header: 'ID empleado', render: (row) => <span className="font-mono text-xs">{row.idEmpleado}</span> },
  { key: 'tipo', header: 'Perfil', render: (row) => (row.tipo === 'externo' ? 'Externo (Familia A)' : 'Interno (Familia B)') },
  { key: 'fecha', header: 'Actualizado', render: (row) => new Date(row.fechaActualizacion).toLocaleDateString() },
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
  const guardar = useApiAction((idEmpleado: number, tipo: TipoEmpleado) =>
    endpoints.empleados.perfiles.update(idEmpleado, tipo),
  )
  const [idEmpleado, setIdEmpleado] = useState('')
  const [tipo, setTipo] = useState<TipoEmpleado>('interno')
  const [mensaje, setMensaje] = useState<string | null>(null)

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
        title="Perfiles de ejecutivos"
        description="Clasifica a los ejecutivos del CRM como internos (Familia B) o externos (Familia A)."
      />

      {!esAdmin ? (
        <Panel title="Sin permisos">
          <p className={feedback.info}>
            Solo un Administrador o CRM_ADMIN puede asignar perfiles.
          </p>
        </Panel>
      ) : (
        <>
          <Panel title="Asignar perfil" description="El ejecutivo debe existir en RRHH con un rol del CRM.">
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

          <Panel title="Perfiles asignados">
            <DataTable
              columns={columns}
              rows={perfiles.data ?? []}
              getRowKey={(row) => row.idEmpleado}
              loading={perfiles.loading}
              error={perfiles.error}
              onRetry={perfiles.reload}
              emptyMessage="Aún no hay perfiles asignados; los ejecutivos se consideran internos."
              caption="Perfiles de ejecutivos"
            />
          </Panel>
        </>
      )}
    </>
  )
}
