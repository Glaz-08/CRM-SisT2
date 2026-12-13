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
import { CasoCliente, CasosService } from './casos.service';
import { ListCasosQueryDto } from './dto/list-casos-query.dto';

/** Casos del cliente: una interacción por cada disparador (tarea 2C.5). */
@Controller('clientes')
export class CasosController {
  constructor(private readonly casos: CasosService) {}

  @Roles('agente', 'consulta', 'cliente')
  @Get(':id/casos')
  findByCliente(
    @Param('id', ParseIntPipe) idCliente: number,
    @CurrentUser() user: AuthenticatedUser,
    @Query() filtros: ListCasosQueryDto,
  ): Promise<CasoCliente[]> {
    if (user?.tipo === 'cliente' && user.idCliente !== idCliente) {
      throw new ForbiddenException('Cliente solo puede ver sus propios casos');
    }
    return this.casos.findByCliente(idCliente, filtros);
  }
}
