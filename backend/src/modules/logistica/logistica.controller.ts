import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import { ListTrackingQueryDto } from './dto/list-tracking-query.dto';
import {
  LogisticaService,
  type LogisticaTrackingResponse,
} from './logistica.service';

/**
 * Proxy de solo lectura hacia Logística.
 * Contrato vecino: GET {LOGISTICA_API_URL}/tracking
 */
@Controller('logistica')
export class LogisticaController {
  constructor(private readonly logisticaService: LogisticaService) {}

  @Get('tracking')
  @Roles('agente', 'consulta')
  getTracking(
    @Query() query: ListTrackingQueryDto,
  ): Promise<LogisticaTrackingResponse> {
    return this.logisticaService.getTracking(query);
  }
}
