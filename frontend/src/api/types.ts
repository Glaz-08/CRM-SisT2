/**
 * Contratos del CRM escritos a mano a partir de las entidades TypeORM y los DTO
 * del backend (`backend/src/modules`). No se generan desde `docs/api.json`
 * porque ese OpenAPI no expone los schemas.
 *
 * Convenciones:
 * - Las fechas de negocio (`fecha`, `fechaProgramada`) son `YYYY-MM-DD` en la
 *   zona America/Santiago; los timestamps de eventos son ISO-8601 con zona.
 * - Los IDs numéricos son las claves primarias del backend.
 */

/** Respuesta de `POST /auth/clientes/login`: el permiso viene dentro de `user`. */
export interface ClienteLoginResponse {
  accessToken: string
  user: {
    id: number
    username: string
    role: string
    idCliente: number
    tipo: 'cliente'
    source: string
    permission: 'cliente'
  }
}

/** Estados válidos de `SEGUIMIENTO_CRM`; el backend rechaza cualquier otro valor. */
export const ESTADOS_SEGUIMIENTO = [
  'pendiente',
  'en_proceso',
  'completado',
  'cancelado',
] as const

export type EstadoSeguimiento = (typeof ESTADOS_SEGUIMIENTO)[number]

/**
 * Eventos que el CRM acepta por `POST /api/events`.
 * `seguimiento.creado` es outbound: el CRM lo emite hacia otros módulos, pero
 * la API lo rechaza como entrada.
 */
export const INBOUND_EVENT_TYPES = [
  'cliente.actualizado',
  'pedido.creado',
  'reclamo.creado',
] as const

export type InboundEventType = (typeof INBOUND_EVENT_TYPES)[number]

/** Tipos de sobre que el CRM puede emitir o recibir. */
export type KnownEventType =
  | InboundEventType
  | 'seguimiento.creado'

/** Contacto con un cliente (`INTERACCION_CRM`); incluye sus seguimientos al consultar por ID. */
export interface Interaccion {
  idInteraccion: number
  idCliente: number
  idEmpleado: number
  fecha: string
  idCanal: number
  idTipo: number
  idResultado: number | null
  origenTipo: 'pedido' | 'reclamo' | 'guia' | null
  origenId: string | null
  idEstado: number
  idEmpleadoAsignado: number | null
  fechaAsignacion: string | null
  detalle: string
  seguimientos?: Seguimiento[]
}

/** Estados del ciclo de vida de la interacción (`crm.estado_interaccion`). */
export const ESTADOS_INTERACCION = [
  'registrada',
  'asignada',
  'en_gestion',
  'cerrada',
] as const

export type EstadoInteraccion = (typeof ESTADOS_INTERACCION)[number]

/** Tarea derivada de una interacción (`SEGUIMIENTO_CRM`); `interaccion` viene poblada en el detalle. */
export interface Seguimiento {
  idSeguimientoCrm: number
  idInteraccion: number
  interaccion?: Interaccion
  fechaProgramada: string
  accionRequerida: string
  idEstado: number
  idAccion: number | null
  detalleAccion: string | null
  prioridad: 'baja' | 'media' | 'alta'
  fechaVencimiento: string | null
  idEmpleadoAsignado: number | null
  intentos: number
  idInteraccionOrigen: number | null
}

