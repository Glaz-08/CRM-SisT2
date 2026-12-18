import { apiClient, buildQuery } from './client'
import type {
  CasoCliente,
  CatalogosListado,
  ClearResponse,
  ClienteLoginResponse,
  ClienteMaestro,
  CrearResenaDto,
  CreateAccionDto,
  CreateCanalDto,
  CreateEjecutivoDto,
  CreateEstadoDto,
  CreateResultadoDto,
  CreateTipoDto,
  ClientePromedio,
  FichaCliente,
  CreateClienteDto,
  CreateInteraccionDto,
  EmpleadoPerfil,
  TipoEmpleado,
  EjecutivoCreado,
  CreateSeguimientoDto,
  EmpleadoMaestro,
  EncuestaPendiente,
  EventEnvelope,
  GrafoCaso,
  HealthDbResponse,
  HealthResponse,
  HistorialPagina,
  IngestEventResponse,
  Interaccion,
  InteraccionHistorial,
  ListInteraccionesFilters,
  ListSeguimientosFilters,
  KpisCrm,
  ListCasosFilters,
  ListHistorialFilters,
  LogisticaTrackingResponse,
  MockEventsResponse,
  MockReceiverResponse,
  ParametrosPotencial,
  PreviewParametros,
  ResumenReporte,
  RespuestaParametros,
  ResultadoParametros,
  SegmentoCliente,
  RespuestaEncuesta,
  ResenaGuardada,
  Seguimiento,
  SeguimientoHistorial,
  UpdateAccionDto,
  UpdateCanalDto,
  UpdateEstadoDto,
  UpdateInteraccionEstadoDto,
  AsignarInteraccionDto,
  UpdateResultadoDto,
  UpdateSeguimientoEstadoDto,
  UpdateTipoDto,
  ClienteEstado,
} from './types'

/** IDs numéricos y RUT viajan en la ruta; se codifican porque el RUT trae puntos y guion. */
const id = (value: number): string => encodeURIComponent(String(value))
const rutPath = (rut: string): string => encodeURIComponent(rut)

/**
 * Única definición de rutas de la API. Refleja `docs/api.json` y agrupa cada
 * operación por módulo para que las páginas no escriban URLs a mano.
 */
