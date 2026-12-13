import { ConfigService } from '@nestjs/config';
import { MaestroNoDisponibleError } from '../ports/maestro.port';
import { HrModuleEmpleadoAdapter } from './hr-module-empleado.adapter';

const usuarios = [
  { employeeId: 8, name: 'Camila Torres', roles: ['CRM_EJECUTIVO'] },
  { employeeId: 28, name: 'Ignacio Ruiz', roles: ['CRM_ADMIN', 'CRM_EJECUTIVO'] },
];

function respond(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function adapter(values: Record<string, string> = {}) {
  const config = {
    get: (key: string, fallback?: string) =>
      values[key] ??
      (key === 'RRHH_API_URL'
        ? 'http://rrhh'
        : key === 'RRHH_MODULE_API_KEY'
          ? 'clave'
          : fallback),
  } as unknown as ConfigService;
  return new HrModuleEmpleadoAdapter(config);
}

describe('HrModuleEmpleadoAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  it('usa la API de módulos de RRHH y devuelve empleados reales', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(respond(usuarios));
    const instancia = adapter();

    await expect(instancia.findById(28)).resolves.toEqual({
      idEmpleado: 28,
      nombre: 'Ignacio Ruiz',
      cargo: 'CRM_ADMIN, CRM_EJECUTIVO',
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://rrhh/hr/modules/crm/users');
    expect((init.headers as Record<string, string>)['X-Caller-Module']).toBe('crm');
    expect((init.headers as Record<string, string>)['X-Module-API-Key']).toBe('clave');
  });

  it('devuelve null para ids que no están en RRHH (ya no usa el mock 1-3)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond(usuarios));

    await expect(adapter().findById(1)).resolves.toBeNull();
  });

  it('consulta una sola vez mientras no expira la caché', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(respond(usuarios));
    const instancia = adapter();

    await instancia.findById(8);
    await instancia.findById(28);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falla cerrado si RRHH no responde', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(respond([], 503));

    await expect(adapter().findById(8)).rejects.toBeInstanceOf(MaestroNoDisponibleError);
  });
});
