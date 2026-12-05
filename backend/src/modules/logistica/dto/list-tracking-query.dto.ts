import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

/** Filtros de GET /api/logistica/tracking. */
export class ListTrackingQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCliente?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  busqueda?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  estado?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  transportista?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(32)
  fecha?: string;
}
