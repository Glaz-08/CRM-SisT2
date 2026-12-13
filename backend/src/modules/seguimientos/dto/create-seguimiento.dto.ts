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

/** Payload para programar un seguimiento; la fecha debe ser hoy o futura. */
export class CreateSeguimientoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idInteraccion: number;

  @IsDateOnly()
  @IsNotPastDate()
  fechaProgramada: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  accionRequerida: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idAccion?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  detalleAccion?: string;

  @IsOptional()
  @IsIn(['baja', 'media', 'alta'])
  prioridad?: 'baja' | 'media' | 'alta';

  @IsOptional()
  @IsDateOnly()
  fechaVencimiento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEmpleadoAsignado?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idInteraccionOrigen?: number;
}
