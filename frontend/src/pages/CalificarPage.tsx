import { useState } from 'react'
import type { EncuestaPendiente } from '../api/types'
import { endpoints } from '../api/endpoints'
import { ApiErrorMessage, LoadingState } from '../components/ui/AsyncState'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { StarRating } from '../components/ui/StarRating'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, form } from '../styles/ui'
import { cx } from '../styles/cx'

type ResultadoEntrega = 'me_llego_bien' | 'no_me_llego_bien'
type ValorResena = {
  calificacion: number
  comentario: string
  resultado: ResultadoEntrega | ''
}

const valorInicial: ValorResena = { calificacion: 0, comentario: '', resultado: '' }

/** Reseña de pedidos: estrellas, comentario y resultado de la entrega en un solo envío. */
export function CalificarPage() {
  const encuestas = useApiResource(() => endpoints.encuestas.pendientes(), [])
  const enviar = useApiAction(
    async (encuesta: EncuestaPendiente, valor: ValorResena) => {
      await endpoints.resenas.guardar({
        idEncuesta: encuesta.idEncuesta,
        calificacion: valor.calificacion,
        comentario: valor.comentario.trim() || undefined,
      })
      return endpoints.encuestas.responder(
        encuesta.idEncuesta,
        valor.resultado as ResultadoEntrega,
      )
    },
  )
  const [valores, setValores] = useState<Record<number, ValorResena>>({})
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [derivado, setDerivado] = useState(false)

  const valorDe = (idEncuesta: number): ValorResena =>
    valores[idEncuesta] ?? valorInicial

  const actualizar = (idEncuesta: number, cambios: Partial<ValorResena>) =>
    setValores((actuales) => ({
      ...actuales,
      [idEncuesta]: { ...valorDe(idEncuesta), ...cambios },
    }))

  /** Guardar primero la reseña permite reintentar la encuesta si esa llamada falla. */
  const enviarResena = async (encuesta: EncuestaPendiente) => {
    setMensaje(null)
    setDerivado(false)
    const respuesta = await enviar.run(encuesta, valorDe(encuesta.idEncuesta))
    if (respuesta) {
      setDerivado(respuesta.derivadoPostventa)
      setMensaje(
        respuesta.derivadoPostventa
          ? `Pedido #${encuesta.idPedido}: tu caso quedó derivado a Postventa.`
          : `¡Gracias! Tu reseña del pedido #${encuesta.idPedido} fue enviada.`,
      )
      encuestas.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Mis pedidos › Calificar"
        description="Califica tus pedidos, cuéntanos cómo llegaron y déjanos un comentario."
      />

      {mensaje && <p className={feedback.success}>{mensaje}</p>}
      {derivado && (
        <p className={feedback.info}>
          Para reclamar, entra a E-Commerce y usa la ruta de reclamos existente
          («Mis pedidos › Reclamo»). El CRM no duplica ese flujo.
        </p>
      )}

      <ApiErrorMessage error={enviar.error} />

      {encuestas.loading ? (
        <LoadingState label="Cargando pedidos…" />
      ) : (encuestas.data ?? []).length === 0 ? (
        <Panel title="Sin pedidos pendientes">
          <p className="text-sm text-muted">No tienes pedidos por calificar.</p>
        </Panel>
      ) : (
        (encuestas.data ?? []).map((encuesta) => {
          const valor = valorDe(encuesta.idEncuesta)
          const incompleto = valor.calificacion === 0 || valor.resultado === ''
          return (
            <Panel key={encuesta.idEncuesta} title={`Pedido #${encuesta.idPedido}`}>
              <p className="text-sm text-muted">{encuesta.detalle}</p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className={form.field}>
                  <span className={form.label}>Tu calificación</span>
                  <div className="mt-1 flex items-center gap-3">
                    <StarRating
                      value={valor.calificacion}
                      onChange={(calificacion) =>
                        actualizar(encuesta.idEncuesta, { calificacion })
                      }
                    />
                    <span className="text-sm text-muted">
                      {valor.calificacion > 0
                        ? `${valor.calificacion} / 5`
                        : 'Sin calificación'}
                    </span>
                  </div>
                </div>

                <label className={form.field}>
                  <span className={form.label}>¿Cómo llegó tu pedido?</span>
                  <select
                    value={valor.resultado}
                    onChange={(event) =>
                      actualizar(encuesta.idEncuesta, {
                        resultado: event.target.value as ResultadoEntrega | '',
                      })
                    }
                    className={form.input}
                  >
                    <option value="">Selecciona una opción</option>
                    <option value="me_llego_bien">Me llegó bien</option>
                    <option value="no_me_llego_bien">No me llegó bien</option>
                  </select>
                </label>
              </div>

              <label className={cx(form.field, 'mt-4')}>
                <span className={form.label}>Comentario (opcional)</span>
                <textarea
                  value={valor.comentario}
                  onChange={(event) =>
                    actualizar(encuesta.idEncuesta, { comentario: event.target.value })
                  }
                  maxLength={1000}
                  rows={2}
                  placeholder="Cuéntanos cómo fue tu pedido…"
                  className={form.textarea}
                />
              </label>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={enviar.pending || incompleto}
                  onClick={() => void enviarResena(encuesta)}
                  className={button.primary}
                >
                  {enviar.pending ? 'Enviando…' : 'Enviar reseña'}
                </button>
                {incompleto && (
                  <span className="text-xs text-muted">
                    Elige las estrellas y cómo llegó el pedido.
                  </span>
                )}
              </div>
            </Panel>
          )
        })
      )}
    </>
  )
}
