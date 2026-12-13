import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

/** Alta de un empleado CRM: usuario en RRHH con rol CRM_EJECUTIVO o CRM_ANALISTA. */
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

  @IsIn(['CRM_EJECUTIVO', 'CRM_ANALISTA'])
  role: 'CRM_EJECUTIVO' | 'CRM_ANALISTA';

  /** Obligatorio solo para CRM_EJECUTIVO; el analista no tiene familia. */
  @IsOptional()
  @IsIn(['interno', 'externo'])
  tipo?: 'interno' | 'externo';
}
