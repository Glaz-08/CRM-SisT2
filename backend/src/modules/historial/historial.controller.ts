import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { ListHistorialQueryDto } from './dto/list-historial-query.dto';
import { HistorialPagina, HistorialService } from './historial.service';

/** Consulta del historial global y por cliente. */
@Controller('historial')
export class HistorialController {
  constructor(private readonly historialService: HistorialService) {}

  @Get()
  findAll(
    @Query() filtros: ListHistorialQueryDto,
  ): Promise<HistorialPagina> {
    return this.historialService.findAll(filtros);
  }

  @Roles('agente', 'consulta', 'cliente')
  @Get('cliente/:idCliente')
  findByCliente(
    @Param('idCliente', ParseIntPipe) idCliente: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query() filtros: ListHistorialQueryDto,
  ): Promise<HistorialPagina> {
    if (user?.tipo === 'cliente' && user.idCliente !== idCliente) {
      throw new ForbiddenException(
        'Cliente solo puede ver su propio historial',
      );
    }
    return this.historialService.findByCliente(idCliente, filtros);
  }
}
