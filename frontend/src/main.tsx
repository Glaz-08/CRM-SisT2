import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { aplicarTokenDelPortal } from './auth/session'
import './index.css'

// SSO: leer y quitar #token antes de montar la app y de hacer cualquier petición.
aplicarTokenDelPortal()

// Si el portal abre el CRM sobre una pestaña ya cargada, solo cambia el fragmento.
window.addEventListener('hashchange', () => {
  if (new URLSearchParams(window.location.hash.slice(1)).has('token')) {
    window.location.reload()
  }
})

createRoot(document.getElementById('crm-root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
