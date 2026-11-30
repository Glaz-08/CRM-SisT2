import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { crmModules } from '../data/modules'
import { button, header } from '../styles/ui'
import { cx } from '../styles/cx'
import { ApiCheckDialog } from './ApiCheckDialog'

const STUD_COUNT = 40

/** Navegación superior con `NavLink` para que la ruta activa se marque sola. */
export function Header() {
  const auth = useAuth()
  const navigate = useNavigate()

  return (
    <header className={header.bar}>
      <div className={header.inner}>
        <Link to="/" className={header.logo}>
          LesGo<span className={header.logoTag}>CRM</span>
        </Link>

        <nav aria-label="Módulos del CRM" className={header.nav}>
          {crmModules.map((module) => (
            <NavLink
              key={module.id}
              to={module.path}
              className={({ isActive }) => cx(header.navLink, isActive && 'bg-white/15 text-stud')}
            >
              {module.name}
            </NavLink>
          ))}
        </nav>

        <div className={header.actions}>
          {auth.user ? (
            <div className="hidden items-center gap-3 text-sm text-white sm:flex">
              <span>
                {auth.user.username} · emp #{auth.user.employeeId} · {auth.user.permission}
              </span>
              <button
                type="button"
                className={cx(button.secondary, 'px-3 py-1.5 text-sm')}
                onClick={() => {
                  auth.logout()
                  navigate('/login', { replace: true })
                }}
              >
                Salir
              </button>
            </div>
          ) : null}
          <ApiCheckDialog />
        </div>
      </div>

      <div aria-hidden="true" className={header.studs}>
        {Array.from({ length: STUD_COUNT }, (_, i) => (
          <span key={i} className={header.stud} />
        ))}
      </div>
    </header>
  )
}
