import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Evento de la vista 360°; no tiene FK porque el cliente vive en otro maestro. */
@Entity({ name: 'historial_cliente' })
export class Historial {
  @PrimaryGeneratedColumn('identity', { name: 'id_historial' })
  idHistorial: number;

  @Column({ name: 'id_cliente', type: 'integer' })
  idCliente: number;

  @Column({ type: 'date', default: () => 'CURRENT_DATE' })
  fecha: string;

  @Column({ name: 'tipo_evento', type: 'text' })
  tipoEvento: string;

  @Column({ type: 'text' })
  descripcion: string;

  /** Módulo que originó el evento: CRM, E-Commerce, Postventa o Logística. */
  @Column({ type: 'text', nullable: true })
  origen: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística' | null;

  /** Pedido/reclamo/guía de origen, para agrupar por compra. */
  @Column({ name: 'origen_id', type: 'text', nullable: true })
  origenId: string | null;
}
