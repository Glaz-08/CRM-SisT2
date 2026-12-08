export type CrmPermission = 'agente' | 'consulta' | 'cliente'

export type AuthUser = {
  id: number
  username: string
  role: string
  employeeId?: number
  idCliente?: number
  tipo?: 'empleado' | 'cliente'
  source: string
  permission: CrmPermission
}

export type AuthSession = {
  accessToken: string
  user: AuthUser
}

const STORAGE_KEY = 'crm.auth.session'

export function readSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthSession
    if (!parsed?.accessToken) return null
    if (!parsed.user?.employeeId && !parsed.user?.idCliente) return null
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
