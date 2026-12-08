import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { Historial } from './entities/historial.entity';
import { HistorialService } from './historial.service';

/** Consulta del historial global y por cliente. */
@Controller('historial')
export class HistorialController {
  constructor(private readonly historialService: HistorialService) {}

  @Get()
  findAll(): Promise<Historial[]> {
    return this.historialService.findAll();
  }

  @Roles('agente', 'consulta', 'cliente')
  @Get('cliente/:idCliente')
  findByCliente(
    @Param('idCliente', ParseIntPipe) idCliente: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Historial[]> {
    if (user?.tipo === 'cliente' && user.idCliente !== idCliente) {
      throw new ForbiddenException(
        'Cliente solo puede ver su propio historial',
      );
    }
    return this.historialService.findByCliente(idCliente);
  }
}
