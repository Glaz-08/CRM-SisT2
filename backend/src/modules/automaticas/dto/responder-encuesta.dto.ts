import { IsIn } from 'class-validator';

export class ResponderEncuestaDto {
  @IsIn(['me_llego_bien', 'no_me_llego_bien'])
  resultado: 'me_llego_bien' | 'no_me_llego_bien';
}
