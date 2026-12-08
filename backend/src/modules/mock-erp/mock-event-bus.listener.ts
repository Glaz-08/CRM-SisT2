import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { CrmEvents } from '../../common/events/crm.events';
import { MockEventStoreService } from './mock-event-store.service';

/**
 * Espejo del bus interno en los mocks de demo.
 * Evita que el CRM se llame por HTTP a sí mismo cuando EVENT_DELIVERY_MODE=nest.
 */
@Injectable()
export class MockEventBusListener {
  constructor(private readonly store: MockEventStoreService) {}

  @OnEvent(CrmEvents.SEGUIMIENTO_CREADO)
  onSeguimientoCreado(event: EventEnvelope): void {
    this.store.record('facturacion', event);
  }

  @OnEvent(CrmEvents.CLIENTE_ACTUALIZADO)
  onClienteActualizado(event: EventEnvelope): void {
    this.store.record('inventario', event);
  }
}
