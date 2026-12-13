import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Accion, EstadoSeguimiento, ReglaSeguimiento } from '../catalogos/entities/catalogos.entity';
import { AsignacionService } from './asignacion.service';
import { Seguimiento } from './entities/seguimiento.entity';

export interface ContextoRegla {
  idTipo: number;
  idResultado: number | null;
  idInteraccion: number;
  idCliente: number;
  idEmpleado: number;
  fecha: string;
}

/** Fecha `YYYY-MM-DD` más N días. */
export function sumarDias(fecha: string, dias: number): string {
  const base = new Date(`${fecha}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

/**
 * Motor mínimo de reglas (tarea 2A.1): al registrar una interacción con
 * resultado crea el seguimiento con acción, plazo y prioridad del catálogo.
 */
@Injectable()
export class ReglasSeguimientoService {
  constructor(private readonly asignacion: AsignacionService) {}

  async aplicar(
    manager: EntityManager,
    contexto: ContextoRegla,
  ): Promise<Seguimiento | null> {
    const regla = await this.buscarRegla(manager, contexto);
    if (!regla) return null;

    // No encadenar dos veces la misma acción abierta para la interacción.
    const abiertos = await manager.query<{ existe: number }[]>(
      `SELECT 1 AS existe
         FROM crm.seguimiento_crm s
         JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE s.id_interaccion = $1
          AND s.id_accion = $2
          AND e.codigo IN ('pendiente', 'en_proceso')
        LIMIT 1`,
      [contexto.idInteraccion, regla.idAccion],
    );
    if (abiertos.length > 0) return null;

    const [estado, accion] = await Promise.all([
      manager.getRepository(EstadoSeguimiento).findOneBy({ codigo: 'pendiente' }),
      manager.getRepository(Accion).findOneBy({ idAccion: regla.idAccion }),
    ]);
    if (!estado) return null;

    const vencimiento = sumarDias(contexto.fecha, regla.plazoDias);
    const asignado = await this.asignacion.elegir(
      manager,
      contexto.idCliente,
      regla.perfilEmpleado,
    );
    const repository = manager.getRepository(Seguimiento);

    return repository.save(
      repository.create({
        idInteraccion: contexto.idInteraccion,
        idInteraccionOrigen: contexto.idInteraccion,
        fechaProgramada: vencimiento,
        fechaVencimiento: vencimiento,
        accionRequerida: accion?.nombre ?? `Acción ${regla.idAccion}`,
        idAccion: regla.idAccion,
        detalleAccion: accion?.nombre ?? null,
        prioridad: regla.prioridad,
        idEstado: estado.idEstado,
        idEmpleadoAsignado: asignado ?? contexto.idEmpleado,
        intentos: 0,
      }),
    );
  }

  private async buscarRegla(
    manager: EntityManager,
    contexto: ContextoRegla,
  ): Promise<ReglaSeguimiento | null> {
    const qb = manager
      .getRepository(ReglaSeguimiento)
      .createQueryBuilder('r')
      .where('r.idTipo = :idTipo', { idTipo: contexto.idTipo })
      .andWhere('r.activo')
      .andWhere(
        '(r.idResultado = :idResultado OR r.idResultado IS NULL)',
        { idResultado: contexto.idResultado },
      )
      // La regla con resultado exacto gana sobre la regla genérica.
      .orderBy('r.idResultado IS NULL', 'ASC')
      .addOrderBy('r.orden', 'ASC')
      .addOrderBy('r.idRegla', 'ASC');

    return qb.getOne();
  }
}
