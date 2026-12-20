import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import type { ModoUmbral } from '../segmentacion.logic';

/**
 * Cambio parcial del modelo de potencial. Las reglas acopladas (suma de pesos,
 * alto > bajo, alto > medio) las valida el servicio.
 */
export class UpdateParametrosDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pesoPoderAdquisitivo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pesoSatisfaccion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pesoFrecuencia?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pesoVolumen?: number;

  /** Peso de las reseñas dentro de la satisfacción (independiente de los pesos). */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  pesoCalificacionSatisfaccion?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  vigenciaActivo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  vigenciaNuevo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  vigenciaInactivo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  vigenciaSinCompras?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  diasClienteNuevo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  diasUmbralInactividad?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minOrdenesRecurrente?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralTicketBajo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralTicketAlto?: number;

  @IsOptional()
  @IsIn(['FIJO', 'PERCENTIL'])
  modoUmbralTicket?: ModoUmbral;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralVolumenBajo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralVolumenAlto?: number;

  @IsOptional()
  @IsIn(['FIJO', 'PERCENTIL'])
  modoUmbralVolumen?: ModoUmbral;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralFrecuenciaBaja?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  umbralFrecuenciaAlta?: number;

  @IsOptional()
  @IsIn(['FIJO', 'PERCENTIL'])
  modoUmbralFrecuencia?: ModoUmbral;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxReclamosMuySatisfecho?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxHorasResolucionSatisfecho?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1)
  maxTasaAtrasoSatisfecho?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  umbralPotencialMedio?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  umbralPotencialAlto?: number;

  @IsOptional()
  @IsBoolean()
  bloqueoInsatisfecho?: boolean;
}
