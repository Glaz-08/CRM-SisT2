/* eslint-disable @typescript-eslint/no-base-to-string */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  LogisticaGuiaTracking,
  LogisticaPort,
  LogisticaTrackingEvento,
  LogisticaTrackingFiltros,
} from '../ports/logistica.port';
import { MaestroNoDisponibleError } from '../ports/maestro.port';

/**
 * Cliente HTTP del tracking de ERP-Logistica.
 * Base: LOGISTICA_API_URL (ej. http://localhost:3004/api/modulos/crm).
 * Logística identifica al módulo que llama con X-Caller-Module y valida
 * X-Module-API-Key contra LOGISTICA_API_KEY (la clave nunca va a Git ni al frontend).
 */
@Injectable()
export class HttpLogisticaAdapter implements LogisticaPort {
  private readonly logger = new Logger(HttpLogisticaAdapter.name);
  // Caché corta por URL: evita llamar a Logística en cada pantalla. La API ya cachea 20 s.
  private readonly cache = new Map<
    string,
    { expira: number; guias: LogisticaGuiaTracking[] }
  >();

  constructor(private readonly config: ConfigService) {}

  private get cacheTtlMs(): number {
    const raw = Number(this.config.get<string>('LOGISTICA_CACHE_TTL_MS', '15000'));
    return Number.isFinite(raw) && raw > 0 ? raw : 15000;
  }

  private get baseUrl(): string | undefined {
    return this.config.get<string>('LOGISTICA_API_URL')?.replace(/\/$/, '');
  }

  private get apiKey(): string | undefined {
    return this.config.get<string>('LOGISTICA_API_KEY')?.trim() || undefined;
  }

  /**
   * Sufijo que se agrega a la base. Por defecto `/tracking`.
   * Si Logística expone las guías directo en la base, usar LOGISTICA_TRACKING_PATH vacío.
   */
  private get trackingPath(): string {
    const path = this.config.get<string>('LOGISTICA_TRACKING_PATH');
    if (path === undefined) {
      return '/tracking';
    }
    const trimmed = path.trim().replace(/\/$/, '');
    if (!trimmed) {
      return '';
    }
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }

  async getTracking(
    filtros: LogisticaTrackingFiltros,
  ): Promise<LogisticaGuiaTracking[]> {
    const baseUrl = this.baseUrl;
    if (!baseUrl) {
      throw new MaestroNoDisponibleError(
        'LOGISTICA_API_URL no está configurada',
      );
    }

    const apiKey = this.apiKey;
    if (!apiKey) {
      throw new MaestroNoDisponibleError(
        'LOGISTICA_API_KEY no está configurada en el CRM',
      );
    }

    const params = new URLSearchParams();
    if (filtros.busqueda?.trim())
      params.set('busqueda', filtros.busqueda.trim());
    if (filtros.estado?.trim()) params.set('estado', filtros.estado.trim());
    if (filtros.transportista?.trim()) {
      params.set('transportista', filtros.transportista.trim());
    }
    if (filtros.fecha?.trim()) params.set('fecha', filtros.fecha.trim());

    const query = params.toString();
    const url = `${baseUrl}${this.trackingPath}${query ? `?${query}` : ''}`;

    const cached = this.cache.get(url);
    if (cached) {
      if (cached.expira > Date.now()) return cached.guias;
      this.cache.delete(url);
    }

    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '3000'));

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'X-Caller-Module': 'crm',
          'X-Module-API-Key': apiKey,
        },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo consultar Logística: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new MaestroNoDisponibleError(
        'No se pudo consultar el tracking de Logística',
      );
    }

    if (!response.ok) {
      const motivo =
        response.status === 401
          ? 'faltan las cabeceras o LOGISTICA_API_KEY no coincide'
          : response.status === 503
            ? 'Logística no tiene configurada la clave del CRM'
            : response.status === 404
              ? `ruta no encontrada (${url.split('?')[0]})`
              : undefined;
      const mensaje = `Logística respondió HTTP ${response.status}${
        motivo ? `: ${motivo}` : ''
      }`;
      this.logger.warn(mensaje);
      throw new MaestroNoDisponibleError(mensaje);
    }

    const raw = (await response.json()) as unknown;
    if (!Array.isArray(raw)) {
      return [];
    }

    const guias = raw.map((item) => this.mapGuia(item));
    this.cache.set(url, { expira: Date.now() + this.cacheTtlMs, guias });
    return guias;
  }

  private mapGuia(raw: unknown): LogisticaGuiaTracking {
    const g = (raw && typeof raw === 'object' ? raw : {}) as Record<
      string,
      unknown
    >;
    const transportista =
      g.transportista && typeof g.transportista === 'object'
        ? (g.transportista as Record<string, unknown>)
        : null;
    const ot =
      g.ot && typeof g.ot === 'object'
        ? (g.ot as Record<string, unknown>)
        : null;
    const direccion =
      g.direccion && typeof g.direccion === 'object'
        ? (g.direccion as Record<string, unknown>)
        : null;

    const clienteNombre = String(
      ot?.cliente_nombre ?? direccion?.cliente_nombre ?? g.cliente_nombre ?? '',
    ).trim();
    const clienteRut = String(
      ot?.cliente_rut ?? direccion?.cliente_rut ?? g.cliente_rut ?? '',
    ).trim();

    const eventosRaw = Array.isArray(g.eventos) ? g.eventos : [];
    const eventos: LogisticaTrackingEvento[] = eventosRaw.map((evento) => {
      const e = (evento && typeof evento === 'object' ? evento : {}) as Record<
        string,
        unknown
      >;
      return {
        estado: String(e.estado ?? ''),
        fechaHora: String(e.fecha_hora ?? e.fechaHora ?? ''),
        observacion:
          e.observacion == null || e.observacion === ''
            ? null
            : String(e.observacion),
      };
    });

    return {
      idGuia: String(g.id ?? ''),
      idPedido:
        ot?.id_pedido == null || ot.id_pedido === ''
          ? null
          : String(ot.id_pedido),
      numSeguimiento:
        g.num_seguimiento == null || g.num_seguimiento === ''
          ? null
          : String(g.num_seguimiento),
      estadoActual: String(g.estado_actual ?? g.estadoActual ?? ''),
      fechaEmision: g.fecha_emision == null ? null : String(g.fecha_emision),
      transportista:
        transportista?.nombre == null ? null : String(transportista.nombre),
      clienteNombre: clienteNombre || null,
      clienteRut: clienteRut || null,
      eventos,
    };
  }
}
