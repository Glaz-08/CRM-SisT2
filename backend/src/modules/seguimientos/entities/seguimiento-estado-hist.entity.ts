import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Cada cambio de estado de un seguimiento, con fecha y responsable. */
@Entity({ name: 'seguimiento_estado_hist' })
export class SeguimientoEstadoHist {
  @PrimaryGeneratedColumn('identity', { name: 'id_hist' })
  idHist: number;

  @Column({ name: 'id_seguimiento', type: 'integer' })
  idSeguimiento: number;

  @Column({ name: 'id_estado_anterior', type: 'integer', nullable: true })
  idEstadoAnterior: number | null;

  @Column({ name: 'id_estado_nuevo', type: 'integer' })
  idEstadoNuevo: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  fecha: Date;

  @Column()
  responsable: string;
}
