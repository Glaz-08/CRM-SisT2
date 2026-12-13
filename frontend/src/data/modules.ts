import type { BrickColor } from '../styles/ui'

export const CRM_PREFIX = 'crm'
/** Id único dentro del ERP, p. ej. crmId('clientes') → "crm-clientes". */
export const crmId = (name: string): string => `${CRM_PREFIX}-${name}`
/** Ancla para usar en href, p. ej. crmHref('clientes') → "#crm-clientes". */
export const crmHref = (name: string): string => `#${crmId(name)}`

/**
 * Catálogo único de módulos: alimenta el header, el sidebar, el dashboard y el
 * conteo de registros. Mantener `path` sincronizado con `src/router.tsx`.
 */
export type CrmModule = {
  id: string
  name: string
  description: string
  method: 'GET' | 'POST'
  endpoint: string
  path: string
  color: BrickColor
  /** true si el endpoint devuelve una lista que se puede contar. */
  countable: boolean
  /** 'principal' = operación diaria; 'herramientas' = consolas técnicas (integración, mocks). */
  group: 'principal' | 'herramientas'
}

/** Orden de navegación y de las tarjetas del dashboard. */
export const crmModules: CrmModule[] = [
  {
    id: 'clientes',
    name: 'Clientes',
    description: 'Ficha de cada cliente del ecommerce, validada por RUT o ID.',
    method: 'GET',
    endpoint: '/clientes',
    path: '/clientes',
    color: 'red',
    group: 'principal',
    countable: false,
  },
  {
    id: 'empleados',
    name: 'Perfiles ejecutivos',
    description: 'Asigna internos (Familia B) o externos (Familia A); solo CRM_ADMIN.',
    method: 'GET',
    endpoint: '/empleados/perfiles',
    path: '/empleados',
    color: 'yellow',
    group: 'herramientas',
    countable: false,
  },
  {
    id: 'interacciones',
    name: 'Interacciones',
    description: 'Cada contacto con un cliente: compras, consultas y reclamos.',
    method: 'GET',
    endpoint: '/interacciones',
    path: '/interacciones',
    color: 'blue',
    group: 'principal',
    countable: true,
  },
  {
    id: 'seguimientos',
    name: 'Seguimientos',
    description: 'Tareas pendientes con un cliente y su estado de avance.',
    method: 'GET',
    endpoint: '/seguimientos',
    path: '/seguimientos',
    color: 'yellow',
    group: 'principal',
    countable: true,
  },
  {
    id: 'casos',
    name: 'Casos',
    description: 'Cada disparador inicia un caso; filtros por proceso, estado y fecha.',
    method: 'GET',
    endpoint: '/clientes/:id/casos',
    path: '/casos',
    color: 'orange',
    group: 'principal',
    countable: false,
  },
  {
    id: 'segmentos',
    name: 'Segmentos',
    description: 'Cliente promedio, segmentos e índice de potencial por cliente.',
    method: 'GET',
    endpoint: '/segmentacion/clientes',
    path: '/segmentos',
    color: 'green',
    group: 'principal',
    countable: true,
  },
  {
    id: 'historial',
    name: 'Historial',
    description: 'Vista 360° con todo lo que ha pasado con cada cliente.',
    method: 'GET',
    endpoint: '/historial',
    path: '/historial',
    color: 'green',
    group: 'principal',
    countable: true,
  },
  {
    id: 'reportes',
    name: 'Reportes',
    description: 'Métricas de seguimientos, tiempos de respuesta y canales.',
    method: 'GET',
    endpoint: '/reportes/resumen',
    path: '/reportes',
    color: 'blue',
    group: 'principal',
    countable: false,
  },
  {
    id: 'catalogos',
    name: 'Catálogos',
    description: 'Canales, tipos de interacción, resultados, acciones y estados.',
    method: 'GET',
    endpoint: '/catalogos',
    path: '/catalogos',
    color: 'yellow',
    group: 'herramientas',
    countable: false,
  },
  {
    id: 'integracion',
    name: 'Integración',
    description: 'Envía eventos de prueba desde otros módulos del ERP.',
    method: 'POST',
    endpoint: '/events',
    path: '/integracion',
    color: 'orange',
    group: 'herramientas',
    countable: false,
  },
  {
    id: 'mock-erp',
    name: 'Entorno de pruebas',
    description: 'Entorno de pruebas con clientes, empleados y eventos simulados.',
    method: 'GET',
    endpoint: '/mock/events',
    path: '/mock-erp',
    color: 'red',
    group: 'herramientas',
    countable: false,
  },
]

export const mainModules = crmModules.filter((module) => module.group === 'principal')
export const toolModules = crmModules.filter((module) => module.group === 'herramientas')
/** Navegación superior: todo menos el entorno de pruebas. */
export const navModules = crmModules.filter((module) => module.id !== 'mock-erp')
