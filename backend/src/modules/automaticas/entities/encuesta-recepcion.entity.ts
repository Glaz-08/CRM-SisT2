import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type EstadoEncuesta = 'pendiente' | 'respondida' | 'expirada';

/** Encuesta de recepción del CRM; la responde el cliente con su login. */
@Entity({ name: 'encuesta_recepcion' })
export class EncuestaRecepcion {
  @PrimaryGeneratedColumn('identity', { name: 'id_encuesta' })
  idEncuesta: number;

  @Column({ name: 'id_interaccion', type: 'integer' })
  idInteraccion: number;

  @Column({ name: 'id_cliente', type: 'integer' })
  idCliente: number;

  @Column({ name: 'id_pedido', type: 'text' })
  idPedido: string;

  @Column({ type: 'text', default: 'pendiente' })
  estado: EstadoEncuesta;

  @Column({ name: 'id_resultado', type: 'integer', nullable: true })
  idResultado: number | null;

  @Column({ name: 'fecha_creacion', type: 'date' })
  fechaCreacion: string;

  @Column({ name: 'fecha_respuesta', type: 'timestamptz', nullable: true })
  fechaRespuesta: Date | null;
}
