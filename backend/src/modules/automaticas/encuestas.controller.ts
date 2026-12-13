import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { ResponderEncuestaDto } from './dto/responder-encuesta.dto';
import {
  EncuestaPendiente,
  EncuestasService,
  RespuestaEncuesta,
} from './encuestas.service';

/** Encuestas del cliente autenticado (tarea 2C.6). */
@Controller('encuestas')
export class EncuestasController {
  constructor(private readonly encuestas: EncuestasService) {}

  @Roles('cliente')
  @Get('pendientes')
  findPendientes(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EncuestaPendiente[]> {
    return this.encuestas.findPendientes(user.idCliente ?? user.id);
  }

  @Roles('cliente')
  @Post(':id/responder')
  responder(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResponderEncuestaDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RespuestaEncuesta> {
    return this.encuestas.responder(user.idCliente ?? user.id, id, dto);
  }
}
