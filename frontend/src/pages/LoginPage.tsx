import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Field } from '../components/ui/Field'
import { button, feedback, form, layout, panel } from '../styles/ui'

export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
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
      <div className={`${panel.base} w-full max-w-md`}>
        <h1 className={panel.title}>Iniciar sesión · LesGo CRM</h1>
        <p className="mt-2 text-sm text-muted">
          Ingreso al CRM. Sin autenticación se usa una sesión demo; con
          autenticación se valida contra RRHH.
        </p>

        <form onSubmit={onSubmit} className={`${form.grid} mt-6`}>
          <Field label="Usuario" htmlFor="login-username">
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

          <button type="submit" className={button.primary} disabled={loading}>
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <p className="mt-4 text-xs text-muted">
          Demo RRHH — agente: <code>admin</code> / <code>admin123</code>.
          Consulta (solo lectura): <code>benjamin.araya@lesgo.cl</code> /{' '}
          <code>consulta123</code>.
        </p>
      </div>
    </div>
  )
}
