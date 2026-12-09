import { IsNotEmpty, IsString } from 'class-validator';

/** Credenciales de cliente que el CRM valida localmente contra `crm.cliente_credencial`. */
export class ClientLoginDto {
  @IsString()
  @IsNotEmpty()
  usuario: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
