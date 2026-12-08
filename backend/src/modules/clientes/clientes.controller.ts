import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import type { AuthenticatedUser } from '../../auth/auth.types';
import type { ClienteMaestro } from '../../common/ports/maestro.port';
import { MaestrosService } from './maestros.service';

/** Consulta de solo lectura del maestro de clientes configurado. */
@Controller('clientes')
export class ClientesController {
  constructor(private readonly maestrosService: MaestrosService) {}

  @Get()
  findAll(): Promise<ClienteMaestro[]> {
    return this.maestrosService.findAllClientes();
  }

  @Get('rut/:rut')
  findByRut(@Param('rut') rut: string): Promise<ClienteMaestro> {
    return this.maestrosService.findClienteByRut(rut);
  }

  @Roles('agente', 'consulta', 'cliente')
  @Get(':id')
  findById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ClienteMaestro> {
    if (user?.tipo === 'cliente' && user.idCliente !== id) {
      throw new ForbiddenException('Cliente solo puede consultar su propio id');
    }
    return this.maestrosService.findClienteById(id);
  }
}
