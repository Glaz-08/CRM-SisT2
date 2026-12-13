import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../styles/cx'
import { button } from '../../styles/ui'

type DetailModalProps = {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  size?: 'md' | 'lg' | 'xl'
}

const MODAL_WIDTH: Record<NonNullable<DetailModalProps['size']>, string> = {
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  xl: 'max-w-6xl',
}

const FOCUSABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Panel de detalle de solo lectura, sobre la tabla y sin sacar de la vista. */
export function DetailModal({ open, title, onClose, children, size = 'md' }: DetailModalProps) {
  const dialogoRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previo = document.activeElement as HTMLElement | null
    const dialogo = dialogoRef.current
    dialogo?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !dialogo) return
      const focos = Array.from(
        dialogo.querySelectorAll<HTMLElement>(FOCUSABLES),
      ).filter((elemento) => elemento.offsetParent !== null)
      if (focos.length === 0) return
      const primero = focos[0]
      const ultimo = focos[focos.length - 1]
      if (document.activeElement === dialogo) {
        event.preventDefault()
        const destino = event.shiftKey ? ultimo : primero
        destino.focus()
        return
      }
      if (event.shiftKey && document.activeElement === primero) {
        event.preventDefault()
        ultimo.focus()
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault()
        primero.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previo?.focus()
    }
  }, [open])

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
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx(
          'max-h-[85vh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none',
          MODAL_WIDTH[size],
        )}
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
