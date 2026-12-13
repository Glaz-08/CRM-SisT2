import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Accion, EstadoSeguimiento, ReglaSeguimiento } from '../catalogos/entities/catalogos.entity';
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
  async aplicar(
    manager: EntityManager,
    contexto: ContextoRegla,
  ): Promise<Seguimiento | null> {
    const regla = await this.buscarRegla(manager, contexto);
    if (!regla) return null;

    const [estado, accion] = await Promise.all([
      manager.getRepository(EstadoSeguimiento).findOneBy({ codigo: 'pendiente' }),
      manager.getRepository(Accion).findOneBy({ idAccion: regla.idAccion }),
    ]);
    if (!estado) return null;

    const vencimiento = sumarDias(contexto.fecha, regla.plazoDias);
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
        idEmpleadoAsignado: contexto.idEmpleado,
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
