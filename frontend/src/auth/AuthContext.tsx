import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ApiError, apiClient } from '../api/client'
import { endpoints } from '../api/endpoints'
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
    roles?: string[]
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
  /** Mientras se valida la sesión entrante con /api/auth/me. */
  validando: boolean
  /** El usuario de RRHH no tiene cuenta/rol en el CRM (403), no pide credenciales. */
  sinAcceso: boolean
  canWrite: boolean
  login: (username: string, password: string) => Promise<void>
  loginCliente: (usuario: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readSession())
  const [validando, setValidando] = useState(() => Boolean(session))
  const [sinAcceso, setSinAcceso] = useState(false)
  const sesionInicial = useRef(session).current

  // Toda entrada al CRM revalida la sesión: /me devuelve la identidad de
  // empleado vigente y los permisos calculados por el backend desde RRHH.
  useEffect(() => {
    if (!sesionInicial) {
      setValidando(false)
      return
    }
    let activo = true
    apiClient
      .get<AuthUser>('/auth/me')
      .then((me) => {
        if (!activo || !me || (!me.employeeId && !me.idCliente)) return
        const next: AuthSession = { accessToken: sesionInicial.accessToken, user: me }
        writeSession(next)
        setSession(next)
      })
      .catch((error) => {
        if (!activo || !(error instanceof ApiError)) return
        if (error.status === 403) {
          // Viene de RRHH con sesión vigente, pero no tiene cuenta en el CRM.
          clearSession()
          setSession(null)
          setSinAcceso(true)
        } else if (error.status === 401) {
          clearSession()
          setSession(null)
        }
      })
      .finally(() => {
        if (activo) setValidando(false)
      })

    return () => {
      activo = false
    }
  }, [])

  // Un 401 en cualquier petición cierra la sesión y muestra el enlace al portal.
  useEffect(() => {
    const sinSesion = () => {
      clearSession()
      setSession(null)
      setValidando(false)
      setSinAcceso(false)
    }
    window.addEventListener('crm:unauthorized', sinSesion)
    return () => window.removeEventListener('crm:unauthorized', sinSesion)
  }, [])

  const persist = useCallback((response: LoginResponse) => {
    const next: AuthSession = {
      accessToken: response.accessToken,
      user: {
        id: response.user.id,
        username: response.user.username,
        role: response.user.role,
        roles: response.user.roles,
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

      // /me devuelve el perfil interno/externo y los roles vigentes de RRHH;
      // el login de RRHH no los incluye, así que se refresca de inmediato.
      try {
        const me = await apiClient.get<AuthUser>('/auth/me')
        if (me && (me.employeeId || me.idCliente)) {
          const next: AuthSession = { accessToken: response.accessToken, user: me }
          writeSession(next)
          setSession(next)
        }
      } catch {
        // Si /me falla, la sesión recién creada queda como respaldo.
      }
    },
    [persist],
  )

  /** El login de cliente no pasa por RRHH: su respuesta trae el permiso en `user`. */
  const loginCliente = useCallback(
    async (usuario: string, password: string) => {
      const response = await endpoints.auth.clienteLogin(usuario, password)
      const next: AuthSession = {
        accessToken: response.accessToken,
        user: response.user,
      }
      writeSession(next)
      setSession(next)
    },
    [],
  )

  const logout = useCallback(() => {
    clearSession()
    setSession(null)
    setValidando(false)
    setSinAcceso(false)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session),
      validando,
      sinAcceso,
      canWrite: session?.user?.permission === 'agente',
      login,
      loginCliente,
      logout,
    }),
    [session, validando, sinAcceso, login, loginCliente, logout],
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
