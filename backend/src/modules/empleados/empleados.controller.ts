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
import { UpdatePerfilDto } from './dto/update-perfil.dto';
import { EmpleadosService } from './empleados.service';

/** Asignación de perfiles internos/externos: solo Administrador o CRM_ADMIN. */
@Controller('empleados')
export class EmpleadosController {
  constructor(private readonly empleados: EmpleadosService) {}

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
