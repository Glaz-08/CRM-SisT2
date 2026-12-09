import 'reflect-metadata';
// @nestjs/jwt v12 es ESM: Jest en CommonJS no puede cargarlo directamente.
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import { AuthService } from './auth.service';
import type { ClienteCredencial } from './entities/cliente-credencial.entity';
import { hashPassword } from './cliente-credencial.util';
import type {
  ClienteMaestro,
  ClienteMaestroPort,
} from '../common/ports/maestro.port';
import { MaestroNoDisponibleError } from '../common/ports/maestro.port';

function makeService(
  overrides: Record<string, string> = {},
  credencial: Partial<ClienteCredencial> | null = null,
  cliente: ClienteMaestro | null = null,
) {
  const values: Record<string, string> = {
    AUTH_ENABLED: 'true',
    RRHH_AUTH_URL: 'http://rrhh:3000/',
    HTTP_TIMEOUT_MS: '3000',
    ...overrides,
  };
  const config = {
    get: (key: string, fallback?: string) => values[key] ?? fallback,
  } as unknown as ConfigService;
  const signAsync: jest.Mock = jest.fn().mockResolvedValue('client-token');
  const jwt = { signAsync } as unknown as JwtService;
  const findOne: jest.Mock = jest.fn().mockResolvedValue(credencial);
  const credenciales = { findOne } as unknown as Repository<ClienteCredencial>;
  const findById: jest.Mock = jest.fn().mockResolvedValue(cliente);
  const clientes = {
    findById,
    findAll: jest.fn().mockResolvedValue([]),
    findByRut: jest.fn().mockResolvedValue(null),
  } as unknown as ClienteMaestroPort;
  return {
    service: new AuthService(config, jwt, credenciales, clientes),
    signAsync,
    findOne,
    findById,
    clientes,
  };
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

  const cliente7 = {
    idCliente: 7,
    rut: '17.777.777-7',
    nombre: 'Cliente Demo 7',
    email: 'cliente7@demo.cl',
  };

  it('resuelve el email en el maestro y valida la credencial por email', async () => {
    const passwordHash = await hashPassword('demo1234');
    const fetchMock = jest.spyOn(global, 'fetch');
    const { service, signAsync, findOne, findById } = makeService(
      {},
      { email: 'cliente7@demo.cl', passwordHash, activo: true },
      cliente7,
    );

    const result = await service.validateCliente('7', 'demo1234');

    expect(result).toMatchObject({
      accessToken: 'client-token',
      user: {
        id: 7,
        username: '7',
        role: 'Cliente',
        idCliente: 7,
        tipo: 'cliente',
        source: 'db',
        permission: 'cliente',
      },
    });
    expect(findById).toHaveBeenCalledWith(7);
    expect(findOne).toHaveBeenCalledWith({
      where: { email: 'cliente7@demo.cl', activo: true },
    });
    expect(signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 7,
        idCliente: 7,
        tipo: 'cliente',
        role: 'Cliente',
        source: 'db',
      }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rechaza un usuario que no es id numérico', async () => {
    const { service, findOne, findById } = makeService();

    await expect(
      service.validateCliente('cliente1@demo.cl', 'demo1234'),
    ).rejects.toMatchObject({ message: 'Credenciales de cliente inválidas' });
    expect(findById).not.toHaveBeenCalled();
    expect(findOne).not.toHaveBeenCalled();
  });

  it('rechaza un cliente que no existe en el maestro', async () => {
    const passwordHash = await hashPassword('demo1234');
    const { service, findOne } = makeService(
      {},
      { email: 'cliente9@demo.cl', passwordHash, activo: true },
      null,
    );

    await expect(
      service.validateCliente('9', 'demo1234'),
    ).rejects.toMatchObject({ message: 'Credenciales de cliente inválidas' });
    expect(findOne).not.toHaveBeenCalled();
  });

  it('rechaza una clave incorrecta', async () => {
    const passwordHash = await hashPassword('otra-clave');
    const { service } = makeService(
      {},
      { email: 'cliente7@demo.cl', passwordHash, activo: true },
      cliente7,
    );

    await expect(
      service.validateCliente('7', 'demo1234'),
    ).rejects.toMatchObject({ message: 'Credenciales de cliente inválidas' });
  });

  it('rechaza una credencial inexistente o inactiva', async () => {
    const missing = makeService({}, null, cliente7).service;
    await expect(
      missing.validateCliente('7', 'demo1234'),
    ).rejects.toMatchObject({ message: 'Credenciales de cliente inválidas' });

    const passwordHash = await hashPassword('demo1234');
    const inactive = makeService(
      {},
      { email: 'cliente7@demo.cl', passwordHash, activo: false },
      cliente7,
    ).service;
    await expect(
      inactive.validateCliente('7', 'demo1234'),
    ).rejects.toMatchObject({ message: 'Credenciales de cliente inválidas' });
  });

  it('traduce el maestro caído a ServiceUnavailableException', async () => {
    const { service, findById } = makeService();
    findById.mockRejectedValue(
      new MaestroNoDisponibleError('Maestro de clientes no disponible'),
    );

    await expect(
      service.validateCliente('7', 'demo1234'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('no expone la clave en los logs', async () => {
    const passwordHash = await hashPassword('demo1234');
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    const { service } = makeService(
      {},
      { email: 'cliente7@demo.cl', passwordHash, activo: true },
      cliente7,
    );

    await service.validateCliente('7', 'demo1234');

    const lines = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(lines).toContain('Cliente 7 autenticado');
    expect(lines).not.toContain('demo1234');
  });
});
