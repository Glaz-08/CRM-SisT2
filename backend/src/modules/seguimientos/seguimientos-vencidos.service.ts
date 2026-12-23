import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { EstadoSeguimiento } from '../catalogos/entities/catalogos.entity';
import { HistorialService } from '../historial/historial.service';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';

export interface ResultadoVencidos {
  vencidos: number;
  escalados: number;
}

/**
 * Tarea 2A.4: marca vencidos los seguimientos abiertos y escala los de
 * prioridad alta. Cada cambio queda en el historial con responsable "Sistema".
 */
@Injectable()
export class SeguimientosVencidosService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(SeguimientosVencidosService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly dataSource: DataSource,
    private readonly historialService: HistorialService,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test') return;
    const intervalo = Number(
      process.env.SEGUIMIENTOS_VENCIDOS_INTERVAL_MS ?? 60 * 60 * 1000,
    );
    if (Number.isFinite(intervalo) && intervalo > 0) {
      this.timer = setInterval(() => {
        void this.marcarVencidos().catch((error: unknown) => {
          this.logger.error(
            `No se pudo marcar vencidos: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
      }, intervalo);
      this.timer.unref?.();
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async marcarVencidos(hoy = todayInTimeZone()): Promise<ResultadoVencidos> {
    return this.dataSource.transaction(async (manager) => {
      const estados = await manager.getRepository(EstadoSeguimiento).find();
      const porCodigo = new Map(estados.map((estado) => [estado.codigo, estado]));
      const pendiente = porCodigo.get('pendiente');
      const vencido = porCodigo.get('vencido');
      const escalado = porCodigo.get('escalado');
      if (!pendiente || !vencido || !escalado) {
        return { vencidos: 0, escalados: 0 };
      }

      const filas = await manager.query<
        {
          id: number;
          id_estado: number;
          id_cliente: number;
          prioridad: string;
        }[]
      >(
        `SELECT s.id_seguimiento_crm AS id,
                s.id_estado,
                s.prioridad,
                i.id_cliente
           FROM crm.seguimiento_crm s
           JOIN crm.interaccion_crm i
             ON i.id_interaccion = s.id_interaccion
           JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
          WHERE e.codigo IN ('pendiente', 'en_proceso')
            -- Si no hay fecha_vencimiento, vence la fecha_programada (NOT NULL).
            AND COALESCE(s.fecha_vencimiento, s.fecha_programada) < $1`,
        [hoy],
      );

      let vencidos = 0;
      let escalados = 0;
      for (const fila of filas) {
        const idNuevo =
          fila.prioridad === 'alta' ? escalado.idEstado : vencido.idEstado;
        await manager.query(
          `UPDATE crm.seguimiento_crm SET id_estado = $1
            WHERE id_seguimiento_crm = $2`,
          [idNuevo, fila.id],
        );
        await manager.getRepository(SeguimientoEstadoHist).save({
          idSeguimiento: fila.id,
          idEstadoAnterior: fila.id_estado,
          idEstadoNuevo: idNuevo,
          responsable: 'Sistema',
        });
        await this.historialService.registrar(
          {
            idCliente: fila.id_cliente,
            fecha: hoy,
            tipoEvento:
              fila.prioridad === 'alta'
                ? 'seguimiento_escalado'
                : 'seguimiento_vencido',
            origen: 'CRM',
            origenId: String(fila.id),
            descripcion:
              fila.prioridad === 'alta'
                ? `El seguimiento #${fila.id} venció y se escaló al supervisor`
                : `El seguimiento #${fila.id} quedó vencido`,
          },
          manager,
        );
        if (fila.prioridad === 'alta') escalados += 1;
        else vencidos += 1;
      }

      if (escalados > 0) {
        this.logger.warn(
          `${escalados} seguimientos escalados al supervisor (vencimiento ${hoy})`,
        );
      }
      return { vencidos, escalados };
    });
  }
}
