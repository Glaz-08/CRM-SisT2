import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { HistorialService } from '../historial/historial.service';
import type { Interaccion } from '../interacciones/entities/interaccion.entity';
import { AsignacionService } from '../seguimientos/asignacion.service';
import { ReglasSeguimientoService } from '../seguimientos/reglas-seguimiento.service';

export type TipoAutomatico =
  | 'pedido_creado'
  | 'entrega'
  | 'entrega_fallida'
  | 'carrito_abandonado'
  | 'pago_pendiente'
  | 'pedido_cancelado'
  | 'reclamo_creado'
  | 'reclamo_cerrado';

export interface DatosInteraccionAutomatica {
  tipo: TipoAutomatico;
  idCliente: number;
  /** Clave de idempotencia en `crm.evento_procesado`. */
  clave: string;
  origenTipo: 'pedido' | 'reclamo' | 'guia' | null;
  origenId: string | null;
  detalle: string;
  fecha?: string;
  /** Pedido asociado, para crear la encuesta de recepción (2B.3). */
  idPedido?: string | null;
}

/**
 * Crea interacciones de la Familia A desde eventos y detecciones.
 * La idempotencia se apoya en `crm.evento_procesado` (clave propia por origen).
 */
@Injectable()
export class InteraccionesAutomaticasService {
  private readonly logger = new Logger(InteraccionesAutomaticasService.name);

  constructor(
    private readonly historialService: HistorialService,
    private readonly reglasSeguimiento: ReglasSeguimientoService,
    private readonly asignacion: AsignacionService,
  ) {}

  /** 2B.2: convierte los eventos que ya llegan en interacciones tipificadas. */
  async registrarDesdeEvento(
    manager: EntityManager,
    event: EventEnvelope,
  ): Promise<Interaccion | null> {
    const payload = event.payload as Record<string, unknown>;
    if (event.type === 'pedido.creado') {
      return this.registrar(manager, {
        tipo: 'pedido_creado',
        idCliente: Number(payload.idCliente),
        clave: `auto:evento:${event.id}`,
        origenTipo: 'pedido',
        origenId: String(payload.idPedido),
        fecha: String(payload.fecha ?? todayInTimeZone()),
        detalle: `Pedido #${payload.idPedido} creado en E-Commerce`,
      });
    }
    if (event.type === 'reclamo.creado') {
      return this.registrar(manager, {
        tipo: 'reclamo_creado',
        idCliente: Number(payload.idCliente),
        clave: `auto:evento:${event.id}`,
        origenTipo: 'reclamo',
        origenId: String(payload.idReclamo),
        fecha: String(payload.fecha ?? todayInTimeZone()),
        detalle: `Reclamo #${payload.idReclamo} creado en Postventa`,
      });
    }
    return null;
  }

  async registrar(
    manager: EntityManager,
    datos: DatosInteraccionAutomatica,
  ): Promise<Interaccion | null> {
    const [canal] = await manager.query<{ id_canal: number }[]>(
      `SELECT id_canal FROM crm.canal WHERE codigo = 'sistema'`,
    );
    const [tipo] = await manager.query<{ id_tipo: number }[]>(
      `SELECT id_tipo FROM crm.tipo_interaccion WHERE codigo = $1`,
      [datos.tipo],
    );
    if (!canal || !tipo) {
      this.logger.warn(
        `Catálogo incompleto para la interacción automática "${datos.tipo}"`,
      );
      return null;
    }

    const idEmpleado = await this.asignacion.elegir(
      manager,
      datos.idCliente,
      'externo',
    );
    if (idEmpleado == null) {
      this.logger.warn(
        `Sin ejecutivo externo para el cliente ${datos.idCliente}; no se crea "${datos.tipo}"`,
      );
      return null;
    }

    const insertado = await manager.query(
      `INSERT INTO crm.evento_procesado (id_evento, tipo_evento)
       VALUES ($1, $2) ON CONFLICT (id_evento) DO NOTHING RETURNING 1`,
      [datos.clave, `automatica:${datos.tipo}`],
    );
    if (!Array.isArray(insertado) || insertado.length === 0) {
      return null;
    }

    const fecha = datos.fecha ?? todayInTimeZone();
    const filas = await manager.query<
      {
        id_interaccion: number;
        id_cliente: number;
        id_empleado: number;
        fecha: string;
        id_canal: number;
        id_tipo: number;
        id_resultado: number | null;
        origen_tipo: string | null;
        origen_id: string | null;
        id_estado: number;
        id_empleado_asignado: number | null;
        detalle: string;
      }[]
    >(
      `INSERT INTO crm.interaccion_crm
         (id_cliente, id_empleado, fecha, id_canal, id_tipo, origen_tipo,
          origen_id, detalle, id_estado, id_empleado_asignado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
               (SELECT id_estado FROM crm.estado_interaccion WHERE codigo = 'asignada'),
               $2)
       RETURNING id_interaccion, id_cliente, id_empleado, fecha, id_canal,
                 id_tipo, id_resultado, origen_tipo, origen_id, id_estado,
                 id_empleado_asignado, detalle`,
      [
        datos.idCliente,
        idEmpleado,
        fecha,
        canal.id_canal,
        tipo.id_tipo,
        datos.origenTipo,
        datos.origenId,
        datos.detalle,
      ],
    );
    const interaccion = filas[0];

    await this.historialService.registrar(
      {
        idCliente: datos.idCliente,
        fecha,
        tipoEvento: `interaccion_${datos.tipo}`,
        origen: this.origenDe(datos),
        origenId: datos.origenId,
        descripcion: datos.detalle,
      },
      manager,
    );

    await this.reglasSeguimiento.aplicar(manager, {
      idTipo: tipo.id_tipo,
      idResultado: null,
      idInteraccion: interaccion.id_interaccion,
      idCliente: datos.idCliente,
      idEmpleado,
      fecha,
    });

    if (datos.tipo === 'entrega' && datos.idPedido) {
      await manager.query(
        `INSERT INTO crm.encuesta_recepcion
           (id_interaccion, id_cliente, id_pedido)
         VALUES ($1, $2, $3)
         ON CONFLICT (id_interaccion) DO NOTHING`,
        [interaccion.id_interaccion, datos.idCliente, datos.idPedido],
      );
    }

    return {
      idInteraccion: interaccion.id_interaccion,
      idCliente: interaccion.id_cliente,
      idEmpleado: interaccion.id_empleado,
      fecha: interaccion.fecha,
      idCanal: interaccion.id_canal,
      idTipo: interaccion.id_tipo,
      idResultado: interaccion.id_resultado,
      origenTipo: interaccion.origen_tipo as Interaccion['origenTipo'],
      origenId: interaccion.origen_id,
      idEstado: interaccion.id_estado,
      idEmpleadoAsignado: interaccion.id_empleado_asignado,
      fechaAsignacion: null,
      detalle: interaccion.detalle,
      seguimientos: [],
    };
  }

  private origenDe(
    datos: DatosInteraccionAutomatica,
  ): 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística' {
    if (datos.tipo.startsWith('reclamo') || datos.origenTipo === 'reclamo') {
      return 'Postventa';
    }
    if (datos.tipo.startsWith('entrega') || datos.origenTipo === 'guia') {
      return 'Logística';
    }
    return 'E-Commerce';
  }
}
