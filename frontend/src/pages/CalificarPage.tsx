import { useState } from 'react'
import { endpoints } from '../api/endpoints'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback } from '../styles/ui'
import { cx } from '../styles/cx'

/** «Mis pedidos › Calificar»: el cliente responde la encuesta de recepción (2C.6). */
export function CalificarPage() {
  const auth = useAuth()
  const encuestas = useApiResource(() => endpoints.encuestas.pendientes(), [])
  const responder = useApiAction(
    (idEncuesta: number, resultado: 'me_llego_bien' | 'no_me_llego_bien') =>
      endpoints.encuestas.responder(idEncuesta, resultado),
  )
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [derivado, setDerivado] = useState(false)

  const contestar = async (
    idEncuesta: number,
    resultado: 'me_llego_bien' | 'no_me_llego_bien',
  ) => {
    setMensaje(null)
    const respuesta = await responder.run(idEncuesta, resultado)
    if (respuesta) {
      setDerivado(respuesta.derivadoPostventa)
      setMensaje(
        respuesta.derivadoPostventa
          ? `Pedido #${encuestas.data?.find((e) => e.idEncuesta === idEncuesta)?.idPedido ?? ''}: tu caso quedó derivado a Postventa.`
          : '¡Gracias! Registramos que recibiste tu pedido correctamente.',
      )
      encuestas.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Mis pedidos › Calificar"
        description="Cuéntanos cómo llegó tu pedido para cerrar el caso o derivarlo a Postventa."
      />

      {auth.user?.tipo !== 'cliente' && (
        <p className={feedback.info}>
          Esta página es para clientes con login del CRM.
        </p>
      )}

      {mensaje && <p className={feedback.success}>{mensaje}</p>}
      {derivado && (
        <p className={feedback.info}>
          Para reclamar, entra a E-Commerce y usa la ruta de reclamos existente
          («Mis pedidos › Reclamo»). El CRM no duplica ese flujo.
        </p>
      )}

      <ApiErrorMessage error={responder.error} />

      {encuestas.loading ? (
        <LoadingState label="Cargando encuestas…" />
      ) : (encuestas.data ?? []).length === 0 ? (
        <Panel title="Sin encuestas pendientes">
          <p className="text-sm text-muted">No tienes pedidos por calificar.</p>
        </Panel>
      ) : (
        (encuestas.data ?? []).map((encuesta) => (
          <Panel key={encuesta.idEncuesta} title={`Pedido #${encuesta.idPedido}`}>
            <p className="text-sm text-muted">{encuesta.detalle}</p>
            <div className={cx('mt-4 flex flex-col gap-2 sm:flex-row')}>
              <button
                type="button"
                disabled={responder.pending}
                onClick={() => void contestar(encuesta.idEncuesta, 'me_llego_bien')}
                className={button.primary}
              >
                Me llegó bien
              </button>
              <button
                type="button"
                disabled={responder.pending}
                onClick={() => void contestar(encuesta.idEncuesta, 'no_me_llego_bien')}
                className={cx(button.secondary, 'text-brick-dark')}
              >
                No me llegó bien
              </button>
            </div>
          </Panel>
        ))
      )}
    </>
  )
}
