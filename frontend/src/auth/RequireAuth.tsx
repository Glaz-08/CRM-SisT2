import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { RRHH_PORTAL_URL } from './session'

/** Bloquea el shell del CRM mientras valida la sesión y si no hay sesión. */
export function RequireAuth() {
  const auth = useAuth()
  const location = useLocation()

  if (auth.validando) {
    return <div className="flex min-h-screen items-center justify-center bg-canvas text-muted">Validando sesión…</div>
  }

  if (auth.sinAcceso) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Sin acceso al CRM</h1>
          <p className="mt-2 text-sm text-muted">
            Tu sesión de RRHH es válida, pero tu usuario no tiene una cuenta con rol en el CRM.
            No necesitas volver a iniciar sesión: vuelve al portal y revisa los módulos habilitados.
          </p>
          <a href={RRHH_PORTAL_URL} className="mt-4 inline-block text-brick underline">
            Volver al portal de RRHH
          </a>
        </div>
      </div>
    )
  }

  if (!auth.isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
