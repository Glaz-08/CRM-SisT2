import { Column, Entity, PrimaryColumn } from 'typeorm';

export type TipoEmpleado = 'interno' | 'externo';

/** Perfil del ejecutivo CRM, asignado por un CRM_ADMIN. */
@Entity({ name: 'empleado_perfil' })
export class EmpleadoPerfil {
  @PrimaryColumn({ name: 'id_empleado', type: 'integer' })
  idEmpleado: number;

  @Column({ type: 'text' })
  tipo: TipoEmpleado;

  @Column({ name: 'fecha_actualizacion', type: 'timestamptz' })
  fechaActualizacion: Date;
}
