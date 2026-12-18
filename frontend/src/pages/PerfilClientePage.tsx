import { endpoints } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { useApiResource } from '../hooks/useApiResource'

/** Datos del maestro de clientes que el propio cliente puede consultar. */
export function PerfilClientePage() {
  const auth = useAuth()
  const idCliente = auth.user?.idCliente ?? auth.user?.id ?? 0
  const perfil = useApiResource(() => endpoints.clientes.byId(idCliente), [idCliente])

  return (
    <>
      <PageHeader
        title="Mi perfil"
        description="Tus datos registrados en el ecommerce."
      />

      {perfil.loading ? (
        <LoadingState label="Cargando perfil…" />
      ) : perfil.error ? (
        <ApiErrorMessage error={perfil.error} />
      ) : perfil.data ? (
        <Panel title={`Cliente #${perfil.data.idCliente}`}>
          <dl className="mt-2 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-muted">Nombre</dt>
              <dd>{perfil.data.nombre || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">RUT</dt>
              <dd>{perfil.data.rut || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">Correo</dt>
              <dd>{perfil.data.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-muted">ID de cliente</dt>
              <dd className="font-mono">{perfil.data.idCliente}</dd>
            </div>
          </dl>
        </Panel>
      ) : null}
    </>
  )
}
