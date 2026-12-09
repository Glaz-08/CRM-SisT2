import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Credenciales de clientes del CRM. El cliente canónico vive en `master.cliente`. */
@Entity({ name: 'cliente_credencial' })
export class ClienteCredencial {
  @PrimaryColumn({ name: 'email', type: 'text' })
  email!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'activo', type: 'boolean', default: true })
  activo!: boolean;
}
