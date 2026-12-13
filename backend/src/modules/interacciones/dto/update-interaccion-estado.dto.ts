import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** Payload para cambiar el estado de una interacción por ID del catálogo. */
export class UpdateInteraccionEstadoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEstado: number;
}
