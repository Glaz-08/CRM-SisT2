import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

/** Payload para asignar (o reasignar) el responsable de una interacción. */
export class AsignarInteraccionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idEmpleadoAsignado: number;
}
