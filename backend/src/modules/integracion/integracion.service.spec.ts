import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import { EventEnvelopeDto } from '../../common/contracts/events/event-envelope.dto';
import { HistorialService } from '../historial/historial.service';
import { IntegracionService } from './integracion.service';
import { EventLogService } from './event-log.service';

function makeService(result: unknown[] = [{}]) {
  const query: jest.Mock = jest.fn().mockResolvedValue(result);
  const emitAsync: jest.Mock = jest.fn().mockResolvedValue(undefined);
  const record: jest.Mock = jest.fn();
  const registrar: jest.Mock = jest.fn().mockResolvedValue({});
  const transaction: jest.Mock = jest.fn((callback: (m: unknown) => unknown) =>
    Promise.resolve(callback({ query })),
  );
  const service = new IntegracionService(
    { emitAsync } as unknown as EventEmitter2,
    { record } as unknown as EventLogService,
    { registrar } as unknown as HistorialService,
    { transaction } as unknown as DataSource,
  );
  return { service, query, emitAsync, record, registrar };
}

const clienteActualizado = {
  source: 'postventa',
  type: 'cliente.actualizado',
  occurredAt: '2026-10-25T10:00:00.000Z',
  payload: {
    idCliente: 1,
    rut: '11.111.111-1',
    camposActualizados: { email: 'nuevo@demo.cl' },
  },
} as EventEnvelopeDto;

