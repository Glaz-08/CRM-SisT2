import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { CrearEjecutivoService } from './crear-ejecutivo.service';
import { EmpleadoPerfil } from './entities/empleado-perfil.entity';

const dto = {
  nombre: 'Nueva',
  apellido: 'Ejecutiva',
  rut: '41.111.111-1',
  email: 'nueva@demo.cl',
  password: 'clave-segura',
  role: 'CRM_EJECUTIVO' as const,
  tipo: 'interno' as const,
};

const analista = {
  ...dto,
  email: 'analista@demo.cl',
  role: 'CRM_ANALISTA' as const,
  tipo: undefined,
};

function makeService(values: Record<string, string> = {}) {
  const config = {
    get: (key: string, fallback?: string) =>
      values[key] ??
      (key === 'RRHH_API_URL' ? 'http://rrhh' : fallback),
  } as unknown as ConfigService;
  const perfiles = {
    query: jest
      .fn()
      .mockResolvedValue([{ tabla: 'crm.empleado_perfil' }]),
    upsert: jest.fn().mockResolvedValue({}),
  };
  return {
    service: new CrearEjecutivoService(
      config,
      perfiles as unknown as Repository<EmpleadoPerfil>,
    ),
    perfiles,
  };
}

function respond(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('CrearEjecutivoService', () => {
  afterEach(() => jest.restoreAllMocks());

  it('crea el usuario CRM_EJECUTIVO en RRHH y guarda el perfil', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(201, { id: 42, employeeId: 42 }));
    const { service, perfiles } = makeService();

    await expect(
      service.crear(dto, 'Bearer token'),
    ).resolves.toEqual({
      idEmpleado: 42,
      email: 'nueva@demo.cl',
      role: 'CRM_EJECUTIVO',
      tipo: 'interno',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://rrhh/hr/users');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer token',
    );
    expect(JSON.parse(init.body as string)).toMatchObject({
      name: 'Nueva',
      surname: 'Ejecutiva',
      role: 'CRM_EJECUTIVO',
    });
    expect(perfiles.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ idEmpleado: 42, tipo: 'interno' }),
      expect.anything(),
    );
  });

  it('crea un CRM_ANALISTA sin perfil de familia', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(respond(201, { employeeId: 44 }));
    const { service, perfiles } = makeService();

    await expect(service.crear(analista, 'Bearer token')).resolves.toEqual({
      idEmpleado: 44,
      email: 'analista@demo.cl',
      role: 'CRM_ANALISTA',
      tipo: null,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({
      role: 'CRM_ANALISTA',
    });
    expect(perfiles.query).not.toHaveBeenCalled();
    expect(perfiles.upsert).not.toHaveBeenCalled();
  });

  it('exige perfil cuando el rol es CRM_EJECUTIVO', async () => {
    const { service } = makeService();

    await expect(
      service.crear({ ...dto, tipo: undefined }, 'Bearer token'),
    ).rejects.toThrow('Selecciona el perfil interno o externo');
  });

  it('usa la cuenta de servicio RRHH si está configurada', async () => {    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(respond(200, { accessToken: 'svc-token' }))
      .mockResolvedValueOnce(respond(201, { employeeId: 43 }));
    const { service } = makeService({
      RRHH_ADMIN_USER: 'admin',
      RRHH_ADMIN_PASSWORD: 'admin123',
    });

    await expect(service.crear(dto, 'Bearer usuario')).resolves.toMatchObject({
      idEmpleado: 43,
    });

    expect(fetchMock.mock.calls[0][0]).toBe('http://rrhh/auth/login');
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer svc-token',
    );
  });

  it('traduce el 403 de RRHH a un mensaje claro', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(403, {}));
    const { service } = makeService();

    await expect(service.crear(dto, 'Bearer token')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('falla si no hay RRHH_API_URL configurada', async () => {
    const { service } = makeService({ RRHH_API_URL: '' });

    await expect(service.crear(dto, 'Bearer token')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('falla si RRHH no devuelve employeeId', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(201, {}));
    const { service } = makeService();

    await expect(service.crear(dto, 'Bearer token')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
