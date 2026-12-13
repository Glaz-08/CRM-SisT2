import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { RRHH_PORTAL_URL } from '../auth/session'
import { Field } from '../components/ui/Field'
import { button, feedback, form, layout, panel } from '../styles/ui'

export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (auth.isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await auth.login(username.trim(), password)
      const redirectTo =
        (location.state as { from?: string } | null)?.from ?? '/'
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`${layout.page} flex items-center justify-center px-4 py-16`}>
      <div className={`${panel.base} w-full max-w-md p-8`}>
        <p className="font-brand text-3xl font-semibold tracking-tight text-brick">
          LesGo<span className="ml-2 rounded-md bg-stud px-1.5 py-0.5 align-middle font-display text-[11px] font-bold text-brick-dark">CRM</span>
        </p>
        <h1 className="mt-6 font-display text-2xl font-extrabold tracking-tight text-ink">Iniciar sesión</h1>
        <p className="mt-1 text-sm text-muted">Ingresa con tu cuenta de empleado.</p>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
          <Field label="Usuario o correo" htmlFor="login-username">
            <input
              id="login-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className={form.input}
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Contraseña" htmlFor="login-password">
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={form.input}
              autoComplete="current-password"
              required
            />
          </Field>

          {error ? <p className={feedback.error}>{error}</p> : null}

          <button type="submit" className={`${button.primary} w-full`} disabled={loading}>
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-muted">
            Inicia sesión en el portal del ERP y abre el CRM desde ahí.
          </p>
          <a href={RRHH_PORTAL_URL} className={`${button.secondary} mt-3 inline-flex w-full justify-center`}>
            Ir al portal de RRHH
          </a>
        </div>

      </div>
    </div>
  )
}
