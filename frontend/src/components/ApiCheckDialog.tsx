import { useCallback, useEffect, useRef, useState } from 'react'
import { checkHealth, type HealthResult } from '../hooks/useCrmApi'
import { crmId } from '../data/modules'
import { button, dialog, healthTone, type HealthTone } from '../styles/ui'
import { cx } from '../styles/cx'

const TITLE_ID = crmId('api-check-title')

type DialogState = { status: 'checking' } | HealthResult

const errorHelp: Record<Extract<HealthResult, { status: 'error' }>['reason'], string> = {
  network: 'No pudimos conectarnos con el servicio. Revisa tu conexión o inténtalo de nuevo en unos minutos.',
  timeout: 'El servicio está tardando más de lo normal en responder. Inténtalo de nuevo en unos minutos.',
  http: 'El servicio respondió con un error. Si el problema continúa, contacta al equipo de soporte.',
}

const indicatorLabel: Record<HealthTone, string> = {
  checking: 'Verificando…',
  ok: 'Sistema operativo',
  error: 'Sin conexión',
}

const shortLabel: Record<HealthTone, string> = {
  checking: 'Verificando',
  ok: 'Sistema',
  error: 'Sin conexión',
}

const indicatorDot: Record<HealthTone, string> = {
  checking: 'bg-white/60 animate-pulse',
  ok: 'bg-lego-green',
  error: 'bg-stud',
}

function StatusIcon({ status }: { status: HealthTone }) {
  if (status === 'checking') {
    return (
      <svg viewBox="0 0 24 24" className="size-7 animate-spin" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {status === 'ok' ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <path d="M7 7l10 10M17 7 7 17" />}
    </svg>
  )
}

/** Indicador de estado del sistema en el header; al hacer clic muestra el detalle y permite reintentar. */
export function ApiCheckDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<DialogState>({ status: 'checking' })

  const runCheck = useCallback(async () => {
    setState({ status: 'checking' })
    setState(await checkHealth())
  }, [])

  useEffect(() => {
    void runCheck()
  }, [runCheck])

  const open = () => {
    dialogRef.current?.showModal()
    void runCheck()
  }

  const close = () => dialogRef.current?.close()

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-stud"
      >
        <span aria-hidden="true" className={cx('size-2.5 rounded-full', indicatorDot[state.status])} />
        <span className="md:hidden">{shortLabel[state.status]}</span>
        <span className="hidden md:inline">{indicatorLabel[state.status]}</span>
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={TITLE_ID}
        className={dialog.root}
        onClick={(event) => {
          // Cerrar al hacer clic en el fondo oscuro (fuera de la ventana).
          if (event.target === event.currentTarget) close()
        }}
      >
        <div className={dialog.body} aria-live="polite">
          <div className={cx(dialog.icon, healthTone[state.status].icon)}>
            <StatusIcon status={state.status} />
          </div>

          {state.status === 'checking' && (
            <>
              <h2 id={TITLE_ID} className={dialog.title}>Verificando el sistema…</h2>
              <p className={dialog.text}>Estamos comprobando la conexión con el CRM.</p>
            </>
          )}

          {state.status === 'ok' && (
            <>
              <h2 id={TITLE_ID} className={dialog.title}>Todo funciona correctamente</h2>
              <p className={dialog.text}>El CRM está en línea y respondiendo con normalidad.</p>
            </>
          )}

          {state.status === 'error' && (
            <>
              <h2 id={TITLE_ID} className={dialog.title}>Servicio no disponible</h2>
              <p className={dialog.text}>{errorHelp[state.reason]}</p>
            </>
          )}

          <div className={dialog.actions}>
            <button type="button" onClick={() => void runCheck()} disabled={state.status === 'checking'} className={button.secondary}>
              Verificar de nuevo
            </button>
            <button type="button" onClick={close} autoFocus className={cx(button.primary, 'flex-1')}>
              Cerrar
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
