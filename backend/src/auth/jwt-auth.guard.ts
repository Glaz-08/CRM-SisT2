import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { toBoolean } from '../common/config/env';
import { IS_PUBLIC_KEY } from './public.decorator';
import { mapRoleToPermission } from './roles';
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

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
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

    const employeeId = Number(payload.employeeId ?? payload.sub);
    if (!Number.isInteger(employeeId) || employeeId < 1) {
      throw new UnauthorizedException('Token sin employeeId válido');
    }

    const role = String(payload.role ?? 'Sin rol');
    request.user = {
      id: Number(payload.sub ?? employeeId),
      username: String(payload.username ?? ''),
      role,
      employeeId,
      tipo: 'empleado',
      source: String(payload.source ?? 'unknown'),
      permission: mapRoleToPermission(role),
    };

    return true;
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
