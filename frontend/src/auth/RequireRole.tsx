import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

/** Mantiene a los clientes fuera del panel de empleados. */
export function RequireEmpleado() {
  const auth = useAuth()
  if (auth.user?.tipo === 'cliente') {
    return <Navigate to="/cliente/pedidos" replace />
  }
  return <Outlet />
}

/** Mantiene a los empleados fuera del portal del cliente. */
export function RequireCliente() {
  const auth = useAuth()
  if (auth.user?.tipo !== 'cliente') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}
