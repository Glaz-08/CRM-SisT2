import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  LOGISTICA_PORT,
  type LogisticaGuiaTracking,
  type LogisticaPort,
} from '../../common/ports/logistica.port';
import { MaestroNoDisponibleError } from '../../common/ports/maestro.port';
import { MaestrosService } from '../clientes/maestros.service';
import type { ListTrackingQueryDto } from './dto/list-tracking-query.dto';

export interface LogisticaTrackingResponse {
  disponible: boolean;
  mensaje?: string;
  guias: LogisticaGuiaTracking[];
}

/** Orquesta la consulta de tracking hacia ERP-Logistica. */
@Injectable()
export class LogisticaService {
  constructor(
    @Inject(LOGISTICA_PORT)
    private readonly logistica: LogisticaPort,
    private readonly maestros: MaestrosService,
  ) {}

  async getTracking(
    query: ListTrackingQueryDto,
  ): Promise<LogisticaTrackingResponse> {
    const busqueda = query.busqueda?.trim() || undefined;
    let rutCanonico: string | undefined;
    let nombreCliente: string | undefined;

    if (query.idCliente != null) {
      const cliente = await this.maestros.findClienteById(query.idCliente);
      rutCanonico = this.normalizarRut(cliente.rut);
      nombreCliente = cliente.nombre?.trim() || undefined;
    }

    try {
      // Logística filtra por texto libre (nombre/guía/OT), no por idCliente.
      // Con idCliente pedimos el listado (o busqueda) y cruzamos por RUT/nombre.
      const guias = await this.logistica.getTracking({
        busqueda,
        estado: query.estado,
        transportista: query.transportista,
        fecha: query.fecha,
      });

      const filtradas =
        query.idCliente == null
          ? guias
          : guias.filter((guia) => {
              const rutGuia = this.normalizarRut(guia.clienteRut);
              if (rutCanonico && rutGuia && rutGuia === rutCanonico) {
                return true;
              }
              if (
                nombreCliente &&
                guia.clienteNombre &&
                guia.clienteNombre
                  .toLowerCase()
                  .includes(nombreCliente.toLowerCase())
              ) {
                return true;
              }
              return false;
            });

      return { disponible: true, guias: filtradas };
    } catch (error) {
      if (error instanceof MaestroNoDisponibleError) {
        return {
          disponible: false,
          mensaje: error.message,
          guias: [],
        };
      }
      throw error;
    }
  }

  private normalizarRut(valor: string | null | undefined): string | undefined {
    if (!valor) return undefined;
    const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
    return limpio || undefined;
  }

  /** Fuerza 503 cuando se quiere fallar duro (health de integración). */
  async assertDisponible(): Promise<void> {
    try {
      await this.logistica.getTracking({});
    } catch (error) {
      if (error instanceof MaestroNoDisponibleError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }
}
