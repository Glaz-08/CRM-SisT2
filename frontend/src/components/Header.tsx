import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import type { CrmPermission } from '../auth/session'
import { navModules } from '../data/modules'
import { dotColor, header } from '../styles/ui'
import { cx } from '../styles/cx'
import { ApiCheckDialog } from './ApiCheckDialog'

const STUD_COUNT = 40

const permissionLabel: Record<CrmPermission, string> = {
  agente: 'Agente',
  consulta: 'Solo lectura',
  cliente: 'Cliente',
}

const enlaces = [
  { to: '/', name: 'Panel', end: true, color: null },
  ...navModules.map((module) => ({
    to: module.path,
    name: module.name,
    end: false,
    color: module.color,
  })),
]

function initials(name: string): string {
  const base = name.split('@')[0]
  const parts = base.split(/[.\s_-]+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : base.slice(0, 2)
  return letters.toUpperCase()
}

/**
 * Barra superior fija: marca, navegación completa (con los colores del antiguo
 * sidebar), estado del sistema y sesión. En móvil la navegación vive en un menú.
 */
export function Header() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuAbierto, setMenuAbierto] = useState(false)

  useEffect(() => {
    setMenuAbierto(false)
  }, [location.pathname])

  return (
    <header className={header.bar}>
      <div className={header.inner}>
        <Link to="/" className={header.logo}>
          LesGo<span className={header.logoTag}>CRM</span>
        </Link>

        <nav aria-label="Módulos del CRM" className={header.nav}>
          {enlaces.map((enlace) => (
            <NavLink
              key={enlace.to}
              to={enlace.to}
              end={enlace.end}
              className={({ isActive }) =>
                cx(
                  header.navLink,
                  'flex items-center gap-1.5',
                  isActive && 'bg-brick-dark text-white',
                )
              }
            >
              {enlace.color && (
                <span
                  aria-hidden="true"
                  className={cx('size-2 shrink-0 rounded-full', dotColor[enlace.color])}
                />
              )}
              {enlace.name}
            </NavLink>
          ))}
        </nav>

        <div className={header.actions}>
          <button
            type="button"
            onClick={() => setMenuAbierto((abierto) => !abierto)}
            aria-expanded={menuAbierto}
            aria-controls="menu-movil"
            className="rounded-lg border border-white/40 px-3 py-1.5 text-xs font-semibold text-white outline-none transition-colors hover:bg-white hover:text-brick-dark focus-visible:ring-2 focus-visible:ring-stud lg:hidden"
          >
            {menuAbierto ? 'Cerrar' : 'Menú'}
          </button>
          <div className="hidden sm:block">
            <ApiCheckDialog />
          </div>
          {auth.user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-full bg-stud font-display text-sm font-bold text-brick-dark"
                >
                  {initials(auth.user.username)}
                </span>
                <span className="sr-only sm:hidden">{auth.user.username}</span>
                <span className="hidden flex-col leading-tight text-white sm:flex">
                  <span className="max-w-40 truncate text-sm font-semibold">{auth.user.username}</span>
                  <span className="text-xs text-white/75">
                    {permissionLabel[auth.user.permission]}
                    {auth.user.tipo === 'empleado' && auth.user.perfil
                      ? `, ${auth.user.perfil === 'externo' ? 'externo A' : 'interno B'}`
                      : ''}
                    {auth.user.employeeId ? `, #${auth.user.employeeId}` : ''}
                  </span>
                </span>
              </div>
              <button
                type="button"
                className="rounded-lg border border-white/40 px-3 py-1.5 text-xs font-semibold text-white outline-none transition-colors hover:bg-white hover:text-brick-dark focus-visible:ring-2 focus-visible:ring-stud"
                onClick={() => {
                  auth.logout()
                  navigate('/login', { replace: true })
                }}
              >
                <span className="hidden sm:inline">Cerrar sesión</span>
                <span className="sm:hidden">Salir</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {menuAbierto && (
        <nav
          id="menu-movil"
          aria-label="Módulos del CRM"
          className="absolute inset-x-0 top-full z-50 grid max-h-[70vh] grid-cols-2 gap-1 overflow-y-auto border-t border-white/15 bg-brick px-4 pb-4 pt-2 shadow-lg lg:hidden"
        >
          {enlaces.map((enlace) => (
            <NavLink
              key={enlace.to}
              to={enlace.to}
              end={enlace.end}
              onClick={() => setMenuAbierto(false)}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-2 rounded-lg px-3 py-2 font-display text-sm font-bold text-white/90 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-stud',
                  isActive && 'bg-brick-dark text-white',
                )
              }
            >
              {enlace.color && (
                <span
                  aria-hidden="true"
                  className={cx('size-2 shrink-0 rounded-full', dotColor[enlace.color])}
                />
              )}
              {enlace.name}
            </NavLink>
          ))}
        </nav>
      )}

      <div aria-hidden="true" className={header.studs}>
        {Array.from({ length: STUD_COUNT }, (_, i) => (
          <span key={i} className={header.stud} />
        ))}
      </div>
    </header>
  )
}
