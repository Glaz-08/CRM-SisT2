import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { toBoolean } from '../common/config/env';
import type { AuthenticatedUser, CrmPermission } from './auth.types';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (!toBoolean(this.config.get<string>('AUTH_ENABLED'), false)) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<CrmPermission[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
    }>();
    const user = request.user;

    // Un cliente solo puede entrar a rutas explícitamente marcadas para él.
    if (user?.tipo === 'cliente') {
      if (!required?.includes('cliente')) {
        throw new ForbiddenException('Acceso no permitido para clientes');
      }
      return true;
    }

    if (!required || required.length === 0) {
      return true;
    }

    if (!user) {
      throw new ForbiddenException('No hay usuario autenticado');
    }

    if (!required.includes(user.permission)) {
      throw new ForbiddenException(
        `El perfil ${user.role} no tiene permiso para esta acción`,
      );
    }

    return true;
  }
}
