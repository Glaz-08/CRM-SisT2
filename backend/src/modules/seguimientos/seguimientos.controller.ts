import {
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
import { Roles } from '../../auth/roles.decorator';
import { CreateSeguimientoDto } from './dto/create-seguimiento.dto';
import { ListSeguimientosQueryDto } from './dto/list-seguimientos-query.dto';
import { UpdateSeguimientoEstadoDto } from './dto/update-seguimiento-estado.dto';
import { Seguimiento } from './entities/seguimiento.entity';
import { SeguimientosService } from './seguimientos.service';

/** Endpoints REST para crear, listar y actualizar seguimientos. */
@Controller('seguimientos')
export class SeguimientosController {
  constructor(private readonly seguimientosService: SeguimientosService) {}

  @Roles('agente')
  @Familia('B')
  @Post()
  create(@Body() dto: CreateSeguimientoDto): Promise<Seguimiento> {
    return this.seguimientosService.create(dto);
  }

  @Get()
  findAll(@Query() query: ListSeguimientosQueryDto): Promise<Seguimiento[]> {
    return this.seguimientosService.findAll(query);
  }

  @Get(':id/historial')
  findHistorial(@Param('id', ParseIntPipe) id: number) {
    return this.seguimientosService.findHistorial(id);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<Seguimiento> {
    return this.seguimientosService.findOne(id);
  }

  @Roles('agente')
  @Patch(':id/estado')
  updateEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSeguimientoEstadoDto,
    @Req() request: Request & { user?: AuthenticatedUser },
  ): Promise<Seguimiento> {
    const responsable = request.user?.employeeId
      ? String(request.user.employeeId)
      : 'Sistema';
    return this.seguimientosService.updateEstado(id, dto, responsable);
  }
}
