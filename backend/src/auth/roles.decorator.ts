import { SetMetadata } from '@nestjs/common';
import type { CrmPermission } from './auth.types';

export const ROLES_KEY = 'roles';
export const ROLE_NAMES_KEY = 'roleNames';

/** Exige al menos uno de los permisos indicados. */
export const Roles = (...roles: CrmPermission[]) =>
  SetMetadata(ROLES_KEY, roles);

/**
 * Restringe a roles concretos de RRHH (en minúsculas), además del permiso.
 * Se usa para permisos acotados que no deben heredarse por permiso amplio.
 */
export const RolesCrm = (...roles: string[]) =>
  SetMetadata(ROLE_NAMES_KEY, roles.map((role) => role.toLowerCase()));
