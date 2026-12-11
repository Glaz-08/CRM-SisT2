import 'reflect-metadata';
// @nestjs/jwt v12 es ESM: Jest en CommonJS no puede cargarlo directamente.
jest.mock('@nestjs/jwt', () => ({ JwtService: class JwtService {} }));
import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from './jwt-auth.guard';

const empleado = (payload: Record<string, unknown> = {}) => ({
  sub: 42,
  employeeId: 42,
  username: 'persona@lesgo.cl',
  source: 'db',
  ...payload,
});

function makeGuard(
  payload: Record<string, unknown> | Error,
  filas: unknown[] = [
    {
      estado_empleado: 'activo',
      estado_usuario: 'activo',
      roles: ['CRM_ADMIN'],
    },
  ],
) {
  const request: { headers: Record<string, string>; user?: unknown } = {
    headers: { authorization: 'Bearer token' },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
  const config = {
    get: (key: string) => (key === 'AUTH_ENABLED' ? 'true' : 'secreto'),
  } as unknown as ConfigService;
  const jwt = {
    verifyAsync: jest
      .fn()
      .mockImplementation(() =>
        payload instanceof Error
          ? Promise.reject(payload)
          : Promise.resolve(payload),
      ),
  } as unknown as JwtService;
  const dataSource = {
    query: jest.fn().mockResolvedValue(filas),
  } as unknown as DataSource;
  const reflector = {
    getAllAndOverride: () => false,
  } as unknown as Reflector;

  return {
    guard: new JwtAuthGuard(jwt, config, reflector, dataSource),
    context,
    request,
    dataSource,
    jwt,
  };
}

describe('JwtAuthGuard (JWT del portal de RRHH)', () => {
  it('equivale el Administrador global de rrhh.rol a CRM_ADMIN', async () => {
    const { guard, context, request } = makeGuard(empleado(), [
      {
        estado_empleado: 'activo',
        estado_usuario: 'activo',
        roles: ['Administrador'],
      },
    ]);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toMatchObject({
      employeeId: 42,
      role: 'Administrador',
      roles: ['Administrador'],
      permission: 'agente',
    });
  });

  it('da agente a CRM_ADMIN y consulta a CRM_ANALISTA', async () => {
    const admin = makeGuard(empleado());
    await admin.guard.canActivate(admin.context);
    expect(admin.request.user).toMatchObject({ permission: 'agente' });

    const analista = makeGuard(empleado(), [
      {
        estado_empleado: 'activo',
        estado_usuario: 'activo',
        roles: ['CRM_ANALISTA'],
      },
    ]);
    await analista.guard.canActivate(analista.context);
    expect(analista.request.user).toMatchObject({ permission: 'consulta' });
  });

  it('ignora los roles del payload y usa los de RRHH', async () => {
    const { guard, context, request } = makeGuard(
      empleado({ role: 'CRM_ADMIN', roles: ['CRM_ADMIN'] }),
      [
        {
          estado_empleado: 'activo',
          estado_usuario: 'activo',
          roles: ['CRM_ANALISTA'],
        },
      ],
    );

    await guard.canActivate(context);
    expect(request.user).toMatchObject({
      roles: ['CRM_ANALISTA'],
      permission: 'consulta',
    });
  });

  it('rechaza al empleado sin rol vigente del CRM con 403', async () => {
    const { guard, context } = makeGuard(empleado(), [
      {
        estado_empleado: 'activo',
        estado_usuario: 'activo',
        roles: ['Vendedor'],
      },
    ]);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rechaza empleado o cuenta inactivos', async () => {
    const inactivo = makeGuard(empleado(), [
      {
        estado_empleado: 'inactivo',
        estado_usuario: 'activo',
        roles: ['CRM_ADMIN'],
      },
    ]);
    await expect(inactivo.guard.canActivate(inactivo.context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const bloqueado = makeGuard(empleado(), [
      {
        estado_empleado: 'activo',
        estado_usuario: 'bloqueado',
        roles: ['CRM_ADMIN'],
      },
    ]);
    await expect(
      bloqueado.guard.canActivate(bloqueado.context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('exige sub positivo e igual a employeeId y source db', async () => {
    const distinto = makeGuard(empleado({ employeeId: 43 }));
    await expect(distinto.guard.canActivate(distinto.context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    const demo = makeGuard(empleado({ source: 'demo' }));
    await expect(demo.guard.canActivate(demo.context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('mantiene el token de cliente fuera de la validación de empleado', async () => {
    const { guard, context, request, dataSource } = makeGuard({
      tipo: 'cliente',
      sub: 7,
      idCliente: 7,
      username: 'cliente@demo.cl',
      source: 'db',
    });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toMatchObject({ tipo: 'cliente', permission: 'cliente' });
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('falla cerrado si RRHH no responde', async () => {
    const { guard, context, dataSource } = makeGuard(empleado());
    (dataSource.query as jest.Mock).mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rechaza una firma inválida o expirada', async () => {
    const { guard, context, jwt } = makeGuard(new Error('jwt expired'));

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(jwt.verifyAsync).toHaveBeenCalledWith('token', {
      secret: 'secreto',
      algorithms: ['HS256'],
    });
  });
});
