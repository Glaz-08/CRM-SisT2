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
import { FichaCliente, FichaClienteService } from './ficha-cliente.service';

/** Ficha 360° del cliente, agrupada por pedido (tareas 2C.3 y 2C.4). */
@Controller('clientes')
export class FichaController {
  constructor(private readonly ficha: FichaClienteService) {}

  @Roles('agente', 'consulta', 'cliente')
  @Get(':id/ficha')
  getFicha(
    @Param('id', ParseIntPipe) idCliente: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FichaCliente> {
    if (user?.tipo === 'cliente' && user.idCliente !== idCliente) {
      throw new ForbiddenException('Cliente solo puede ver su propia ficha');
    }
    return this.ficha.getFicha(idCliente);
  }
}
