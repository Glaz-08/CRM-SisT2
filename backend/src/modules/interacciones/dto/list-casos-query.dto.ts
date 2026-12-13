import { Type } from 'class-transformer';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
import { Trim } from '../../../common/validation/trim.decorator';
import { IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

/** Filtros de la lista de casos de un cliente (tarea 2C.5). */
export class ListCasosQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idTipo?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  estado?: string;

  @IsOptional()
  @IsDateOnly()
  desde?: string;

  @IsOptional()
  @IsDateOnly()
  hasta?: string;
}