/** Catálogos tipificados de `GET /api/catalogos`. */
export interface TipoCliente {
  idTipoCliente: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface CategoriaInteraccion {
  idCategoria: number
  codigo: string
  nombre: string
  familia: 'A' | 'B'
  activo: boolean
}

export interface TipoInteraccion {
  idTipo: number
  idCategoria: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface Canal {
  idCanal: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface Resultado {
  idResultado: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface Accion {
  idAccion: number
  codigo: string
  nombre: string
  plazoDias: number
  prioridad: 'baja' | 'media' | 'alta'
  activo: boolean
}

export interface EstadoSeguimientoCatalogo {
  idEstado: number
  codigo: string
  nombre: string
  esTerminal: boolean
  activo: boolean
}

export interface EstadoInteraccionCatalogo {
  idEstado: number
  codigo: string
  nombre: string
  esTerminal: boolean
  activo: boolean
}

export interface EstadoClienteCatalogo {
  idEstado: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface ReglaSeguimiento {
  idRegla: number
  idTipo: number
  idResultado: number | null
  idAccion: number
  idEstado: number
  plazoDias: number
  prioridad: 'baja' | 'media' | 'alta'
  perfilEmpleado: 'interno' | 'externo' | null
  orden: number
  activo: boolean
}

export interface CreateEjecutivoDto {
  nombre: string
  apellido: string
  rut: string
  email: string
  password: string
  role: 'CRM_EJECUTIVO' | 'CRM_ANALISTA'
  tipo?: 'interno' | 'externo'
}

export interface EjecutivoCreado {
  idEmpleado: number
  email: string
  role: 'CRM_EJECUTIVO' | 'CRM_ANALISTA'
  tipo: 'interno' | 'externo' | null
}

export interface CreateCanalDto {
  codigo: string
  nombre: string
}

export interface UpdateCanalDto {
  codigo?: string
  nombre?: string
  activo?: boolean
}

export interface CreateTipoDto {
  idCategoria: number
  codigo: string
  nombre: string
}

export interface UpdateTipoDto {
  codigo?: string
  nombre?: string
  activo?: boolean
}

export interface CreateResultadoDto {
  codigo: string
  nombre: string
}

export interface UpdateResultadoDto {
  codigo?: string
  nombre?: string
  activo?: boolean
}

export interface CreateAccionDto {
  codigo: string
  nombre: string
  plazoDias: number
  prioridad: 'baja' | 'media' | 'alta'
}

export interface UpdateAccionDto {
  codigo?: string
  nombre?: string
  plazoDias?: number
  prioridad?: 'baja' | 'media' | 'alta'
  activo?: boolean
}

export interface CreateEstadoDto {
  codigo: string
  nombre: string
  esTerminal?: boolean
}

export interface UpdateEstadoDto {
  codigo?: string
  nombre?: string
  esTerminal?: boolean
  activo?: boolean
}

export interface CatalogosListado {
  tiposCliente: TipoCliente[]
  categorias: CategoriaInteraccion[]
  tipos: TipoInteraccion[]
  canales: Canal[]
  resultados: Resultado[]
  acciones: Accion[]
  estadosSeguimiento: EstadoSeguimientoCatalogo[]
  estadosInteraccion: EstadoInteraccionCatalogo[]
  estadosCliente: EstadoClienteCatalogo[]
  reglas: ReglaSeguimiento[]
}

/** Evento de la vista 360° (`HISTORIAL_CLIENTE`), escrito por los listeners del bus interno. */
export interface Historial {
  idHistorial: number
  idCliente: number
  fecha: string
  tipoEvento: string
  descripcion: string
  origen: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística' | null
  origenId: string | null
}

export interface HistorialPagina {
  items: Historial[]
  total: number
}

export interface ListHistorialFilters {
  origen?: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística'
  tipoEvento?: string
  idPedido?: number
  desde?: string
  hasta?: string
}

/** Snapshot del maestro externo de clientes; `email` puede venir nulo. */
export interface ClienteMaestro {
  idCliente: number
  rut: string
  nombre: string
  email: string | null
  idTipoCliente?: number | null
  fechaRegistro?: string | null
}

/** Snapshot del maestro de empleados (mock hasta que exista el módulo RRHH). */
export interface EmpleadoMaestro {
  idEmpleado: number
  nombre: string
  cargo: string | null
}

export type TipoEmpleado = 'interno' | 'externo'

/** Perfil asignado por un CRM_ADMIN: define la familia que puede gestionar. */
export interface EmpleadoPerfil {
  idEmpleado: number
  tipo: TipoEmpleado
  fechaActualizacion: string
}

/** Body de `POST /api/clientes`; crea el cliente y su clave de E-Commerce. */
export interface CreateClienteDto {
  idTipoCliente: number
  rut: string
  nombre: string
  email: string
  password: string
}

/** Body de `POST /api/interacciones`; los IDs deben existir si la validación está activa. */
export interface CreateInteraccionDto {
  idCliente: number
  /** Opcional: con AUTH_ENABLED el backend usa employeeId del JWT. */
  idEmpleado?: number
  /** Responsable asignado; si se omite, el backend lo asigna automáticamente. */
  idEmpleadoAsignado?: number
  fecha: string
  idCanal: number
  idTipo: number
  idResultado?: number
  origenTipo?: 'pedido' | 'reclamo' | 'guia'
  origenId?: string
  detalle: string
}

export interface UpdateInteraccionEstadoDto {
  idEstado: number
}

export interface AsignarInteraccionDto {
  idEmpleadoAsignado: number
}

/** Cambio de estado de una interacción (sprint final). */
export interface InteraccionHistorial {
  idHist: number
  idEstadoAnterior: number | null
  estadoAnterior: string | null
  idEstadoNuevo: number
  estadoNuevo: string
  fecha: string
  responsable: string
}

/** Body de `POST /api/seguimientos`; la interacción referenciada debe existir. */
export interface CreateSeguimientoDto {
  idInteraccion: number
  fechaProgramada: string
  accionRequerida: string
  idAccion?: number
  detalleAccion?: string
  prioridad?: 'baja' | 'media' | 'alta'
  fechaVencimiento?: string
  idEmpleadoAsignado?: number
  idInteraccionOrigen?: number
}

export interface UpdateSeguimientoEstadoDto {
  idEstado: number
}

export interface ListInteraccionesFilters {
  idCliente?: number
  idEmpleado?: number
  idCanal?: number
  desde?: string
  hasta?: string
}

export interface ListSeguimientosFilters {
  idInteraccion?: number
  idCliente?: number
  idEstado?: number
  desde?: string
  hasta?: string
}

/** Cambio de estado de un seguimiento (tarea 2C.2). */
export interface SeguimientoHistorial {
  idHist: number
  idEstadoAnterior: number | null
  estadoAnterior: string | null
  idEstadoNuevo: number
  estadoNuevo: string
  fecha: string
  responsable: string
}

/** Caso del cliente: una interacción con su último seguimiento (tarea 2C.5). */
export interface CasoCliente {
  idInteraccion: number
  idCliente: number
  fecha: string
  idTipo: number
  tipo: string
  tipoNombre: string
  familia: 'A' | 'B'
  idCanal: number
  canal: string
  idResultado: number | null
  resultado: string | null
  detalle: string
  origenTipo: string | null
  origenId: string | null
  idSeguimiento: number | null
  estado: string | null
}

/** Ficha 360° de `GET /clientes/:id/ficha` (2C.3). */
export interface EcomPedido {
  idPedido: number
  idCliente: number
  fechaPedido: string
  montoTotal: number
  estado: string
  estadoNormalizado: string
  direccionEntrega: string | null
  comunaEntrega: string | null
  metodoPago: string | null
}

export interface EcomCarrito {
  idCarrito: number
  idCliente: number
  fechaCreacion: string
  lineas: number
  unidades: number
}

export interface PostventaReclamo {
  idReclamo: number
  idVenta: number
  idCliente: number
  motivo: string
  estado: string
  estadoNormalizado: string
}

export interface PostventaReembolso {
  idReembolso: number
  idReclamo: number
  montoReembolsado: number
  estado: string
  fechaSolicitud: string
}

export interface PostventaDevolucion {
  idDevolucion: number
  idReclamo: number
  idProducto: number
  cantidad: number
  fechaDevolucion: string
  motivo: string
  estadoReclamo: string
}

export interface PostventaCambio {
  idCambio: number
  idReclamo: number
  idProductoNuevo: number
  justificacion: string
  estadoReclamo: string
}

export interface CobroEcommerce {
  idCobro: number
  idSolicitud: number
  idVenta: number
  idPedido: number
  idCliente: number
  metodoPago: string
  referenciaTransaccion: string
  fechaConfirmacion: string
}

export interface PedidoAgrupado {
  idPedido: string
  pedido: EcomPedido | null
  guias: LogisticaGuiaTracking[]
}

export interface FichaInteraccion {
  idInteraccion: number
  fecha: string
  estado: string
  tipo: string
  detalle: string
  idEmpleadoAsignado: number | null
}

export interface FichaSeguimiento {
  idSeguimientoCrm: number
  idInteraccion: number
  fechaProgramada: string
  accionRequerida: string
  estado: string
  idEmpleadoAsignado: number | null
}

export type Evento360Tipo =
  | 'compra'
  | 'envio'
  | 'reclamo'
  | 'cambio'
  | 'devolucion'
  | 'reembolso'
  | 'cobro'
  | 'interaccion'
  | 'seguimiento'

export interface Evento360 {
  fecha: string | null
  tipo: Evento360Tipo
  origen: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística' | 'Finanzas'
  estado: string
  detalle: string
  idOrigen: string
}

export interface FichaCliente {
  cliente: ClienteMaestro
  pedidos: PedidoAgrupado[]
  guiasSinPedido: LogisticaGuiaTracking[]
  carritos: EcomCarrito[]
  reclamos: PostventaReclamo[]
  reembolsos: PostventaReembolso[]
  devoluciones: PostventaDevolucion[]
  cambios: PostventaCambio[]
  cobros: CobroEcommerce[]
  interacciones: FichaInteraccion[]
  seguimientos: FichaSeguimiento[]
  historial: Evento360[]
  resumen: {
    totalPedidos: number
    totalGastado: number
    reclamosAbiertos: number
    totalReembolsado: number
    cobrosRegistrados: number
    carritosAbiertos: number
    totalDevuelto: number
    totalCambios: number
  }
}

export interface ListCasosFilters {
  idTipo?: number
  estado?: string
  desde?: string
  hasta?: string
}

/** Encuesta de recepción pendiente del cliente autenticado (tarea 2C.6). */
export interface EncuestaPendiente {
  idEncuesta: number
  idPedido: string
  fechaCreacion: string
  idInteraccion: number
  detalle: string
}

export interface RespuestaEncuesta {
  idEncuesta: number
  estado: 'respondida'
  idInteraccion: number
  derivadoPostventa: boolean
}

/** Calificación de un pedido (0 a 5 en pasos de 0,5) y comentario opcional. */
export interface CrearResenaDto {
  idEncuesta: number
  calificacion: number
  comentario?: string
}

export interface ResenaGuardada {
  idPedido: number
  idCliente: number
  calificacion: number
  comentario: string | null
}

/** Grafo de un caso (tarea 3A.1). */
export type GrafoNodoTipo = 'interaccion' | 'seguimiento' | 'cambio_estado'

export interface GrafoNodo {
  id: string
  tipo: GrafoNodoTipo
  etiqueta: string
  detalle: string | null
  fecha: string | null
  responsable: string | null
}

export interface GrafoArista {
  id: string
  origen: string
  destino: string
}

export interface GrafoCaso {
  idInteraccion: number
  nodos: GrafoNodo[]
  aristas: GrafoArista[]
}

/** Segmento calculado por cliente (tareas 2D/3B.2). */
export interface SegmentoCliente {
  idCliente: number
  nombre: string
  pedidos: number
  unidades: number
  unidadesPorPedido: number
  ticketPromedio: number
  gastoTotal: number
  reclamos: number
  tasaReclamos: number
  entregasFallidas: number
  diasRecompra: number | null
  /** Reseñas del cliente en `crm.user_review` (derivadas, no persistidas). */
  resenas: number
  calificacionPromedio: number | null
  satisfaccion: string
  volumen: string
  frecuencia: string
  poderAdquisitivo: string
  vigencia: string
  indicePotencial: number
  tramo: 'alto' | 'medio' | 'bajo'
  esPotencial: boolean
  categoriaComercial: 'premium' | 'gold' | 'basico'
  fechaCalculo: string
}

export interface ClientePromedio {
  pedidos: number
  unidadesPorPedido: number
  ticketPromedio: number
  gastoTotal: number
  tipoCliente: string | null
  productosMasComprados: {
    idProducto: number
    nombreProducto: string | null
    sku: string | null
    unidades: number
  }[]
}

export type ModoUmbral = 'FIJO' | 'PERCENTIL'

/** Modelo editable del índice de potencial (`crm.parametro`). */
export interface ParametrosPotencial {
  pesoPoderAdquisitivo: number
  pesoSatisfaccion: number
  pesoFrecuencia: number
  pesoVolumen: number
  /** Peso de las reseñas dentro de la satisfacción (0 a 1, independiente). */
  pesoCalificacionSatisfaccion: number
  vigenciaActivo: number
  vigenciaNuevo: number
  vigenciaInactivo: number
  vigenciaSinCompras: number
  diasClienteNuevo: number
  diasUmbralInactividad: number
  minOrdenesRecurrente: number
  umbralTicketBajo: number
  umbralTicketAlto: number
  modoUmbralTicket: ModoUmbral
  umbralVolumenBajo: number
  umbralVolumenAlto: number
  modoUmbralVolumen: ModoUmbral
  umbralFrecuenciaBaja: number
  umbralFrecuenciaAlta: number
  modoUmbralFrecuencia: ModoUmbral
  maxReclamosMuySatisfecho: number
  maxHorasResolucionSatisfecho: number
  maxTasaAtrasoSatisfecho: number
  umbralPotencialMedio: number
  umbralPotencialAlto: number
  bloqueoInsatisfecho: boolean
}

export interface RespuestaParametros {
  parametros: ParametrosPotencial
  ultimaActualizacion: { fecha: string; responsable: string } | null
}

export interface PreviewPotencialCliente {
  idCliente: number
  nombre: string
  indiceActual: number
  indiceNuevo: number
  tramoActual: 'alto' | 'medio' | 'bajo'
  tramoNuevo: 'alto' | 'medio' | 'bajo'
  esPotencialActual: boolean
  esPotencialNuevo: boolean
  vigencia: string
}

export interface PreviewParametros {
  cambios: number
  suben: number
  bajan: number
  iguales: number
  nuevosPotenciales: number
  pierdenPotencial: number
  clientes: PreviewPotencialCliente[]
}

export interface ResultadoParametros extends RespuestaParametros {
  clientes: number
  fecha: string
  cambios: number
}

/** KPIs nuevos de la fase 3 (tarea 3C.1). */
export interface IndicadorPorcentaje {
  numerador: number
  denominador: number
  porcentaje: number | null
}

export interface KpisCrm {
  generadoEn: string
  seguimientosDentroDePlazo: IndicadorPorcentaje
  tiempoRealRespuestaDias: number | null
  tasaRespuestaEncuestas: IndicadorPorcentaje
  csat: IndicadorPorcentaje
  reclamosCada100Pedidos: number | null
  clientesPorSegmento: { tramo: string; total: number }[]
  clientesPotenciales: number
  clientesReactivados: number
  ltvPromedio: number | null
  ticketPromedioGlobal: number | null
  tasaRecompra: IndicadorPorcentaje
  tasaChurn: IndicadorPorcentaje
  clientesRecuperados: number
  ventasPorCategoria: { categoria: string; total: number }[]
  clientesPorCategoria: { categoria: string; total: number }[]
  ventasPorTipoCliente: { tipo: string; total: number }[]
  cotizacionesPorEstado: { estado: string; total: number }[]
  clientesPorEstadoCicloVida: { estado: string; total: number }[]
  tasaDevolucion: number | null
  tasaCambio: number | null
  /** Promedio de las reseñas (0–5); null si no hay reseñas. */
  calificacionPromedio: number | null
  totalResenas: number
  /** Reseñas con calificación >= 4 sobre el total de reseñas. */
  resenasPositivas: IndicadorPorcentaje
}

/** Estado persistido del ciclo de vida del cliente (sprint final). */
export interface ClienteEstado {
  estado: 'nuevo' | 'activo' | 'inactivo' | 'recuperado' | null
  fechaCambio: string | null
  fechaUltimaCompra: string | null
  historial: {
    estadoAnterior: string | null
    estadoNuevo: string
    fecha: string
    responsable: string
    motivo: string | null
  }[]
}

export interface HealthResponse {
  status: string
  service: string
  module: string
}

export interface HealthDbResponse {
  status: string
  db: string
}

export interface EstadoRow {
  estado: string
  total: number
}

export interface CasoAbiertoRow {
  idEmpleado: number
  abiertos: number
}

export interface CanalRow {
  canal: string
  total: number
}

/**
 * Métricas de `GET /api/reportes/resumen`.
 * `tiempoRespuestaPromedioDias` es planificado (`fechaProgramada - fecha`), no
 * tiempo real de respuesta, porque el esquema no guarda fecha de completado.
 */
export interface ResumenReporte {
  generadoEn: string
  seguimientosPorEstado: EstadoRow[]
  tiempoRespuestaPromedioDias: number | null
  seguimientosCompletados: number
  casosAbiertosPorEmpleado: CasoAbiertoRow[]
  interaccionesPorCanal: CanalRow[]
}

/**
 * Sobre común de integración. `source` identifica al módulo emisor y el
 * `payload` queda a cargo de cada tipo de evento.
 */
export interface EventEnvelope {
  id?: string
  source: string
  type: KnownEventType
  occurredAt?: string
  version?: string
  payload: Record<string, unknown>
}

export interface IngestEventResponse {
  accepted: boolean
  eventId: string
  type: string
}

export interface MockReceiverResponse {
  accepted: boolean
  eventId: string | null
  type: string
}

/** Bitácora en memoria del Mock ERP, agrupada por receptor. */
export interface MockEventsResponse {
  inbound: EventEnvelope[]
  facturacion: EventEnvelope[]
  inventario: EventEnvelope[]
}

export interface ClearResponse {
  cleared: true
}

/** Hito de tracking de Logística (proxy CRM). */
export interface LogisticaTrackingEvento {
  estado: string
  fechaHora: string
  observacion: string | null
}

/** Guía de despacho normalizada por el CRM. */
export interface LogisticaGuiaTracking {
  idGuia: string
  numSeguimiento: string | null
  estadoActual: string
  fechaEmision: string | null
  transportista: string | null
  clienteNombre: string | null
  clienteRut: string | null
  eventos: LogisticaTrackingEvento[]
}

/** Respuesta de GET /api/logistica/tracking. */
export interface LogisticaTrackingResponse {
  disponible: boolean
  mensaje?: string
  guias: LogisticaGuiaTracking[]
}

export interface ApiErrorBody {
  statusCode?: number
  message?: string | string[]
  error?: string
  errors?: string[]
}
