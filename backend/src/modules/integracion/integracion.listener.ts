import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { CrmEvents } from '../../common/events/crm.events';
import { InteraccionesAutomaticasService } from '../automaticas/interacciones-automaticas.service';

/** Listeners de integración: eventos recibidos y creación de interacciones 2B.2. */
@Injectable()
export class IntegracionListener {
  private readonly logger = new Logger(IntegracionListener.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly automaticas: InteraccionesAutomaticasService,
  ) {}

  @OnEvent(CrmEvents.PAYLOAD_RECEIVED)
  handlePayloadReceived(event: EventEnvelope): void {
    this.logger.log(
      `crm.payload.received type=${event.type} eventId=${event.id} source=${event.source}`,
    );
  }

  @OnEvent(CrmEvents.PEDIDO_CREADO)
  async handlePedidoCreado(event: EventEnvelope): Promise<void> {
    await this.registrar(event);
  }

  @OnEvent(CrmEvents.RECLAMO_CREADO)
  async handleReclamoCreado(event: EventEnvelope): Promise<void> {
    await this.registrar(event);
  }

  private async registrar(event: EventEnvelope): Promise<void> {
    try {
      const interaccion = await this.dataSource.transaction((manager) =>
        this.automaticas.registrarDesdeEvento(manager, event),
      );
      this.logger.log(
        `Evento ${event.type} (${event.id}) -> interacción ${
          interaccion?.idInteraccion ?? 'sin cambios'
        }`,
      );
    } catch (error) {
      this.logger.error(
        `No se pudo tipificar el evento ${event.type} (${event.id}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
