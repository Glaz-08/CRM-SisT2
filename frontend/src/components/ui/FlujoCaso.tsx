import { endpoints } from '../../api/endpoints'
import { ErrorState, LoadingState } from './AsyncState'
import { GrafoCaso } from './GrafoCaso'
import { useApiResource } from '../../hooks/useApiResource'
import { feedback } from '../../styles/ui'

type FlujoCasoProps = {
  idCliente: number | null | undefined
  idCaso: number | null | undefined
  /** Permite cargar el flujo solo cuando se abre la pestaña/modal. */
  enabled?: boolean
}

/** Única vista del flujo de un caso: grafo + lista/timeline. */
export function FlujoCaso({ idCliente, idCaso, enabled = true }: FlujoCasoProps) {
  const valido =
    typeof idCliente === 'number' &&
    Number.isInteger(idCliente) &&
    idCliente > 0 &&
    typeof idCaso === 'number' &&
    Number.isInteger(idCaso) &&
    idCaso > 0

  const grafo = useApiResource(
    () =>
      valido
        ? endpoints.casos.grafo(Number(idCliente), Number(idCaso))
        : Promise.reject(new Error('Caso inválido')),
    [idCliente, idCaso],
    { enabled: enabled && valido },
  )

  if (!valido) {
    return (
      <p className={feedback.info}>
        No se puede abrir el flujo: falta la interacción de origen.
      </p>
    )
  }
  if (!enabled) return null
  if (grafo.loading) return <LoadingState label="Cargando flujo de interacción…" />
  if (grafo.error) {
    return <ErrorState error={grafo.error} onRetry={grafo.reload} />
  }
  return grafo.data ? <GrafoCaso grafo={grafo.data} /> : null
}
