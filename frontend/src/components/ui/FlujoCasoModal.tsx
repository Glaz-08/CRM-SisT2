import { DetailModal } from './DetailModal'
import { FlujoCaso } from './FlujoCaso'

type FlujoCasoModalProps = {
  open: boolean
  title: string
  idCliente: number | null | undefined
  idCaso: number | null | undefined
  onClose: () => void
}

/** Modal compartido para abrir el flujo desde Casos o la Ficha. */
export function FlujoCasoModal({
  open,
  title,
  idCliente,
  idCaso,
  onClose,
}: FlujoCasoModalProps) {
  return (
    <DetailModal open={open} size="xl" title={title} onClose={onClose}>
      <FlujoCaso idCliente={idCliente} idCaso={idCaso} enabled={open} />
    </DetailModal>
  )
}
