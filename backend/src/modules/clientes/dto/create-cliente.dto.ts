import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

/** Alta de un cliente desde el CRM; la clave habilita su login de E-Commerce. */
export class CreateClienteDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idTipoCliente: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  rut: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  nombre: string;

  @Trim()
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password: string;
}
