import { IsIn } from 'class-validator';

export class UpdatePerfilDto {
  @IsIn(['interno', 'externo'])
  tipo: 'interno' | 'externo';
}
