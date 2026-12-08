import { ConfigService } from '@nestjs/config';
import type { EventEnvelope } from '../contracts/events/event-envelope.dto';
import { HttpEventPublisher } from './http-event-publisher.adapter';

const event: EventEnvelope = {
  id: 'evt-1',
  source: 'crm',
  type: 'seguimiento.creado',
  occurredAt: '2026-12-07T12:00:00.000Z',
  version: '1.0',
  payload: { idSeguimientoCrm: 1 },
};

function respond(status: number) {
  return { ok: status >= 200 && status < 300, status } as Response;
}

function publisher(values: Record<string, string> = {}) {
  const config = {
    get: (key: string, fallback?: string) =>
      values[key] ??
      (key === 'FACTURACION_WEBHOOK_URL'
        ? 'http://finanzas/eventos'
        : key === 'INVENTARIO_WEBHOOK_URL'
          ? 'http://inventario/eventos'
          : fallback),
  } as unknown as ConfigService;
  return new HttpEventPublisher(config);
}

describe('HttpEventPublisher', () => {
  afterEach(() => jest.restoreAllMocks());

  it('envía el sobre con la clave y el contenido JSON', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(202));

    await publisher({ INTEGRATION_API_KEY: 'clave' }).publish(
      event,
      'facturacion',
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://finanzas/eventos');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-API-Key']).toBe('clave');
    expect(headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toMatchObject({ id: 'evt-1' });
  });

  it('no reintenta un 4xx permanente', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(400));

    await expect(
      publisher({ EVENT_DELIVERY_RETRIES: '2' }).publish(event, 'facturacion'),
    ).rejects.toThrow('HTTP 400');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reintenta un 5xx y entrega en el segundo intento', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(respond(500))
      .mockResolvedValueOnce(respond(202));

    await publisher({ EVENT_DELIVERY_RETRIES: '1' }).publish(
      event,
      'inventario',
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe('http://inventario/eventos');
  });

  it('reintenta 408 y 429', async () => {
    for (const status of [408, 429]) {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(respond(status))
        .mockResolvedValueOnce(respond(202));

      await publisher({ EVENT_DELIVERY_RETRIES: '1' }).publish(
        event,
        'facturacion',
      );

      expect(fetchMock).toHaveBeenCalledTimes(2);
      jest.restoreAllMocks();
    }
  });

  it('agota los reintentos y falla', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(503));

    await expect(
      publisher({ EVENT_DELIVERY_RETRIES: '1' }).publish(event, 'facturacion'),
    ).rejects.toThrow('HTTP 503');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falla si no hay webhook configurado', async () => {
    const empty = publisher({
      FACTURACION_WEBHOOK_URL: '',
    });

    await expect(empty.publish(event, 'facturacion')).rejects.toThrow(
      'No hay webhook configurado',
    );
  });
});
