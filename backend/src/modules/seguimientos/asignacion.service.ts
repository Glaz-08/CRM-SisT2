import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { MaestrosService } from '../clientes/maestros.service';

export type PerfilAsignacion = 'interno' | 'externo';

/**
 * Tarea 2A.3: elige ejecutivo para un seguimiento.
 * 1) el habitual del cliente si su perfil calza;
 * 2) si no, el ejecutivo del perfil con menos seguimientos abiertos.
 */
@Injectable()
export class AsignacionService {
  private readonly logger = new Logger(AsignacionService.name);

  constructor(private readonly maestros: MaestrosService) {}

  async elegir(
    manager: EntityManager,
    idCliente: number,
    perfil: PerfilAsignacion | null,
  ): Promise<number | null> {
    const requerido: PerfilAsignacion = perfil ?? 'interno';

    const habitual = await manager.query<{ id_empleado: number }[]>(
      `SELECT id_empleado
         FROM crm.interaccion_crm
        WHERE id_cliente = $1
        GROUP BY id_empleado
        ORDER BY count(*) DESC, max(fecha) DESC, id_empleado ASC
        LIMIT 1`,
      [idCliente],
    );
    const idHabitual = habitual[0]?.id_empleado;
    if (
      idHabitual != null &&
      (await this.tipoEmpleado(manager, Number(idHabitual))) === requerido
    ) {
      return Number(idHabitual);
    }

    let ids: number[] = [];
    try {
      ids = (await this.maestros.findAllEmpleados()).map(
        (empleado) => empleado.idEmpleado,
      );
    } catch {
      // Sin credenciales de RRHH se usan los perfiles ya configurados en el CRM.
      this.logger.warn(
        'RRHH no disponible: se asigna con los perfiles de crm.empleado_perfil',
      );
    }
    if (ids.length === 0) {
      const filas = await manager.query<{ id_empleado: number }[]>(
        `SELECT id_empleado FROM crm.empleado_perfil WHERE tipo = $1`,
        [requerido],
      );
      ids = filas.map((fila) => Number(fila.id_empleado));
    }
    if (ids.length === 0) return null;

    const perfiles = await manager.query<
      { id_empleado: number; tipo: string }[]
    >(
      `SELECT id_empleado, tipo FROM crm.empleado_perfil
        WHERE id_empleado = ANY($1)`,
      [ids],
    );
    const tipoPorId = new Map(
      perfiles.map((fila) => [Number(fila.id_empleado), fila.tipo]),
    );
    const candidatos = ids.filter(
      (id) => (tipoPorId.get(id) ?? 'interno') === requerido,
    );
    if (candidatos.length === 0) return null;

    const cargas = await manager.query<
      { id_empleado: number; abiertos: number }[]
    >(
      `SELECT s.id_empleado_asignado AS id_empleado,
              count(*)::int AS abiertos
         FROM crm.seguimiento_crm s
         JOIN crm.estado_seguimiento e ON e.id_estado = s.id_estado
        WHERE e.codigo IN ('pendiente', 'en_proceso')
          AND s.id_empleado_asignado = ANY($1)
        GROUP BY s.id_empleado_asignado`,
      [candidatos],
    );
    // Suma las interacciones abiertas para que la carga del ejecutivo sea real.
    const cargasInteracciones = await manager.query<
      { id_empleado: number; abiertos: number }[]
    >(
      `SELECT i.id_empleado_asignado AS id_empleado,
              count(*)::int AS abiertos
         FROM crm.interaccion_crm i
         JOIN crm.estado_interaccion e ON e.id_estado = i.id_estado
        WHERE e.codigo IN ('asignada', 'en_gestion')
          AND i.id_empleado_asignado = ANY($1)
        GROUP BY i.id_empleado_asignado`,
      [candidatos],
    );
    const carga = new Map(
      cargas.map((fila) => [Number(fila.id_empleado), Number(fila.abiertos)]),
    );
    for (const fila of cargasInteracciones) {
      const id = Number(fila.id_empleado);
      carga.set(id, (carga.get(id) ?? 0) + Number(fila.abiertos));
    }

    return candidatos.sort(
      (a, b) => (carga.get(a) ?? 0) - (carga.get(b) ?? 0) || a - b,
    )[0];
  }

  private async tipoEmpleado(
    manager: EntityManager,
    idEmpleado: number,
  ): Promise<PerfilAsignacion> {
    const filas = await manager.query<{ tipo: string }[]>(
      `SELECT tipo FROM crm.empleado_perfil WHERE id_empleado = $1`,
      [idEmpleado],
    );
    return filas[0]?.tipo === 'externo' ? 'externo' : 'interno';
  }
}
