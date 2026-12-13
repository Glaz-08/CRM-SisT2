import { ConfigService } from '@nestjs/config';
import { HttpLogisticaAdapter } from './http-logistica.adapter';

const guia = {
  id: 'GD-1',
  num_seguimiento: 'CHX-1',
  estado_actual: 'ENTREGADO_CONFORME',
  fecha_emision: '2026-12-01T00:00:00.000Z',
  transportista: { nombre: 'Chilexpress' },
  ot: { cliente_nombre: 'Ana', cliente_rut: '12345678-9' },
  eventos: [
    {
      estado: 'ENTREGADO_CONFORME',
      fecha_hora: '2026-12-03T00:00:00.000Z',
      observacion: null,
    },
  ],
};

function respond(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response;
}

function adapter(values: Record<string, string> = {}) {
  const config = {
    get: (key: string, fallback?: string) =>
      values[key] ??
      (key === 'LOGISTICA_API_URL'
        ? 'http://logistica/api/modulos/crm'
        : key === 'LOGISTICA_API_KEY'
          ? 'clave'
          : fallback),
  } as unknown as ConfigService;
  return new HttpLogisticaAdapter(config);
}

describe('HttpLogisticaAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  it('consulta una vez y reutiliza la caché para la misma URL', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond([guia]));

    const instancia = adapter();
    const first = await instancia.getTracking({});
    const second = await instancia.getTracking({});

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(first[0]).toMatchObject({
      idGuia: 'GD-1',
      estadoActual: 'ENTREGADO_CONFORME',
      clienteRut: '12345678-9',
    });
  });

  it('no comparte caché entre filtros distintos', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond([guia]));

    const instancia = adapter();
    await instancia.getTracking({ estado: 'Entregado' });
    await instancia.getTracking({ estado: 'En_reparto' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('vuelve a consultar cuando expira la caché', async () => {
    jest.useFakeTimers();
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond([guia]));

    const instancia = adapter({ LOGISTICA_CACHE_TTL_MS: '100' });
    await instancia.getTracking({});
    jest.advanceTimersByTime(101);
    await instancia.getTracking({});

    expect(fetchMock).toHaveBeenCalledTimes(2);
    jest.useRealTimers();
  });
});
