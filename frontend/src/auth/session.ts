export type CrmPermission = 'agente' | 'consulta' | 'cliente'

export type AuthUser = {
  id: number
  username: string
  role: string
  roles?: string[]
  employeeId?: number
  /** Perfil del ejecutivo: define la familia de procesos que gestiona. */
  perfil?: 'interno' | 'externo'
  idCliente?: number
  tipo?: 'empleado' | 'cliente'
  source: string
  permission: CrmPermission
}

export type AuthSession = {
  accessToken: string
  /** Se completa al validar con /api/auth/me; viene de RRHH, no del token. */
  user?: AuthUser
}

const STORAGE_KEY = 'crm.auth.session'

export const RRHH_PORTAL_URL =
  import.meta.env.VITE_RRHH_PORTAL_URL?.trim() || 'http://localhost:8081'

export function readSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    if (!parsed?.accessToken) return null
    return parsed
  } catch {
    return null
  }
}

export function writeSession(session: AuthSession): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY)
}

export function getAccessToken(): string | null {
  return readSession()?.accessToken ?? null
}

/* SSO: el portal de RRHH entrega el JWT en el fragmento (#token=<JWT>). */

const FORMATO_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const LARGO_MAXIMO_TOKEN = 8192

/**
 * Lee #token una sola vez al cargar, lo guarda como sesión y lo quita de la URL
 * con replaceState antes de que se haga cualquier petición. El backend lo valida
 * después con GET /api/auth/me.
 */
export function aplicarTokenDelPortal(): void {
  try {
    const hash = window.location.hash
    if (hash.length < 2) return
    const params = new URLSearchParams(hash.slice(1))
    if (!params.has('token')) return

    const token = (params.get('token') ?? '').trim()
    params.delete('token')
    const resto = params.toString()
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}${resto ? `#${resto}` : ''}`,
    )

    if (token.length <= LARGO_MAXIMO_TOKEN && FORMATO_JWT.test(token)) {
      writeSession({ accessToken: token })
    } else {
      // No es un token: descartar la sesión anterior (puede ser de otra persona).
      clearSession()
    }
  } catch {
    // Sin acceso a location/history: se entra sin token del portal.
  }
}
