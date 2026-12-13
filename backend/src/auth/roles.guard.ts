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
import { FAMILIA_KEY, type Familia } from './familia.decorator';
import { isAdminUser } from './roles';
import { ROLE_NAMES_KEY, ROLES_KEY } from './roles.decorator';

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

    // Permiso acotado por rol de RRHH: CRM_ANALISTA comparte `consulta` con
    // otros roles de solo lectura, así que el permiso por sí solo no basta.
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLE_NAMES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles) {
      const actuales = [user.role, ...(user.roles ?? [])].map((rol) =>
        rol.trim().toLowerCase(),
      );
      if (!actuales.some((rol) => requiredRoles.includes(rol))) {
        throw new ForbiddenException(
          `El rol ${user.role} no puede editar los parámetros del modelo`,
        );
      }
    }

    const familia = this.reflector.getAllAndOverride<Familia>(FAMILIA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (familia && !isAdminUser(user)) {
      const requerido = familia === 'A' ? 'externo' : 'interno';
      if ((user.perfil ?? 'interno') !== requerido) {
        throw new ForbiddenException(
          `La Familia ${familia} requiere un ejecutivo ${requerido}`,
        );
      }
    }

    return true;
  }
}
