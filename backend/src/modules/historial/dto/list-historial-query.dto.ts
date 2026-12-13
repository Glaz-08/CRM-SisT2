import { Type } from 'class-transformer';
import { IsDateOnly } from '../../../common/validation/date-only.validator';
import { Trim } from '../../../common/validation/trim.decorator';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

/** Filtros tipificados del historial 360° (tarea 2C.4). */
export class ListHistorialQueryDto {
  @IsOptional()
  @IsIn(['CRM', 'E-Commerce', 'Postventa', 'Logística'])
  origen?: 'CRM' | 'E-Commerce' | 'Postventa' | 'Logística';

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  tipoEvento?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idPedido?: number;

  @IsOptional()
  @IsDateOnly()
  desde?: string;

  @IsOptional()
  @IsDateOnly()
  hasta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
