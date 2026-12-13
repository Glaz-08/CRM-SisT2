import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../../common/validation/trim.decorator';

export class CreateCanalDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;
}

export class UpdateCanalDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateTipoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  idCategoria: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;
}

export class UpdateTipoDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateResultadoDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;
}

export class UpdateResultadoDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateAccionDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  plazoDias: number;

  @IsIn(['baja', 'media', 'alta'])
  prioridad: 'baja' | 'media' | 'alta';
}

export class UpdateAccionDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  plazoDias?: number;

  @IsOptional()
  @IsIn(['baja', 'media', 'alta'])
  prioridad?: 'baja' | 'media' | 'alta';

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class CreateEstadoDto {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @IsOptional()
  @IsBoolean()
  esTerminal?: boolean;
}

export class UpdateEstadoDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  codigo?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsBoolean()
  esTerminal?: boolean;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