describe('IntegracionService', () => {
  it('escribe el historial con la fecha del evento, no la de hoy', async () => {
    const { service, registrar, emitAsync, record } = makeService();

    const result = await service.ingest(clienteActualizado, 'evento-1');

    expect(result).toMatchObject({
      accepted: true,
      eventId: 'evento-1',
      type: 'cliente.actualizado',
    });
    expect(registrar).toHaveBeenCalledWith(
      {
        idCliente: 1,
        fecha: '2026-10-25',
        tipoEvento: 'cliente_actualizado',
        descripcion:
          'Actualización de datos del cliente (email); RUT 11.111.111-1',
      },
      expect.anything(),
    );
    expect(emitAsync).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('ignora un evento repetido por su clave de idempotencia', async () => {
    const { service, query, emitAsync, registrar } = makeService();
    query.mockResolvedValueOnce([{}]).mockResolvedValue([]);

    const first = await service.ingest(clienteActualizado, 'misma-clave');
    emitAsync.mockClear();
    registrar.mockClear();
    const second = await service.ingest(clienteActualizado, 'misma-clave');

    expect(first.duplicate).toBeUndefined();
    expect(second).toMatchObject({ accepted: true, duplicate: true });
    expect(emitAsync).not.toHaveBeenCalled();
    expect(registrar).not.toHaveBeenCalled();
  });

  it('rechaza un tipo que no es de ingesta', async () => {
    const { service } = makeService();
    const dto = {
      source: 'crm',
      type: 'seguimiento.creado',
      payload: {},
    } as EventEnvelopeDto;

    await expect(service.ingest(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rechaza payloads con campos no declarados', async () => {
    const { service } = makeService();
    const dto = {
      source: 'postventa',
      type: 'cliente.actualizado',
      payload: { idCliente: 1, extra: 'no permitido' },
    } as EventEnvelopeDto;

    await expect(service.ingest(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('recorta la clave de idempotencia y registra el pedido en el historial', async () => {
    const { service, emitAsync, registrar } = makeService();
    const dto = {
      source: 'ventas',
      type: 'pedido.creado',
      payload: { idPedido: 9, idCliente: 1, fecha: '2026-12-07' },
    } as EventEnvelopeDto;

    const result = await service.ingest(dto, '  clave-9  ');

    expect(result.eventId).toBe('clave-9');
    expect(emitAsync).toHaveBeenCalledWith(
      'pedido.creado',
      expect.objectContaining({ id: 'clave-9', version: '1.0' }),
    );
    expect(registrar).toHaveBeenCalledWith(
      {
        idCliente: 1,
        fecha: '2026-12-07',
        tipoEvento: 'pedido_creado',
        descripcion: 'Pedido #9 recibido desde ventas',
      },
      expect.anything(),
    );
  });

  it('incluye el total del pedido en la descripción del historial', async () => {
    const { service, registrar } = makeService();

    await service.ingest({
      source: 'ecommerce',
      type: 'pedido.creado',
      payload: {
        idPedido: 99,
        idCliente: 5,
        fecha: '2026-12-09',
        total: 19990,
      },
    });

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        idCliente: 5,
        tipoEvento: 'pedido_creado',
        descripcion: 'Pedido #99 recibido desde ecommerce; total $19.990',
      }),
      expect.anything(),
    );
  });

  it('registra el reclamo de postventa en el historial del cliente', async () => {
    const { service, registrar, emitAsync } = makeService();

    await service.ingest({
      source: 'postventa',
      type: 'reclamo.creado',
      payload: {
        idReclamo: 100001,
        idCliente: 3,
        fecha: '2026-12-08',
        motivo: 'Pieza faltante',
      },
    });

    expect(registrar).toHaveBeenCalledWith(
      {
        idCliente: 3,
        fecha: '2026-12-08',
        tipoEvento: 'reclamo_creado',
        descripcion: 'Reclamo #100001 recibido desde postventa: Pieza faltante',
      },
      expect.anything(),
    );
    expect(emitAsync).toHaveBeenCalledWith(
      'reclamo.creado',
      expect.objectContaining({ source: 'postventa' }),
    );
  });

  it('no escribe historial de un pedido duplicado', async () => {
    const { service, registrar } = makeService([]);

    const result = await service.ingest(
      {
        source: 'ecommerce',
        type: 'pedido.creado',
        payload: { idPedido: 9, idCliente: 1, fecha: '2026-12-07' },
      },
      'lesgo-order-1-k9',
    );

    expect(result).toMatchObject({ duplicate: true });
    expect(registrar).not.toHaveBeenCalled();
  });

  it('convierte el pedido de E-Commerce al contrato pedido.creado', async () => {
    const { service, emitAsync } = makeService();
    const pedido = {
      version: 1,
      id_pedido: 99,
      cliente: {
        id_cliente: 5,
        nombre: 'Cliente',
        email: 'c@demo.cl',
        rut: '11.111.111-1',
      },
      envio: {
        direccion_entrega: 'Calle 1',
        comuna_entrega: 'Santiago',
        ciudad_entrega: 'Santiago',
        telefono_contacto: '912345678',
      },
      metodo_pago: 'tarjeta',
      monto_total: 19990,
      estado: 'Pendiente',
      items: [{ id_producto: 1, cantidad: 1, precio_unitario: 19990 }],
      productos: [
        { id_producto: 1, nombre: 'Set', codigo: 'SET-1', imagen: null },
      ],
    } as unknown as import('../../common/contracts/events/ecommerce-pedido.dto').EcommercePedidoDto;

    await service.ingestEcommercePedido(pedido, 'lesgo-order-5-k1');

    const calls = emitAsync.mock.calls as Array<[string, unknown]>;
    const emitted = calls[0][1] as {
      id: string;
      source: string;
      type: string;
      payload: Record<string, unknown>;
    };
    expect(calls[0][0]).toBe('pedido.creado');
    expect(emitted).toMatchObject({
      id: 'lesgo-order-5-k1',
      source: 'ecommerce',
      type: 'pedido.creado',
      payload: { idPedido: 99, idCliente: 5, total: 19990 },
    });
  });

  it('registra la descripción sin campos actualizados', async () => {
    const { service, registrar } = makeService();
    const dto = {
      source: 'postventa',
      type: 'cliente.actualizado',
      payload: { idCliente: 1, rut: '11.111.111-1' },
    } as EventEnvelopeDto;

    await service.ingest(dto);

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        descripcion: 'Evento cliente.actualizado recibido; RUT 11.111.111-1',
      }),
      expect.anything(),
    );
  });

  it('omite el RUT cuando el evento no lo trae', async () => {
    const { service, registrar } = makeService();
    const dto = {
      source: 'postventa',
      type: 'cliente.actualizado',
      payload: { idCliente: 1 },
    } as EventEnvelopeDto;

    await service.ingest(dto);

    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        descripcion: 'Evento cliente.actualizado recibido',
      }),
      expect.anything(),
    );
  });
});
