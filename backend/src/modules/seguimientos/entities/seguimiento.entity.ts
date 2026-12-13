import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Interaccion } from '../../interacciones/entities/interaccion.entity';

/** Seguimiento asociado a una interacción en `crm.seguimiento_crm`. */
@Entity({ name: 'seguimiento_crm' })
export class Seguimiento {
  @PrimaryGeneratedColumn('identity', { name: 'id_seguimiento_crm' })
  idSeguimientoCrm: number;

  @Column({ name: 'id_interaccion', type: 'integer' })
  idInteraccion: number;

  @ManyToOne(() => Interaccion, (interaccion) => interaccion.seguimientos)
  @JoinColumn({ name: 'id_interaccion' })
  interaccion: Interaccion;

  @Column({ name: 'fecha_programada', type: 'date' })
  fechaProgramada: string;

  @Column({ name: 'accion_requerida', type: 'text' })
  accionRequerida: string;

  @Column({ name: 'id_estado', type: 'integer' })
  idEstado: number;

  @Column({ name: 'id_resultado', type: 'integer', nullable: true })
  idResultado: number | null;

  @Column({ name: 'id_accion', type: 'integer', nullable: true })
  idAccion: number | null;

  @Column({ name: 'detalle_accion', type: 'text', nullable: true })
  detalleAccion: string | null;

  @Column({ type: 'text', default: 'media' })
  prioridad: 'baja' | 'media' | 'alta';

  @Column({ name: 'fecha_vencimiento', type: 'date', nullable: true })
  fechaVencimiento: string | null;

  @Column({ name: 'id_empleado_asignado', type: 'integer', nullable: true })
  idEmpleadoAsignado: number | null;

  @Column({ type: 'integer', default: 0 })
  intentos: number;

  @Column({ name: 'id_interaccion_origen', type: 'integer', nullable: true })
  idInteraccionOrigen: number | null;
}
