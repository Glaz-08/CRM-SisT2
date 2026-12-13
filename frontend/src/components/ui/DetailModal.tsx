import { useEffect, type ReactNode } from 'react'
import { cx } from '../../styles/cx'
import { button } from '../../styles/ui'

type DetailModalProps = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

/** Panel de detalle de solo lectura, sobre la tabla y sin sacar de la vista. */
export function DetailModal({ open, title, onClose, children }: DetailModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">{title}</h2>
          <button type="button" onClick={onClose} className={cx(button.secondary, 'flex-none')}>
            Cerrar
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}
