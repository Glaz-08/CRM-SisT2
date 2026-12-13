import { badge } from '../../styles/ui'
import { cx } from '../../styles/cx'

export const ESTADO_LABELS: Record<string, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  completado: 'Completado',
  cancelado: 'Cancelado',
  registrada: 'Registrada',
  asignada: 'Asignada',
  en_gestion: 'En gestión',
  cerrada: 'Cerrada',
  nuevo: 'Nuevo',
  activo: 'Activo',
  inactivo: 'Inactivo',
  recuperado: 'Recuperado',
}

/** Badge con el color y la etiqueta en español de cada estado de seguimiento. */
export function StatusBadge({ estado }: { estado: string }) {
  const colores = badge as Record<string, string>
  const color = estado in colores ? colores[estado] : badge.neutral
  return (
    <span className={cx(badge.base, color)}>
      {ESTADO_LABELS[estado] ?? estado}
    </span>
  )
}
