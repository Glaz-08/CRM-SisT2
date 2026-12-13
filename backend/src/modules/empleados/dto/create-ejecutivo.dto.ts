import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

/** Alta de un ejecutivo CRM: crea el usuario en RRHH con rol CRM_EJECUTIVO. */
export class CreateEjecutivoDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  apellido: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  rut: string;

  @Trim()
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;

  @IsIn(['interno', 'externo'])
  tipo: 'interno' | 'externo';
}
