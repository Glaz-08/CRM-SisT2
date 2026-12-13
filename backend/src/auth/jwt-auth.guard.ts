import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { DataSource } from 'typeorm';
import { toBoolean } from '../common/config/env';
import { IS_PUBLIC_KEY } from './public.decorator';
import { isCrmRole, mapRoleToPermission } from './roles';
import type { AuthenticatedUser } from './auth.types';

type JwtPayload = {
  sub?: number;
  username?: string;
  role?: string;
  employeeId?: number;
  idCliente?: number;
  tipo?: string;
  source?: string;
};

type RrhhEstado = {
  estado_empleado: string;
  estado_usuario: string;
  roles: string[] | null;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    if (!toBoolean(this.config.get<string>('AUTH_ENABLED'), false)) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const token = this.extractBearer(request);
    if (!token) {
      throw new UnauthorizedException('Se requiere autenticación');
    }

    const secret = this.config.get<string>('JWT_SECRET');
    if (!secret) {
      throw new UnauthorizedException(
        'JWT_SECRET no está configurado en el CRM',
      );
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
        algorithms: ['HS256'],
      });
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    if (payload.tipo === 'cliente') {
      const idCliente = Number(payload.idCliente ?? payload.sub);
      if (!Number.isInteger(idCliente) || idCliente < 1) {
        throw new UnauthorizedException('Token sin idCliente válido');
      }
      request.user = {
        id: idCliente,
        idCliente,
        username: String(payload.username ?? ''),
        role: String(payload.role ?? 'Cliente'),
        tipo: 'cliente',
        source: String(payload.source ?? 'validator'),
        permission: 'cliente',
      };
      return true;
    }

    const sub = Number(payload.sub);
    const employeeId = Number(payload.employeeId);
    if (
      !Number.isInteger(sub) ||
      sub < 1 ||
      !Number.isInteger(employeeId) ||
      employeeId < 1 ||
      sub !== employeeId
    ) {
      throw new UnauthorizedException('Token sin identidad de empleado válida');
    }
    if (payload.source !== 'db') {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    const estado = await this.estadoEnRrhh(employeeId);
    const perfil = await this.perfilDeEmpleado(employeeId);
    if (
      estado.estado_empleado.trim().toLowerCase() !== 'activo' ||
      estado.estado_usuario.trim().toLowerCase() !== 'activo'
    ) {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }

    // Los roles del payload no autorizan nada: solo se usan los vigentes en RRHH.
    const roles = (estado.roles ?? []).filter(isCrmRole);
    if (roles.length === 0) {
      // El usuario existe en RRHH pero no tiene cuenta/rol en el CRM: no es un
      // problema de sesión, así que el frontend no debe pedirle las credenciales.
      throw new ForbiddenException('Sin rol vigente de CRM en RRHH');
    }

    request.user = {
      id: sub,
      employeeId,
      username: String(payload.username ?? ''),
      role: roles[0],
      roles,
      perfil,
      tipo: 'empleado',
      source: 'db',
      permission: roles.some((rol) => mapRoleToPermission(rol) === 'agente')
        ? 'agente'
        : 'consulta',
    };

    return true;
  }

  /** Estado y roles vigentes en RRHH; se llama en cada petición (sin caché). */
  /** Perfil asignado desde el CRM; sin fila se considera interno (Familia B). */
  private async perfilDeEmpleado(
    employeeId: number,
  ): Promise<'interno' | 'externo'> {
    try {
      const filas = (await this.dataSource.query(
        'SELECT tipo FROM crm.empleado_perfil WHERE id_empleado = $1',
        [employeeId],
      )) as { tipo?: string }[];
      return filas[0]?.tipo?.trim().toLowerCase() === 'externo'
        ? 'externo'
        : 'interno';
    } catch {
      return 'interno';
    }
  }

  private async estadoEnRrhh(employeeId: number): Promise<RrhhEstado> {
    let filas: RrhhEstado[];
    try {
      filas = await this.dataSource.query<RrhhEstado[]>(
        `SELECT e.estado AS estado_empleado,
                u.estado AS estado_usuario,
                COALESCE(array_agg(r.nombre::text) FILTER (WHERE r.id_rol IS NOT NULL), '{}') AS roles
         FROM rrhh.empleado e
         JOIN rrhh.usuario u ON u.id_empleado = e.id_empleado
         LEFT JOIN rrhh.empleado_rol er ON er.id_empleado = e.id_empleado
         LEFT JOIN rrhh.rol r ON r.id_rol = er.id_rol
         WHERE e.id_empleado = $1
         GROUP BY e.estado, u.estado`,
        [employeeId],
      );
    } catch {
      throw new ServiceUnavailableException('No se pudo consultar RRHH');
    }

    const fila = filas[0];
    if (!fila) {
      throw new UnauthorizedException('Sesión inválida o expirada');
    }
    return fila;
  }

  private extractBearer(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) {
      return null;
    }
    const [type, token] = header.split(' ');
    if (type !== 'Bearer' || !token) {
      return null;
    }
    return token;
  }
}