export const endpoints = {
  auth: {
    clienteLogin: (usuario: string, password: string) =>
      apiClient.post<ClienteLoginResponse>('/auth/clientes/login', {
        usuario,
        password,
      }),
  },

  health: {
    check: () => apiClient.get<HealthResponse>('/health'),
    db: () => apiClient.get<HealthDbResponse>('/health/db'),
  },

  clientes: {
    list: () => apiClient.get<ClienteMaestro[]>('/clientes'),
    byId: (clienteId: number) =>
      apiClient.get<ClienteMaestro>(`/clientes/${id(clienteId)}`),
    byRut: (rut: string) =>
      apiClient.get<ClienteMaestro>(`/clientes/rut/${rutPath(rut)}`),
    create: (dto: CreateClienteDto) =>
      apiClient.post<ClienteMaestro>('/clientes', dto),
    ficha: (clienteId: number) =>
      apiClient.get<FichaCliente>(`/clientes/${id(clienteId)}/ficha`),
    estado: (clienteId: number) =>
      apiClient.get<ClienteEstado>(`/clientes/${id(clienteId)}/estado`),
  },

  catalogos: {
    list: () => apiClient.get<CatalogosListado>('/catalogos'),
    canales: {
      crear: (dto: CreateCanalDto) =>
        apiClient.post<CatalogosListado['canales'][number]>('/catalogos/canales', dto),
      actualizar: (idCanal: number, dto: UpdateCanalDto) =>
        apiClient.patch<CatalogosListado['canales'][number]>(
          `/catalogos/canales/${id(idCanal)}`,
          dto,
        ),
    },
    tipos: {
      crear: (dto: CreateTipoDto) =>
        apiClient.post<CatalogosListado['tipos'][number]>('/catalogos/tipos', dto),
      actualizar: (idTipo: number, dto: UpdateTipoDto) =>
        apiClient.patch<CatalogosListado['tipos'][number]>(
          `/catalogos/tipos/${id(idTipo)}`,
          dto,
        ),
    },
    resultados: {
      crear: (dto: CreateResultadoDto) =>
        apiClient.post<CatalogosListado['resultados'][number]>(
          '/catalogos/resultados',
          dto,
        ),
      actualizar: (idResultado: number, dto: UpdateResultadoDto) =>
        apiClient.patch<CatalogosListado['resultados'][number]>(
          `/catalogos/resultados/${id(idResultado)}`,
          dto,
        ),
    },
    acciones: {
      crear: (dto: CreateAccionDto) =>
        apiClient.post<CatalogosListado['acciones'][number]>('/catalogos/acciones', dto),
      actualizar: (idAccion: number, dto: UpdateAccionDto) =>
        apiClient.patch<CatalogosListado['acciones'][number]>(
          `/catalogos/acciones/${id(idAccion)}`,
          dto,
        ),
    },
    estados: {
      crear: (dto: CreateEstadoDto) =>
        apiClient.post<CatalogosListado['estadosSeguimiento'][number]>(
          '/catalogos/estados',
          dto,
        ),
      actualizar: (idEstado: number, dto: UpdateEstadoDto) =>
        apiClient.patch<CatalogosListado['estadosSeguimiento'][number]>(
          `/catalogos/estados/${id(idEstado)}`,
          dto,
        ),
    },
  },

  casos: {
    grafo: (clienteId: number, casoId: number) =>
      apiClient.get<GrafoCaso>(`/clientes/${id(clienteId)}/casos/${id(casoId)}/grafo`),
    byCliente: (clienteId: number, filters: ListCasosFilters = {}) =>
      apiClient.get<CasoCliente[]>(
        `/clientes/${id(clienteId)}/casos${buildQuery({
          idTipo: filters.idTipo,
          estado: filters.estado,
          desde: filters.desde,
          hasta: filters.hasta,
        })}`,
      ),
  },

  encuestas: {
    pendientes: () =>
      apiClient.get<EncuestaPendiente[]>('/encuestas/pendientes'),
    responder: (encuestaId: number, resultado: 'me_llego_bien' | 'no_me_llego_bien') =>
      apiClient.post<RespuestaEncuesta>(
        `/encuestas/${id(encuestaId)}/responder`,
        { resultado },
      ),
  },

  resenas: {
    guardar: (dto: CrearResenaDto) =>
      apiClient.post<ResenaGuardada>('/resenas', dto),
  },

  empleados: {
    list: () => apiClient.get<EmpleadoMaestro[]>('/empleados'),
    create: (dto: CreateEjecutivoDto) =>
      apiClient.post<EjecutivoCreado>('/empleados', dto),
    perfiles: {
      list: () => apiClient.get<EmpleadoPerfil[]>('/empleados/perfiles'),
      update: (empleadoId: number, tipo: TipoEmpleado) =>
        apiClient.put<EmpleadoPerfil>(`/empleados/perfiles/${id(empleadoId)}`, { tipo }),
    },
  },

  interacciones: {
    list: (filters: ListInteraccionesFilters = {}) =>
      apiClient.get<Interaccion[]>(
        `/interacciones${buildQuery({
          idCliente: filters.idCliente,
          idEmpleado: filters.idEmpleado,
          idCanal: filters.idCanal,
          desde: filters.desde,
          hasta: filters.hasta,
        })}`,
      ),
    byId: (interaccionId: number) =>
      apiClient.get<Interaccion>(`/interacciones/${id(interaccionId)}`),
    create: (dto: CreateInteraccionDto) =>
      apiClient.post<Interaccion>('/interacciones', dto),
    updateEstado: (interaccionId: number, idEstado: number) => {
      const dto: UpdateInteraccionEstadoDto = { idEstado }
      return apiClient.patch<Interaccion>(
        `/interacciones/${id(interaccionId)}/estado`,
        dto,
      )
    },
    asignar: (interaccionId: number, idEmpleadoAsignado: number) => {
      const dto: AsignarInteraccionDto = { idEmpleadoAsignado }
      return apiClient.patch<Interaccion>(
        `/interacciones/${id(interaccionId)}/asignacion`,
        dto,
      )
    },
    historial: (interaccionId: number) =>
      apiClient.get<InteraccionHistorial[]>(
        `/interacciones/${id(interaccionId)}/historial`,
      ),
  },

  seguimientos: {
    list: (filters: ListSeguimientosFilters = {}) =>
      apiClient.get<Seguimiento[]>(
        `/seguimientos${buildQuery({
          idInteraccion: filters.idInteraccion,
          idCliente: filters.idCliente,
          idEstado: filters.idEstado,
          desde: filters.desde,
          hasta: filters.hasta,
        })}`,
      ),
    byId: (seguimientoId: number) =>
      apiClient.get<Seguimiento>(`/seguimientos/${id(seguimientoId)}`),
    historial: (seguimientoId: number) =>
      apiClient.get<SeguimientoHistorial[]>(
        `/seguimientos/${id(seguimientoId)}/historial`,
      ),
    create: (dto: CreateSeguimientoDto) =>
      apiClient.post<Seguimiento>('/seguimientos', dto),
    updateEstado: (seguimientoId: number, idEstado: number) => {
      const dto: UpdateSeguimientoEstadoDto = { idEstado }
      return apiClient.patch<Seguimiento>(
        `/seguimientos/${id(seguimientoId)}/estado`,
        dto,
      )
    },
  },

  historial: {
    list: (paginacion: { limit?: number; offset?: number } = {}) =>
      apiClient.get<HistorialPagina>(
        `/historial${buildQuery({
          limit: paginacion.limit,
          offset: paginacion.offset,
        })}`,
      ),
    byCliente: (
      clienteId: number,
      filters: ListHistorialFilters = {},
      paginacion: { limit?: number; offset?: number } = {},
    ) =>
      apiClient.get<HistorialPagina>(
        `/historial/cliente/${id(clienteId)}${buildQuery({
          origen: filters.origen,
          tipoEvento: filters.tipoEvento,
          idPedido: filters.idPedido,
          desde: filters.desde,
          hasta: filters.hasta,
          limit: paginacion.limit,
          offset: paginacion.offset,
        })}`,
      ),
  },

  logistica: {
    tracking: (filters: {
      idCliente?: number
      busqueda?: string
      estado?: string
      transportista?: string
      fecha?: string
    } = {}) =>
      apiClient.get<LogisticaTrackingResponse>(
        `/logistica/tracking${buildQuery({
          idCliente: filters.idCliente,
          busqueda: filters.busqueda,
          estado: filters.estado,
          transportista: filters.transportista,
          fecha: filters.fecha,
        })}`,
      ),
  },

  reportes: {
    resumen: () => apiClient.get<ResumenReporte>('/reportes/resumen'),
    kpis: () => apiClient.get<KpisCrm>('/reportes/kpis'),
  },

  segmentacion: {
    clientes: () => apiClient.get<SegmentoCliente[]>('/segmentacion/clientes'),
    clientePromedio: () =>
      apiClient.get<ClientePromedio>('/segmentacion/cliente-promedio'),
    parametros: () =>
      apiClient.get<RespuestaParametros>('/segmentacion/parametros'),
    previsualizarParametros: (parametros: Partial<ParametrosPotencial>) =>
      apiClient.post<PreviewParametros>(
        '/segmentacion/parametros/preview',
        parametros,
      ),
    actualizarParametros: (parametros: Partial<ParametrosPotencial>) =>
      apiClient.patch<ResultadoParametros>('/segmentacion/parametros', parametros),
    recalcular: () =>
      apiClient.post<{ clientes: number; fecha: string }>('/segmentacion/recalcular'),
  },

  events: {
    ingest: (event: EventEnvelope) =>
      apiClient.post<IngestEventResponse>('/events', event),
  },

  mock: {
    clientes: {
      list: () => apiClient.get<ClienteMaestro[]>('/mock/clientes'),
      byId: (clienteId: number) =>
        apiClient.get<ClienteMaestro>(`/mock/clientes/${id(clienteId)}`),
      byRut: (rut: string) =>
        apiClient.get<ClienteMaestro>(`/mock/clientes/rut/${rutPath(rut)}`),
    },
    empleados: {
      list: () => apiClient.get<EmpleadoMaestro[]>('/mock/empleados'),
      byId: (empleadoId: number) =>
        apiClient.get<EmpleadoMaestro>(`/mock/empleados/${id(empleadoId)}`),
    },
    facturacion: {
      list: () =>
        apiClient.get<EventEnvelope[]>('/mock/facturacion/seguimientos'),
      receive: (event: EventEnvelope) =>
        apiClient.post<MockReceiverResponse>(
          '/mock/facturacion/seguimientos',
          event,
        ),
      clear: () =>
        apiClient.delete<ClearResponse>('/mock/facturacion/seguimientos'),
    },
    inventario: {
      list: () => apiClient.get<EventEnvelope[]>('/mock/inventario/clientes'),
      receive: (event: EventEnvelope) =>
        apiClient.post<MockReceiverResponse>(
          '/mock/inventario/clientes',
          event,
        ),
      clear: () => apiClient.delete<ClearResponse>('/mock/inventario/clientes'),
    },
    events: {
      list: () => apiClient.get<MockEventsResponse>('/mock/events'),
      clear: () => apiClient.delete<ClearResponse>('/mock/events'),
    },
  },
}
