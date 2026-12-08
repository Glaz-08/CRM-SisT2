import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { CrmEvents } from '../../common/events/crm.events';

/**
 * Traza de `cliente.actualizado`. La deduplicación y el historial viven en
 * `IntegracionService`, que los escribe en la misma transacción.
 */
@Injectable()
export class ClientesListener {
  private readonly logger = new Logger(ClientesListener.name);

  @OnEvent(CrmEvents.CLIENTE_ACTUALIZADO)
  handleClienteActualizado(event: EventEnvelope): void {
    const payload = event.payload as { idCliente?: number; rut?: string };
    this.logger.log(
      `cliente.actualizado idCliente=${payload.idCliente} eventId=${event.id} source=${event.source}`,
    );
  }
}
