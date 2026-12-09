import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { apiClient } from '../api/client'
import {
  clearSession,
  readSession,
  writeSession,
  type AuthSession,
  type AuthUser,
} from './session'

type LoginResponse = {
  accessToken: string
  user: {
    id: number
    username: string
    role: string
    employeeId?: number
    idCliente?: number
    tipo?: 'empleado' | 'cliente'
    source: string
  }
  permission: AuthUser['permission']
}

type AuthContextValue = {
  session: AuthSession | null
  user: AuthUser | null
  isAuthenticated: boolean
  canWrite: boolean
  login: (username: string, password: string) => Promise<void>
  loginCliente: (identificador: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readSession())

  const persist = useCallback((response: LoginResponse) => {
    const next: AuthSession = {
      accessToken: response.accessToken,
      user: {
        id: response.user.id,
        username: response.user.username,
        role: response.user.role,
        employeeId: response.user.employeeId,
        idCliente: response.user.idCliente,
        tipo: response.user.tipo,
        source: response.user.source,
        permission: response.permission,
      },
    }
    writeSession(next)
    setSession(next)
  }, [])

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await apiClient.post<LoginResponse>('/auth/login', {
        username,
        password,
      })
      persist(response)
    },
    [persist],
  )

  const loginCliente = useCallback(
    async (identificador: string, password: string) => {
      const response = await apiClient.post<LoginResponse>('/auth/clientes/login', {
        usuario: identificador,
        password,
      })
      persist(response)
    },
    [persist],
  )

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session),
      canWrite: session?.user.permission === 'agente',
      login,
      loginCliente,
      logout,
    }),
    [session, login, loginCliente, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}
