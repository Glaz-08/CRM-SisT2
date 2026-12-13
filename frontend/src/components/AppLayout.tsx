import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from './Header'
import { useCrmApi } from '../hooks/useCrmApi'
import { layout } from '../styles/ui'

/**
 * Shell de todas las rutas. Los conteos se piden una sola vez aquí y se
 * comparten con el dashboard vía outlet context. También reinicia el scroll al
 * cambiar de ruta.
 */
export function AppLayout() {
  const { counts } = useCrmApi()
  const location = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <div className={layout.page}>
      <Header />
      <main className={layout.main}>
        <div className={layout.content}>
          <Outlet context={{ counts }} />
        </div>
      </main>
    </div>
  )
}
