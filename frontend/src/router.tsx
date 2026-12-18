import { createBrowserRouter, Link, Navigate } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { RequireCliente, RequireEmpleado } from './auth/RequireRole'
import { AppLayout } from './components/AppLayout'
import { ClientLayout } from './components/ClientLayout'
import { PageHeader } from './components/ui/PageHeader'
import { button, feedback } from './styles/ui'
import { CalificarPage } from './pages/CalificarPage'
import { CasosPage } from './pages/CasosPage'
import { ClienteLoginPage } from './pages/ClienteLoginPage'
import { CatalogosPage } from './pages/CatalogosPage'
import { ClientesPage } from './pages/ClientesPage'
import { DashboardPage } from './pages/DashboardPage'
import { EmpleadosPage } from './pages/EmpleadosPage'
import { FichaPage } from './pages/FichaPage'
import { HistorialPage } from './pages/HistorialPage'
import { IntegracionPage } from './pages/IntegracionPage'
import { InteraccionesPage } from './pages/InteraccionesPage'
import { LoginPage } from './pages/LoginPage'
import { MockErpPage } from './pages/MockErpPage'
import { PerfilClientePage } from './pages/PerfilClientePage'
import { ReportesPage } from './pages/ReportesPage'
import { SegmentosPage } from './pages/SegmentosPage'
import { SeguimientosPage } from './pages/SeguimientosPage'

function NotFoundPage() {
  return (
    <>
      <PageHeader title="Página no encontrada" description="La ruta solicitada no existe dentro del CRM." />
      <div className={feedback.info}>
        <p>Vuelve al panel principal para seguir navegando.</p>
        <Link to="/" className={`${button.primary} mt-3`}>
          Ir al inicio
        </Link>
      </div>
    </>
  )
}

/**
 * Dos flujos separados: el panel de empleados y el portal del cliente.
 * Cada uno tiene su propio layout y guard de rol; el cliente nunca ve el dashboard.
 */
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/cliente/login', element: <ClienteLoginPage /> },
  {
    path: '/',
    element: <RequireAuth />,
    children: [
      {
        element: <RequireEmpleado />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'clientes', element: <ClientesPage /> },
              { path: 'clientes/:id/ficha', element: <FichaPage /> },
              { path: 'casos', element: <CasosPage /> },
              { path: 'segmentos', element: <SegmentosPage /> },
              { path: 'catalogos', element: <CatalogosPage /> },
              { path: 'empleados', element: <EmpleadosPage /> },
              { path: 'interacciones', element: <InteraccionesPage /> },
              { path: 'seguimientos', element: <SeguimientosPage /> },
              { path: 'historial', element: <HistorialPage /> },
              { path: 'reportes', element: <ReportesPage /> },
              { path: 'integracion', element: <IntegracionPage /> },
              { path: 'mock-erp', element: <MockErpPage /> },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
  {
    path: '/cliente',
    element: <RequireAuth />,
    children: [
      {
        element: <RequireCliente />,
        children: [
          {
            element: <ClientLayout />,
            children: [
              { index: true, element: <Navigate to="/cliente/pedidos" replace /> },
              { path: 'pedidos', element: <CalificarPage /> },
              { path: 'perfil', element: <PerfilClientePage /> },
              { path: '*', element: <Navigate to="/cliente/pedidos" replace /> },
            ],
          },
        ],
      },
    ],
  },
])
