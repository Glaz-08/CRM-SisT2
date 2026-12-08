import { IsNotEmpty, IsString } from 'class-validator';

/** Credenciales de cliente que se reenvían al validador externo. */
export class ClientLoginDto {
  @IsString()
  @IsNotEmpty()
  usuario: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
