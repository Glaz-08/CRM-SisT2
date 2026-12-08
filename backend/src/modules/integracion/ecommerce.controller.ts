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
import { EcommercePedidoDto } from '../../common/contracts/events/ecommerce-pedido.dto';
import { IntegracionService } from './integracion.service';

/** Adaptador del contrato que E-Commerce ya envía; no cambia su payload. */
@Public()
@Controller('integraciones/ecommerce')
@UseGuards(IntegrationApiKeyGuard)
export class EcommerceIntegracionController {
  constructor(private readonly integracionService: IntegracionService) {}

  @Post('pedidos')
  @HttpCode(HttpStatus.ACCEPTED)
  createPedido(
    @Body() dto: EcommercePedidoDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.integracionService.ingestEcommercePedido(dto, idempotencyKey);
  }
}
