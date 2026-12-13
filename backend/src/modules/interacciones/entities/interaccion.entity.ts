import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Seguimiento } from '../../seguimientos/entities/seguimiento.entity';

/**
 * Interacción comercial almacenada en `crm.interaccion_crm`.
 * Las claves de cliente/empleado son lógicas: apuntan a maestros externos.
 */
@Entity({ name: 'interaccion_crm' })
export class Interaccion {
  @PrimaryGeneratedColumn('identity', { name: 'id_interaccion' })
  idInteraccion: number;

  @Column({ name: 'id_cliente', type: 'integer' })
  idCliente: number;

  @Column({ name: 'id_empleado', type: 'integer' })
  idEmpleado: number;

  @Column({ type: 'date', default: () => 'CURRENT_DATE' })
  fecha: string;

  @Column({ name: 'id_canal', type: 'integer' })
  idCanal: number;

  @Column({ name: 'id_tipo', type: 'integer' })
  idTipo: number;

  @Column({ name: 'id_resultado', type: 'integer', nullable: true })
  idResultado: number | null;

  @Column({ name: 'origen_tipo', type: 'text', nullable: true })
  origenTipo: 'pedido' | 'reclamo' | 'guia' | null;

  @Column({ name: 'origen_id', type: 'text', nullable: true })
  origenId: string | null;

  @Column({ name: 'id_estado', type: 'integer' })
  idEstado: number;

  @Column({ name: 'id_empleado_asignado', type: 'integer', nullable: true })
  idEmpleadoAsignado: number | null;

  @Column({ name: 'fecha_asignacion', type: 'timestamptz', nullable: true })
  fechaAsignacion: Date | null;

  @Column({ type: 'text' })
  detalle: string;

  @OneToMany(() => Seguimiento, (seguimiento) => seguimiento.interaccion)
  seguimientos: Seguimiento[];
}
