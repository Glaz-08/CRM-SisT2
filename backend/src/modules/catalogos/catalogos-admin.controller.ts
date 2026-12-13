import {
  Body,
  Controller,
  ForbiddenException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { isAdminUser } from '../../auth/roles';
import { Roles } from '../../auth/roles.decorator';
import { CatalogosAdminService } from './catalogos-admin.service';
import {
  CreateAccionDto,
  CreateCanalDto,
  CreateEstadoDto,
  CreateResultadoDto,
  CreateTipoDto,
  UpdateAccionDto,
  UpdateCanalDto,
  UpdateEstadoDto,
  UpdateResultadoDto,
  UpdateTipoDto,
} from './dto/catalogo-admin.dto';

/** Mantenimiento de catálogos: solo Administrador o CRM_ADMIN. */
@Controller('catalogos')
export class CatalogosAdminController {
  constructor(private readonly catalogos: CatalogosAdminService) {}

  @Roles('agente')
  @Post('canales')
  crearCanal(
    @Body() dto: CreateCanalDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.crearCanal(dto);
  }

  @Roles('agente')
  @Patch('canales/:id')
  actualizarCanal(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCanalDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.actualizarCanal(id, dto);
  }

  @Roles('agente')
  @Post('tipos')
  crearTipo(
    @Body() dto: CreateTipoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.crearTipo(dto);
  }

  @Roles('agente')
  @Patch('tipos/:id')
  actualizarTipo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTipoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.actualizarTipo(id, dto);
  }

  @Roles('agente')
  @Post('resultados')
  crearResultado(
    @Body() dto: CreateResultadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.crearResultado(dto);
  }

  @Roles('agente')
  @Patch('resultados/:id')
  actualizarResultado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResultadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.actualizarResultado(id, dto);
  }

  @Roles('agente')
  @Post('acciones')
  crearAccion(
    @Body() dto: CreateAccionDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.crearAccion(dto);
  }

  @Roles('agente')
  @Patch('acciones/:id')
  actualizarAccion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAccionDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.actualizarAccion(id, dto);
  }

  @Roles('agente')
  @Post('estados')
  crearEstado(
    @Body() dto: CreateEstadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.crearEstado(dto);
  }

  @Roles('agente')
  @Patch('estados/:id')
  actualizarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateEstadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ) {
    this.assertAdmin(request.user);
    return this.catalogos.actualizarEstado(id, dto);
  }

  private assertAdmin(user?: AuthenticatedUser): void {
    if (!user || !isAdminUser(user)) {
      throw new ForbiddenException(
        'Solo un Administrador o CRM_ADMIN puede mantener catálogos',
      );
    }
  }
}
