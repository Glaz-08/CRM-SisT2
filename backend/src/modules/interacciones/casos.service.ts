import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ListCasosQueryDto } from './dto/list-casos-query.dto';

export interface CasoCliente {
  idInteraccion: number;
  idCliente: number;
  fecha: string;
  idTipo: number;
  tipo: string;
  tipoNombre: string;
  familia: 'A' | 'B';
  idCanal: number;
  canal: string;
  idResultado: number | null;
  resultado: string | null;
  detalle: string;
  origenTipo: string | null;
  origenId: string | null;
  idSeguimiento: number | null;
  estado: string | null;
}

/**
 * Tarea 2C.5: cada interacción es un caso; se listan con su último
 * seguimiento y filtros por proceso (tipo), estado y fecha.
 */
@Injectable()
export class CasosService {
  constructor(private readonly dataSource: DataSource) {}

  async findByCliente(
    idCliente: number,
    filtros: ListCasosQueryDto = {},
  ): Promise<CasoCliente[]> {
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new BadRequestException(
        'El parámetro "desde" no puede ser posterior a "hasta"',
      );
    }

    return this.dataSource.query<CasoCliente[]>(
      `SELECT i.id_interaccion AS "idInteraccion",
              i.id_cliente AS "idCliente",
              i.fecha,
              i.id_tipo AS "idTipo",
              t.codigo AS tipo,
              t.nombre AS "tipoNombre",
              cat.familia,
              i.id_canal AS "idCanal",
              ch.codigo AS canal,
              i.id_resultado AS "idResultado",
              r.codigo AS resultado,
              i.detalle,
              i.origen_tipo AS "origenTipo",
              i.origen_id AS "origenId",
              s.id_seguimiento_crm AS "idSeguimiento",
              e.codigo AS estado
         FROM crm.interaccion_crm i
         JOIN crm.tipo_interaccion t ON t.id_tipo = i.id_tipo
         JOIN crm.categoria_interaccion cat
           ON cat.id_categoria = t.id_categoria
         JOIN crm.canal ch ON ch.id_canal = i.id_canal
         LEFT JOIN crm.resultado r ON r.id_resultado = i.id_resultado
         LEFT JOIN LATERAL (
           SELECT s.id_seguimiento_crm, s.id_estado
             FROM crm.seguimiento_crm s
            WHERE s.id_interaccion = i.id_interaccion
            ORDER BY s.id_seguimiento_crm DESC
            LIMIT 1
         ) s ON TRUE
         LEFT JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE i.id_cliente = $1
          AND ($2::int IS NULL OR i.id_tipo = $2)
          AND ($3::text IS NULL OR e.codigo = $3)
          AND ($4::date IS NULL OR i.fecha >= $4)
          AND ($5::date IS NULL OR i.fecha <= $5)
        ORDER BY i.fecha DESC, i.id_interaccion DESC`,
      [
        idCliente,
        filtros.idTipo ?? null,
        filtros.estado ?? null,
        filtros.desde ?? null,
        filtros.hasta ?? null,
      ],
    );
  }
}
