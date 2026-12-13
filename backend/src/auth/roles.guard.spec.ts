import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser, CrmPermission } from './auth.types';
import { FAMILIA_KEY, type Familia } from './familia.decorator';
import { RolesGuard } from './roles.guard';
import { ROLES_KEY } from './roles.decorator';

function makeGuard(familia?: Familia, permisos: CrmPermission[] = ['agente']) {
  const reflector = {
    getAllAndOverride: (key: string) =>
      key === ROLES_KEY ? permisos : key === FAMILIA_KEY ? familia : undefined,
  } as unknown as Reflector;
  const config = {
    get: () => 'true',
  } as unknown as ConfigService;
  const user: AuthenticatedUser = {
    id: 8,
    employeeId: 8,
    username: 'ejecutivo@lesgo.cl',
    role: 'CRM_EJECUTIVO',
    roles: ['CRM_EJECUTIVO'],
    tipo: 'empleado',
    source: 'db',
    permission: 'agente',
  };
  const request = { user };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
  return { guard: new RolesGuard(reflector, config), context, request, user };
}

describe('RolesGuard (familias A y B)', () => {
  it('un ejecutivo externo gestiona la Familia A pero no la B', () => {
    const externo = makeGuard('A');
    externo.user.perfil = 'externo';
    expect(() => externo.guard.canActivate(externo.context)).not.toThrow();

    const intentoB = makeGuard('B');
    intentoB.user.perfil = 'externo';
    expect(() => intentoB.guard.canActivate(intentoB.context)).toThrow(
      ForbiddenException,
    );
  });

  it('un ejecutivo interno gestiona la Familia B pero no la A', () => {
    const interno = makeGuard('B');
    interno.user.perfil = 'interno';
    expect(() => interno.guard.canActivate(interno.context)).not.toThrow();

    const intentoA = makeGuard('A');
    intentoA.user.perfil = 'interno';
    expect(() => intentoA.guard.canActivate(intentoA.context)).toThrow(
      ForbiddenException,
    );
  });

  it('sin perfil asignado se considera interno', () => {
    const sinPerfil = makeGuard('B');
    expect(() => sinPerfil.guard.canActivate(sinPerfil.context)).not.toThrow();
  });

  it('CRM_ADMIN puede con ambas familias', () => {
    for (const familia of ['A', 'B'] as const) {
      const admin = makeGuard(familia);
      admin.user.role = 'CRM_ADMIN';
      admin.user.roles = ['CRM_ADMIN'];
      expect(() => admin.guard.canActivate(admin.context)).not.toThrow();
    }
  });

  it('CRM_ANALISTA sigue sin escritura en ninguna familia', () => {
    for (const familia of ['A', 'B'] as const) {
      const analista = makeGuard(familia);
      analista.user.permission = 'consulta';
      expect(() => analista.guard.canActivate(analista.context)).toThrow(
        ForbiddenException,
      );
    }
  });
});
