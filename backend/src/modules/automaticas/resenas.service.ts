import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CrearResenaDto } from './dto/crear-resena.dto';

/** Confirmación de la reseña guardada; el pedido se resolvió desde la encuesta. */
export interface ResenaGuardada {
  idPedido: number;
  idCliente: number;
  calificacion: number;
  comentario: string | null;
}

/**
 * Guarda la satisfacción del cliente por pedido. El id del cliente y el pedido
 * salen de la encuesta del JWT, nunca del cuerpo de la petición.
 */
@Injectable()
export class ResenasService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * El pedido se toma de la encuesta del JWT: si viniera en el cuerpo, un id
   * no numérico llegaría como NULL y la BD respondería con un error opaco.
   */
  async guardar(
    idCliente: number,
    dto: CrearResenaDto,
  ): Promise<ResenaGuardada> {
    const [encuesta] = await this.dataSource.query<
      { id_pedido: string }[]
    >(
      `SELECT id_pedido
         FROM crm.encuesta_recepcion
        WHERE id_encuesta = $1 AND id_cliente = $2
        LIMIT 1
        FOR UPDATE`,
      [dto.idEncuesta, idCliente],
    );
    if (!encuesta) {
      throw new NotFoundException('Encuesta no encontrada para este cliente');
    }

    const idPedido = Number(encuesta.id_pedido);
    if (!Number.isInteger(idPedido) || idPedido <= 0) {
      throw new BadRequestException('El pedido de la encuesta no es válido');
    }

    const comentario = dto.comentario?.trim() || null;
    await this.dataSource.query(
      `INSERT INTO crm.user_review
         (id_pedido, id_cliente, comentario, calificacion)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id_pedido, id_cliente) DO UPDATE
         SET comentario = EXCLUDED.comentario,
             calificacion = EXCLUDED.calificacion,
             fecha_creacion = now()`,
      [idPedido, idCliente, comentario, dto.calificacion],
    );

    return {
      idPedido,
      idCliente,
      calificacion: dto.calificacion,
      comentario,
    };
  }
}
