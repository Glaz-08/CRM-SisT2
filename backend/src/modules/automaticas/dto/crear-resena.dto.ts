import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** Calificación de un pedido: la calificación va de 0 a 5 en pasos de 0,5. */
export class CrearResenaDto {
  @Type(() => Number)
  @IsInt()
  idEncuesta: number;

  @IsIn([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
  calificacion: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comentario?: string;
}
