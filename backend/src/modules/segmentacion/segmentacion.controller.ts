import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles, RolesCrm } from '../../auth/roles.decorator';
import { UpdateParametrosDto } from './dto/parametros-potencial.dto';
import {
  ClientePromedio,
  ParametrosRespuesta,
  PreviewParametros,
  ResultadoParametros,
  SegmentacionService,
  SegmentoCliente,
} from './segmentacion.service';

const ROLES_MODELO = ['crm_analista', 'crm_admin', 'administrador'];

/** Segmentos, cliente promedio, modelo de potencial y recálculo (2D.3–2D.6). */
@Controller('segmentacion')
export class SegmentacionController {
  constructor(private readonly segmentacion: SegmentacionService) {}

  @Roles('agente', 'consulta')
  @Get('clientes')
  findSegmentos(): Promise<SegmentoCliente[]> {
    return this.segmentacion.findSegmentos();
  }

  @Roles('agente', 'consulta')
  @Get('cliente-promedio')
  getClientePromedio(): Promise<ClientePromedio> {
    return this.segmentacion.getClientePromedio();
  }

  @Roles('agente', 'consulta')
  @Get('parametros')
  getParametros(): Promise<ParametrosRespuesta> {
    return this.segmentacion.getParametros();
  }

  @Roles('agente', 'consulta')
  @RolesCrm(...ROLES_MODELO)
  @Post('parametros/preview')
  previsualizar(
    @Body() dto: UpdateParametrosDto,
  ): Promise<PreviewParametros> {
    return this.segmentacion.previsualizarParametros(dto);
  }

  @Roles('agente', 'consulta')
  @RolesCrm(...ROLES_MODELO)
  @Patch('parametros')
  actualizar(
    @Body() dto: UpdateParametrosDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ResultadoParametros> {
    const responsable = user.employeeId
      ? `Empleado #${user.employeeId}`
      : user.username;
    return this.segmentacion.actualizarParametros(dto, responsable);
  }

  @Roles('agente')
  @Post('recalcular')
  recalcular(): Promise<{ clientes: number; fecha: string }> {
    return this.segmentacion.recalcular();
  }
}
