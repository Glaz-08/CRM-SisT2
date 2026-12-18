import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { cx } from '../styles/cx'
import { header, layout } from '../styles/ui'

/** Shell exclusivo del cliente: solo sus pedidos y su perfil. */
export function ClientLayout() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  const enlaces = [
    { to: '/cliente/pedidos', name: 'Mis pedidos' },
    { to: '/cliente/perfil', name: 'Mi perfil' },
  ]

  return (
    <div className={layout.page}>
      <header className={header.bar}>
        <div className={header.inner}>
          <span className={header.logo}>
            LesGo<span className={header.logoTag}>CRM</span>
          </span>
          <nav aria-label="Portal del cliente" className="flex flex-wrap gap-x-4 font-display text-[13px] font-bold text-white/85">
            {enlaces.map((enlace) => (
              <NavLink
                key={enlace.to}
                to={enlace.to}
                className={({ isActive }) =>
                  cx(header.navLink, isActive && 'bg-brick-dark text-white')
                }
              >
                {enlace.name}
              </NavLink>
            ))}
          </nav>
          <div className={header.actions}>
            <span className="hidden max-w-40 truncate text-sm text-white sm:inline">
              {auth.user?.username}
            </span>
            <button
              type="button"
              onClick={() => {
                auth.logout()
                navigate('/login', { replace: true })
              }}
              className="rounded-lg border border-white/40 px-3 py-1.5 text-xs font-semibold text-white outline-none transition-colors hover:bg-white hover:text-brick-dark focus-visible:ring-2 focus-visible:ring-stud"
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <main className={layout.main}>
        <div className={layout.content}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
