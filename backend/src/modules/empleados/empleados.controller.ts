import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { isAdminUser } from '../../auth/roles';
import { Roles } from '../../auth/roles.decorator';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { MaestrosService } from '../clientes/maestros.service';
import { CrearEjecutivoService, type EjecutivoCreado } from './crear-ejecutivo.service';
import { CreateEjecutivoDto } from './dto/create-ejecutivo.dto';
import { UpdatePerfilDto } from './dto/update-perfil.dto';
import { EmpleadosService } from './empleados.service';

/** Ejecutivos vigentes y asignación de perfiles internos/externos. */
@Controller('empleados')
export class EmpleadosController {
  constructor(
    private readonly empleados: EmpleadosService,
    private readonly maestros: MaestrosService,
    private readonly crearEjecutivoService: CrearEjecutivoService,
  ) {}

  /** Crea el usuario CRM_EJECUTIVO en RRHH y guarda su perfil interno/externo. */
  @Roles('agente')
  @Post()
  crearEjecutivo(
    @Body() dto: CreateEjecutivoDto,
    @Headers('authorization') authorization: string | undefined,
    @Req() request: Request & { user?: AuthenticatedUser },
  ): Promise<EjecutivoCreado> {
    this.assertAdmin(request.user);
    return this.crearEjecutivoService.crear(dto, authorization);
  }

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
