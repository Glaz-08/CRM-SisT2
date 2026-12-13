import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { Familia } from '../../auth/familia.decorator';
import { Roles } from '../../auth/roles.decorator';
import { CreateInteraccionDto } from './dto/create-interaccion.dto';
import { ListInteraccionesQueryDto } from './dto/list-interacciones-query.dto';
import { Interaccion } from './entities/interaccion.entity';
import { InteraccionesService } from './interacciones.service';

/** Endpoints REST para registrar y consultar interacciones. */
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

  @Get()
  findAll(@Query() query: ListInteraccionesQueryDto): Promise<Interaccion[]> {
    return this.interaccionesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Interaccion> {
    return this.interaccionesService.findOne(id);
  }
}
