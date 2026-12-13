import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { todayInTimeZone } from '../../common/validation/date-only.validator';
import { HistorialService } from '../historial/historial.service';
import { AsignacionService } from '../seguimientos/asignacion.service';
import { ReglasSeguimientoService } from '../seguimientos/reglas-seguimiento.service';
import { ResponderEncuestaDto } from './dto/responder-encuesta.dto';

export interface EncuestaPendiente {
  idEncuesta: number;
  idPedido: string;
  fechaCreacion: string;
  idInteraccion: number;
  detalle: string;
}

export interface RespuestaEncuesta {
  idEncuesta: number;
  estado: 'respondida';
  idInteraccion: number;
  derivadoPostventa: boolean;
}

/**
 * Tarea 2C.6: el cliente responde la encuesta de recepción con su login.
 * La respuesta crea una interacción tipificada y dispara la regla siguiente
 * (`derivar_postventa` si no le llegó bien).
 */
@Injectable()
export class EncuestasService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly asignacion: AsignacionService,
    private readonly reglas: ReglasSeguimientoService,
    private readonly historialService: HistorialService,
  ) {}

  findPendientes(idCliente: number): Promise<EncuestaPendiente[]> {
    return this.dataSource.query<EncuestaPendiente[]>(
      `SELECT e.id_encuesta AS "idEncuesta",
              e.id_pedido AS "idPedido",
              e.fecha_creacion AS "fechaCreacion",
              e.id_interaccion AS "idInteraccion",
              i.detalle
         FROM crm.encuesta_recepcion e
         JOIN crm.interaccion_crm i USING (id_interaccion)
        WHERE e.id_cliente = $1
          AND e.estado = 'pendiente'
        ORDER BY e.fecha_creacion DESC, e.id_encuesta DESC`,
      [idCliente],
    );
  }

  async responder(
    idCliente: number,
    idEncuesta: number,
    dto: ResponderEncuestaDto,
  ): Promise<RespuestaEncuesta> {
    return this.dataSource.transaction(async (manager) => {
      const encuestas = await manager.query<
        {
          id_encuesta: number;
          id_cliente: number;
          id_pedido: string;
          id_interaccion: number;
          id_empleado: number;
          estado: string;
        }[]
      >(
        `SELECT e.id_encuesta, e.id_cliente, e.id_pedido, e.id_interaccion,
                e.estado, i.id_empleado
           FROM crm.encuesta_recepcion e
           JOIN crm.interaccion_crm i USING (id_interaccion)
          WHERE e.id_encuesta = $1 AND e.id_cliente = $2
          FOR UPDATE`,
        [idEncuesta, idCliente],
      );
      const encuesta = encuestas[0];
      if (!encuesta) {
        throw new NotFoundException(`Encuesta ${idEncuesta} no encontrada`);
      }
      if (encuesta.estado !== 'pendiente') {
        throw new ConflictException('La encuesta ya fue respondida');
      }

      const [resultado] = await manager.query<{ id_resultado: number }[]>(
        `SELECT id_resultado FROM crm.resultado WHERE codigo = $1`,
        [dto.resultado],
      );
      if (!resultado) {
        throw new NotFoundException('Resultado de encuesta no configurado');
      }

      await manager.query(
        `UPDATE crm.encuesta_recepcion
            SET estado = 'respondida', id_resultado = $1, fecha_respuesta = now()
          WHERE id_encuesta = $2`,
        [resultado.id_resultado, idEncuesta],
      );

      const [tipo] = await manager.query<{ id_tipo: number }[]>(
        `SELECT id_tipo FROM crm.tipo_interaccion
          WHERE codigo = 'encuesta_recepcion'`,
      );
      const [canal] = await manager.query<{ id_canal: number }[]>(
        `SELECT id_canal FROM crm.canal WHERE codigo = 'portal'`,
      );
      if (!tipo || !canal) {
        throw new ConflictException('Catálogo de encuesta incompleto');
      }

      const idEmpleado =
        (await this.asignacion.elegir(manager, idCliente, 'interno')) ??
        encuesta.id_empleado;
      const fecha = todayInTimeZone();
      const detalle =
        dto.resultado === 'me_llego_bien'
          ? `Cliente confirmó la recepción del pedido #${encuesta.id_pedido}`
          : `Cliente indicó que el pedido #${encuesta.id_pedido} no llegó bien`;

      const [interaccion] = await manager.query<{ id_interaccion: number }[]>(
        `INSERT INTO crm.interaccion_crm
           (id_cliente, id_empleado, fecha, id_canal, id_tipo, id_resultado,
            origen_tipo, origen_id, detalle, id_estado, id_empleado_asignado)
         VALUES ($1, $2, $3, $4, $5, $6, 'pedido', $7, $8,
                 (SELECT id_estado FROM crm.estado_interaccion WHERE codigo = 'asignada'),
                 $2)
         RETURNING id_interaccion`,
        [
          idCliente,
          idEmpleado,
          fecha,
          canal.id_canal,
          tipo.id_tipo,
          resultado.id_resultado,
          encuesta.id_pedido,
          detalle,
        ],
      );

      await this.historialService.registrar(
        {
          idCliente,
          fecha,
          tipoEvento: 'encuesta_recepcion',
          origen: 'CRM',
          origenId: encuesta.id_pedido,
          descripcion: detalle,
        },
        manager,
      );

      await this.reglas.aplicar(manager, {
        idTipo: tipo.id_tipo,
        idResultado: resultado.id_resultado,
        idInteraccion: interaccion.id_interaccion,
        idCliente,
        idEmpleado,
        fecha,
      });

      return {
        idEncuesta,
        estado: 'respondida',
        idInteraccion: interaccion.id_interaccion,
        derivadoPostventa: dto.resultado === 'no_me_llego_bien',
      };
    });
  }
}
