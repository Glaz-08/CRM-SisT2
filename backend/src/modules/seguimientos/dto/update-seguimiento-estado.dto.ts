import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

/** Payload para cambiar el estado de un seguimiento por ID del catálogo. */
export class UpdateSeguimientoEstadoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado: number;

  /** Resultado con el que se completa; dispara la siguiente regla de la cadena. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idResultado?: number;
}
