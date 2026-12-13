import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** Payload para cambiar el estado de un seguimiento por ID del catálogo. */
export class UpdateSeguimientoEstadoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado: number;
}
