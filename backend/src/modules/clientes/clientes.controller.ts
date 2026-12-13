import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import type { AuthenticatedUser } from '../../auth/auth.types';
import type { ClienteMaestro } from '../../common/ports/maestro.port';
import { ClienteEstadoService } from './cliente-estado.service';
import { ClientesService, type ClienteCreado } from './clientes.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { MaestrosService } from './maestros.service';

/** Consulta del maestro de clientes y alta desde el CRM. */
@Controller('clientes')
export class ClientesController {
  constructor(
    private readonly maestrosService: MaestrosService,
    private readonly clientesService: ClientesService,
    private readonly clienteEstado: ClienteEstadoService,
  ) {}

  @Roles('agente')
  @Post()
  create(@Body() dto: CreateClienteDto): Promise<ClienteCreado> {
    return this.clientesService.create(dto);
  }

  @Get()
  findAll(): Promise<ClienteMaestro[]> {
    return this.maestrosService.findAllClientes();
  }

  @Get('rut/:rut')
  findByRut(@Param('rut') rut: string): Promise<ClienteMaestro> {
    return this.maestrosService.findClienteByRut(rut);
  }

  @Roles('agente', 'consulta', 'cliente')
  @Get(':id/estado')
  findEstado(@Param('id', ParseIntPipe) id: number) {
    return this.clienteEstado.getEstado(id);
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
