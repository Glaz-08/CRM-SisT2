import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { Familia } from '../../auth/familia.decorator';
import { isAdminUser } from '../../auth/roles';
import { Roles } from '../../auth/roles.decorator';
import { AsignarInteraccionDto } from './dto/asignar-interaccion.dto';
import { CreateInteraccionDto } from './dto/create-interaccion.dto';
import { ListInteraccionesQueryDto } from './dto/list-interacciones-query.dto';
import { UpdateInteraccionEstadoDto } from './dto/update-interaccion-estado.dto';
import { Interaccion } from './entities/interaccion.entity';
import { InteraccionesService } from './interacciones.service';

/** Endpoints REST para registrar, consultar, asignar y gestionar interacciones. */
@Controller('interacciones')
export class InteraccionesController {
  constructor(private readonly interaccionesService: InteraccionesService) {}

  @Roles('agente')
  @Familia('B')
  @Post()
  create(
    @Body() dto: CreateInteraccionDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ): Promise<Interaccion> {
    const idEmpleado = request.user?.employeeId ?? dto.idEmpleado;
    if (!idEmpleado) {
      throw new BadRequestException(
        'idEmpleado es obligatorio (JWT de RRHH o body si AUTH_ENABLED=false)',
      );
    }

    return this.interaccionesService.create({
      ...dto,
      idEmpleado,
    });
  }

  @Roles('agente')
  @Patch(':id/estado')
  updateEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateInteraccionEstadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ): Promise<Interaccion> {
    return this.interaccionesService.updateEstado(
      id,
      dto,
      this.responsable(request.user),
      isAdminUser(request.user ?? { role: '', roles: [] }),
    );
  }

  @Roles('agente')
  @Patch(':id/asignacion')
  asignar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AsignarInteraccionDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ): Promise<Interaccion> {
    return this.interaccionesService.asignar(
      id,
      dto,
      this.responsable(request.user),
    );
  }

  @Get(':id/historial')
  findHistorial(@Param('id', ParseIntPipe) id: number) {
    return this.interaccionesService.findHistorial(id);
  }

  @Get()
  findAll(@Query() query: ListInteraccionesQueryDto): Promise<Interaccion[]> {
    return this.interaccionesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Interaccion> {
    return this.interaccionesService.findOne(id);
  }

  private responsable(user?: AuthenticatedUser): string {
    if (user?.employeeId) return `Empleado #${user.employeeId}`;
    return user?.username ?? 'Sistema';
  }
}
