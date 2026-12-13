import { Type } from 'class-transformer';
import {
  IsDateOnly,
  IsNotPastDate,
} from '../../../common/validation/date-only.validator';
import { Trim } from '../../../common/validation/trim.decorator';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Payload para registrar una interacción.
 * `idEmpleado` es opcional: si hay JWT de RRHH, el controlador lo sobrescribe
 * con `employeeId` del token.
 */
export class CreateInteraccionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCliente: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEmpleado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEmpleadoAsignado?: number;

  @IsDateOnly()
  @IsNotPastDate()
  fecha: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCanal: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  idTipo: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idResultado?: number;

  @IsOptional()
  @IsIn(['pedido', 'reclamo', 'guia'])
  origenTipo?: 'pedido' | 'reclamo' | 'guia';

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  origenId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  detalle: string;
}
