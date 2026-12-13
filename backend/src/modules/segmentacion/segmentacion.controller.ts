import { Controller, Get, Post } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import {
  ClientePromedio,
  SegmentacionService,
  SegmentoCliente,
} from './segmentacion.service';

/** Segmentos, cliente promedio y recálculo manual (tareas 2D.3–2D.6). */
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

  @Roles('agente')
  @Post('recalcular')
  recalcular(): Promise<{ clientes: number; fecha: string }> {
    return this.segmentacion.recalcular();
  }
}
