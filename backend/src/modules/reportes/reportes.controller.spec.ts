import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../auth/roles.guard';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';

describe('ReportesController y acceso a reportes', () => {
  it('delega resumen y kpis al servicio', async () => {
    const service = {
      resumen: jest.fn().mockResolvedValue({ seguimientosPorEstado: [] }),
      kpis: jest.fn().mockResolvedValue({ ltvPromedio: 100000 }),
    } as unknown as ReportesService;
    const controller = new ReportesController(service);

    await expect(controller.resumen()).resolves.toEqual({
      seguimientosPorEstado: [],
    });
    await expect(controller.kpis()).resolves.toEqual({ ltvPromedio: 100000 });
  });

  it('permite a cualquier rol CRM y bloquea tokens de cliente', () => {
    const config = {
      get: () => 'true',
    } as unknown as ConfigService;
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector, config);
    const contexto = (user: unknown) =>
      ({
        getHandler: () => undefined,
        getClass: () => undefined,
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as never;

    expect(
      guard.canActivate(contexto({ permission: 'agente', role: 'CRM_EJECUTIVO' })),
    ).toBe(true);
    expect(
      guard.canActivate(contexto({ permission: 'consulta', role: 'CRM_ANALISTA' })),
    ).toBe(true);
    expect(() => guard.canActivate(contexto({ tipo: 'cliente' }))).toThrow(
      ForbiddenException,
    );
  });
});
