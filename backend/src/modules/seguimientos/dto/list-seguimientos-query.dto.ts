import { Type } from 'class-transformer';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
import { IsInt, IsOptional, Min } from 'class-validator';

/** Filtros opcionales para el listado de seguimientos. */
export class ListSeguimientosQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idInteraccion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCliente?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado?: number;

  @IsOptional()
  @IsDateOnly()
  desde?: string;

  @IsOptional()
  @IsDateOnly()
  hasta?: string;
}
