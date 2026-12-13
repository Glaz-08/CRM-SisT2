import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { CrmEvents } from '../../common/events/crm.events';
import { ClienteEstadoService } from './cliente-estado.service';

/**
 * Traza de `cliente.actualizado` y reacciona a los eventos de compra/reclamo
 * recalculando el estado del cliente (Nuevo/Activo/Inactivo/Recuperado).
 */
@Injectable()
export class ClientesListener {
  private readonly logger = new Logger(ClientesListener.name);

  constructor(private readonly clienteEstado: ClienteEstadoService) {}

  @OnEvent(CrmEvents.CLIENTE_ACTUALIZADO)
  handleClienteActualizado(event: EventEnvelope): void {
    const payload = event.payload as { idCliente?: number; rut?: string };
    this.logger.log(
      `cliente.actualizado idCliente=${payload.idCliente} eventId=${event.id} source=${event.source}`,
    );
  }

  @OnEvent(CrmEvents.PEDIDO_CREADO)
  handlePedidoCreado(event: EventEnvelope): void {
    void this.recalcularDe(event, 'pedido.creado');
  }

  @OnEvent(CrmEvents.RECLAMO_CREADO)
  handleReclamoCreado(event: EventEnvelope): void {
    void this.recalcularDe(event, 'reclamo.creado');
  }

  private recalcularDe(event: EventEnvelope, origen: string): void {
    const payload = event.payload as { idCliente?: number };
    const idCliente = Number(payload?.idCliente);
    if (!Number.isInteger(idCliente) || idCliente <= 0) return;
    this.clienteEstado
      .recalcularUno(idCliente)
      .catch((error: unknown) => {
        this.logger.warn(
          `No se pudo recalcular el estado del cliente ${idCliente} (${origen}): ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
  }
}
