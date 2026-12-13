import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from './Header'
import { layout } from '../styles/ui'

/**
 * Shell de todas las rutas. Reinicia el scroll al cambiar de ruta.
 */
export function AppLayout() {
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <div className={layout.page}>
      <Header />
      <main className={layout.main}>
        <div className={layout.content}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
