/** Hito de la bitácora de tracking de una guía. */
export interface LogisticaTrackingEvento {
  estado: string;
  fechaHora: string;
  observacion: string | null;
}

/** Vista CRM de una guía de despacho de Logística. */
export interface LogisticaGuiaTracking {
  idGuia: string;
  /** Pedido de E-Commerce al que pertenece la guía (`ot.id_pedido`). */
  idPedido: string | null;
  numSeguimiento: string | null;
  estadoActual: string;
  fechaEmision: string | null;
  transportista: string | null;
  clienteNombre: string | null;
  /** RUT tal como lo entrega Logística (puede traer puntos/guion). */
  clienteRut: string | null;
  eventos: LogisticaTrackingEvento[];
}

export interface LogisticaTrackingFiltros {
  busqueda?: string;
  estado?: string;
  transportista?: string;
  fecha?: string;
}

/**
 * Puerto de salida hacia el módulo Logística (ElMatsiii/ERP-Logistica).
 * Contrato: GET {LOGISTICA_API_URL}{LOGISTICA_TRACKING_PATH} (base /api/modulos/crm)
 * con cabeceras X-Caller-Module: crm y X-Module-API-Key.
 */
export interface LogisticaPort {
  getTracking(
    filtros: LogisticaTrackingFiltros,
  ): Promise<LogisticaGuiaTracking[]>;
}

export const LOGISTICA_PORT = Symbol('LOGISTICA_PORT');
