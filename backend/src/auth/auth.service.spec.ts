import 'reflect-metadata';
// @nestjs/jwt v12 es ESM: Jest en CommonJS no puede cargarlo directamente.
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';

function makeService(overrides: Record<string, string> = {}) {
  const values: Record<string, string> = {
    AUTH_ENABLED: 'true',
    RRHH_AUTH_URL: 'http://rrhh:3000/',
    AUTH_VALIDATOR_URL: 'http://validator/api/v1/',
    AUTH_VALIDATOR_TOKEN: 'validator-token',
    HTTP_TIMEOUT_MS: '3000',
    ...overrides,
  };
  const config = {
    get: (key: string, fallback?: string) => values[key] ?? fallback,
  } as unknown as ConfigService;
  const signAsync: jest.Mock = jest.fn().mockResolvedValue('client-token');
  const jwt = { signAsync } as unknown as JwtService;
  return { service: new AuthService(config, jwt), signAsync };
}

function respond(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

const rrhhUser = {
  id: 1,
  username: 'admin',
  role: 'CRM_EJECUTIVO',
  employeeId: 1,
  source: 'demo',
};

describe('AuthService.login', () => {
  afterEach(() => jest.restoreAllMocks());

  it('usa una sesión demo sin contactar RRHH cuando AUTH_ENABLED=false', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    const { service } = makeService({ AUTH_ENABLED: 'false' });

    const result = await service.login('demo', 'demo');

    expect(result).toMatchObject({
      accessToken: 'demo-token',
      permission: 'agente',
      user: {
        id: 1,
        username: 'demo',
        role: 'Administrador',
        employeeId: 1,
        source: 'demo',
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('proxya el login a RRHH y mapea el permiso', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(201, { accessToken: 'jwt', user: rrhhUser }));
    const { service } = makeService();

    const result = await service.login('admin', 'admin123');

    expect(result.permission).toBe('agente');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://rrhh:3000/auth/login');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe(
      'application/json',
    );
    expect(JSON.parse(init.body as string)).toEqual({
      username: 'admin',
      password: 'admin123',
    });
  });

  it('registra la llamada a RRHH sin exponer la clave', async () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(201, { accessToken: 'jwt', user: rrhhUser }));
    const { service } = makeService();

    await service.login('admin', 'super-secreto');

    const lines = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(lines).toContain('RRHH -> POST');
    expect(lines).toContain('RRHH <- autenticado admin');
    expect(lines).not.toContain('super-secreto');
    log.mockRestore();
  });

  it('traduce 401 de RRHH a UnauthorizedException', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(401, {}));
    const { service } = makeService();

    await expect(service.login('admin', 'mala')).rejects.toMatchObject({
      message: 'Usuario o contraseña incorrectos',
    });
  });

  it('traduce 500 de RRHH a ServiceUnavailableException', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(500, {}));
    const { service } = makeService();

    await expect(service.login('admin', 'admin123')).rejects.toMatchObject({
      message: 'RRHH respondió HTTP 500',
    });
  });

  it('rechaza una respuesta de RRHH sin cuerpo', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(200, null));
    const { service } = makeService();

    await expect(service.login('admin', 'admin123')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('falla si RRHH no devuelve accessToken', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(201, { user: rrhhUser }));
    const { service } = makeService();

    await expect(service.login('admin', 'admin123')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('falla si RRHH no responde', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));
    const { service } = makeService();

    await expect(service.login('admin', 'admin123')).rejects.toMatchObject({
      message:
        'RRHH no está disponible. Levanta Lesgo-RRHH en el puerto configurado.',
    });
  });

  it('rechaza una respuesta 200 marcada como fallida', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 200,
      json: () => Promise.resolve(rrhhUser),
    } as Response);
    const { service } = makeService();

    await expect(service.login('admin', 'admin123')).rejects.toMatchObject({
      message: 'RRHH respondió HTTP 200',
    });
  });
});

describe('AuthService.validateCliente', () => {
  afterEach(() => jest.restoreAllMocks());

  it('envía origen crm, Bearer y X-Request-Id al validador', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(200, { id_cliente: 7 }));
    const { service, signAsync } = makeService();

    const result = await service.validateCliente(
      'cliente1@demo.cl',
      'demo1234',
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];

    expect(result).toMatchObject({
      accessToken: 'client-token',
      user: {
        id: 7,
        username: 'cliente1@demo.cl',
        role: 'Cliente',
        source: 'validator',
        idCliente: 7,
        tipo: 'cliente',
        permission: 'cliente',
      },
    });
    expect(init.method).toBe('POST');
    expect(signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 7,
        idCliente: 7,
        tipo: 'cliente',
        role: 'Cliente',
        source: 'validator',
      }),
    );
    expect(url).toBe('http://validator/api/v1/credenciales/validar');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer validator-token');
    expect(headers['X-Request-Id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.parse(init.body as string)).toEqual({
      origen: 'crm',
      usuario: 'cliente1@demo.cl',
      password: 'demo1234',
    });
  });

  it('acepta idCliente en camelCase', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(200, { idCliente: 8 }));
    const { service } = makeService();

    const result = await service.validateCliente('c@demo.cl', 'demo1234');

    expect(result.user.idCliente).toBe(8);
  });

  it('traduce 401 y 403 del validador a 401', async () => {
    for (const status of [401, 403]) {
      jest.spyOn(global, 'fetch').mockResolvedValue(respond(status, {}));
      const { service } = makeService();

      await expect(
        service.validateCliente('cliente1@demo.cl', 'mala'),
      ).rejects.toMatchObject({
        message: 'Credenciales de cliente inválidas',
      });
      jest.restoreAllMocks();
    }
  });

  it('traduce 500 del validador a 503', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(500, {}));
    const { service } = makeService();

    await expect(
      service.validateCliente('cliente1@demo.cl', 'demo1234'),
    ).rejects.toMatchObject({ message: 'El validador respondió HTTP 500' });
  });

  it('falla con 503 si el validador no responde', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));
    const { service } = makeService();

    await expect(
      service.validateCliente('cliente1@demo.cl', 'demo1234'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('falla con 503 si falta configuración', async () => {
    for (const overrides of [
      { AUTH_VALIDATOR_TOKEN: '' },
      { AUTH_VALIDATOR_URL: '' },
    ]) {
      const { service } = makeService(overrides);
      await expect(
        service.validateCliente('cliente1@demo.cl', 'demo1234'),
      ).rejects.toMatchObject({
        message:
          'AUTH_VALIDATOR_URL y AUTH_VALIDATOR_TOKEN deben estar configurados',
      });
    }
  });

  it('rechaza una respuesta no objeto y acepta idCliente=1', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(200, 'ok'));
    const { service } = makeService();

    await expect(
      service.validateCliente('c@demo.cl', 'demo1234'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    jest.restoreAllMocks();

    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(200, { id_cliente: 1 }));
    const second = makeService().service;
    await expect(
      second.validateCliente('c@demo.cl', 'demo1234'),
    ).resolves.toMatchObject({ user: { idCliente: 1 } });
  });

  it('falla con 503 si el validador no devuelve idCliente', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(200, { ok: true }));
    const { service } = makeService();

    await expect(
      service.validateCliente('cliente1@demo.cl', 'demo1234'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
