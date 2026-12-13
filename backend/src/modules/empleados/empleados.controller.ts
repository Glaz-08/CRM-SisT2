import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { isAdminUser } from '../../auth/roles';
import { Roles } from '../../auth/roles.decorator';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { MaestrosService } from '../clientes/maestros.service';
import { UpdatePerfilDto } from './dto/update-perfil.dto';
import { EmpleadosService } from './empleados.service';

/** Ejecutivos vigentes y asignación de perfiles internos/externos. */
@Controller('empleados')
export class EmpleadosController {
  constructor(
    private readonly empleados: EmpleadosService,
    private readonly maestros: MaestrosService,
  ) {}

  /** Ejecutivos del CRM desde la API de módulos de RRHH (para selectores). */
  @Roles('agente', 'consulta')
  @Get()
  findAllEmpleados() {
    return this.maestros.findAllEmpleados();
  }

  @Roles('agente')
  @Get('perfiles')
  findAll(@Req() request: Request & { user?: AuthenticatedUser }) {
    this.assertAdmin(request.user);
    return this.empleados.findAll();
  }

  @Roles('agente')
  @Put('perfiles/:id')
  upsert(
    @Param('id', ParseIntPipe) idEmpleado: number,
    @Body() dto: UpdatePerfilDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.empleados.upsert(idEmpleado, dto.tipo);
  }

  private assertAdmin(user?: AuthenticatedUser): void {
    if (!user || !isAdminUser(user)) {
      throw new ForbiddenException('Solo un CRM_ADMIN puede asignar perfiles');
    }
  }
}
