import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Credenciales de clientes del CRM. La tabla real (`crm.cliente_credencial`)
 * está indexada por el correo del cliente; el `id_cliente` canónico vive en
 * `master.cliente` y se resuelve por correo.
 */
@Entity({ name: 'cliente_credencial' })
export class ClienteCredencial {
  @PrimaryColumn({ name: 'email', type: 'text' })
  email!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'activo', type: 'boolean', default: true })
  activo!: boolean;
}
