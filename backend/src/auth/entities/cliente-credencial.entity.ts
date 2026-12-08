import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Credenciales de clientes del CRM. El cliente canónico vive en `master.cliente`. */
@Entity({ name: 'cliente_credencial' })
export class ClienteCredencial {
  @PrimaryColumn({ name: 'id_cliente', type: 'integer' })
  idCliente!: number;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'activo', type: 'boolean', default: true })
  activo!: boolean;
}
