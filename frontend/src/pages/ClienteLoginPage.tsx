import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { Field } from '../components/ui/Field'
import { button, feedback, form, layout, panel } from '../styles/ui'

/** Acceso exclusivo de clientes: usa `/auth/clientes/login`, nunca el de RRHH. */
export function ClienteLoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (auth.isAuthenticated) {
    return <Navigate to="/cliente/pedidos" replace />
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await auth.loginCliente(usuario.trim(), password)
      navigate('/cliente/pedidos', { replace: true })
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
        <h1 className="mt-6 font-display text-2xl font-extrabold tracking-tight text-ink">Portal del cliente</h1>
        <p className="mt-1 text-sm text-muted">Ingresa con el correo, RUT o ID de tu cliente.</p>

        <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
          <Field label="Correo, RUT o ID de cliente" htmlFor="cliente-login-usuario">
            <input
              id="cliente-login-usuario"
              value={usuario}
              onChange={(event) => setUsuario(event.target.value)}
              className={form.input}
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Contraseña" htmlFor="cliente-login-password">
            <input
              id="cliente-login-password"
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
      </div>
    </div>
  )
}
