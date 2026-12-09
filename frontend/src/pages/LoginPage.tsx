import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Field } from '../components/ui/Field'
import { button, feedback, form, layout, panel } from '../styles/ui'

type Modo = 'empleado' | 'cliente'

export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [modo, setModo] = useState<Modo>('empleado')
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (auth.isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const cambiarModo = (siguiente: Modo) => {
    setModo(siguiente)
    setError(null)
    if (siguiente === 'empleado') {
      setUsername('admin')
      setPassword('admin123')
    } else {
      setUsername('cliente1@demo.cl')
      setPassword('demo1234')
    }
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (modo === 'empleado') {
        await auth.login(username.trim(), password)
      } else {
        await auth.loginCliente(username.trim(), password)
      }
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
          Empleados se validan contra RRHH; clientes contra las credenciales del CRM.
        </p>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            className={modo === 'empleado' ? button.primary : button.secondary}
            onClick={() => cambiarModo('empleado')}
          >
            Empleado
          </button>
          <button
            type="button"
            className={modo === 'cliente' ? button.primary : button.secondary}
            onClick={() => cambiarModo('cliente')}
          >
            Cliente
          </button>
        </div>

        <form onSubmit={onSubmit} className={`${form.grid} mt-4`}>
          <Field
            label={modo === 'empleado' ? 'Usuario RRHH' : 'Correo, RUT o ID de cliente'}
            htmlFor="login-username"
          >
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
          {modo === 'empleado'
            ? 'Demo RRHH — agente: admin / admin123.'
            : 'Demo cliente — correo cliente1@demo.cl (o RUT 11.111.111-1 / id 1), clave: demo1234.'}
        </p>
      </div>
    </div>
  )
}
