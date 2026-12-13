import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { ClienteActualizadoPayloadDto } from '../../common/contracts/events/cliente-actualizado.payload.dto';
import { EcommercePedidoDto } from '../../common/contracts/events/ecommerce-pedido.dto';
import { EVENT_DTO_BY_TYPE } from '../../common/contracts/events/event-dto.registry';
import {
  EventEnvelope,
  EventEnvelopeDto,
} from '../../common/contracts/events/event-envelope.dto';
import { CrmEvents } from '../../common/events/crm.events';
import {
  isDateOnly,
  todayInTimeZone,
} from '../../common/validation/date-only.validator';
import { HistorialService } from '../historial/historial.service';
import { EventLogService } from './event-log.service';

/**
 * Punto de entrada de eventos de otros módulos.
 * Valida el sobre y el payload con el DTO específico, guarda el id de idempotencia
 * y el historial en la misma transacción, y solo después publica en el bus interno.
 */
@Injectable()
export class IntegracionService {
  private readonly logger = new Logger(IntegracionService.name);

  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly eventLog: EventLogService,
    private readonly historialService: HistorialService,
    private readonly dataSource: DataSource,
  ) {}

  /** Acepta un evento inbound y devuelve el id normalizado para correlación. */
  async ingest(dto: EventEnvelopeDto, idempotencyKey?: string) {
    const payloadClass = EVENT_DTO_BY_TYPE[dto.type];

    if (!payloadClass) {
      throw new BadRequestException(
        `El evento ${dto.type} no está habilitado para ingesta en el CRM`,
      );
    }

    const payload = plainToInstance(payloadClass, dto.payload);
    const errors = await validate(payload, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    if (errors.length > 0) {
      const details = errors.flatMap((error) =>
        Object.values(error.constraints ?? {}),
      );
      throw new BadRequestException({
        message: 'Payload de evento inválido',
        errors: details,
      });
    }

    const event: EventEnvelope = {
      id: idempotencyKey?.trim() || dto.id || randomUUID(),
      source: dto.source,
      type: dto.type,
      occurredAt: dto.occurredAt ?? new Date().toISOString(),
      version: dto.version ?? '1.0',
      payload: instanceToPlain(payload) as Record<string, unknown>,
    };

    const firstTime = await this.persistIfNew(event);

    if (!firstTime) {
      this.logger.warn(`Evento duplicado ignorado: ${event.id}`);
      return {
        accepted: true,
        eventId: event.id,
        type: event.type,
        duplicate: true,
      };
    }

    await this.eventEmitter.emitAsync(event.type, event);
    await this.eventEmitter.emitAsync(CrmEvents.PAYLOAD_RECEIVED, event);
    this.eventLog.record(event);

    this.logger.log(
      `Evento ${event.type} aceptado desde ${event.source} (${event.id})`,
    );

    return { accepted: true, eventId: event.id, type: event.type };
  }

  /** Traduce el pedido de E-Commerce al sobre que el CRM ya conoce. */
  async ingestEcommercePedido(
    dto: EcommercePedidoDto,
    idempotencyKey?: string,
  ) {
    return this.ingest(
      {
        source: 'ecommerce',
        type: 'pedido.creado',
        payload: {
          idPedido: dto.id_pedido,
          idCliente: dto.cliente.id_cliente,
          fecha: todayInTimeZone(),
          total: dto.monto_total,
        },
      },
      idempotencyKey,
    );
  }

  /**
   * Inserta el id de idempotencia y el historial de cliente en una sola transacción.
   * `ON CONFLICT DO NOTHING` devuelve cero filas cuando el evento ya se procesó.
   */
  private async persistIfNew(event: EventEnvelope): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const inserted = (await manager.query(
        `INSERT INTO crm.evento_procesado (id_evento, tipo_evento)
         VALUES ($1, $2) ON CONFLICT (id_evento) DO NOTHING RETURNING 1`,
        [event.id, event.type],
      )) as unknown;

      if (!Array.isArray(inserted) || inserted.length === 0) {
        return false;
      }

      if (event.type === 'cliente.actualizado') {
        const payload =
          event.payload as unknown as ClienteActualizadoPayloadDto;
        const fecha = isDateOnly(event.occurredAt.slice(0, 10))
          ? event.occurredAt.slice(0, 10)
          : todayInTimeZone();
        const campos = payload.camposActualizados
          ? Object.keys(payload.camposActualizados).join(', ')
          : '';

        await this.historialService.registrar(
          {
            idCliente: payload.idCliente,
            fecha,
            tipoEvento: 'cliente_actualizado',
            origen:
              event.source === 'ecommerce' || event.source === 'ventas'
                ? 'E-Commerce'
                : event.source === 'postventa'
                  ? 'Postventa'
                  : 'CRM',
            origenId: payload.rut ?? null,
            descripcion: campos
              ? `Actualización de datos del cliente (${campos})${
                  payload.rut ? `; RUT ${payload.rut}` : ''
                }`
              : `Evento cliente.actualizado recibido${
                  payload.rut ? `; RUT ${payload.rut}` : ''
                }`,
          },
          manager,
        );
      }

      return true;
    });
  }
}
