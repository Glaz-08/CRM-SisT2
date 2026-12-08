import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IntegrationApiKeyGuard } from '../../auth/integration-api-key.guard';
import { Public } from '../../auth/public.decorator';
import { EventEnvelopeDto } from '../../common/contracts/events/event-envelope.dto';
import { IntegracionService } from './integracion.service';

/** Recibe payloads de otros grupos y responde 202 tras validarlos. */
@Public()
@Controller('events')
@UseGuards(IntegrationApiKeyGuard)
export class IntegracionController {
  constructor(private readonly integracionService: IntegracionService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  ingest(
    @Body() event: EventEnvelopeDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.integracionService.ingest(event, idempotencyKey);
  }
}
