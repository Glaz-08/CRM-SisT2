import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Contrato del validador que consume E-Commerce. Acepta email, RUT o id. */
export class ValidarCredencialDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  usuario!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  origen?: string;
}
