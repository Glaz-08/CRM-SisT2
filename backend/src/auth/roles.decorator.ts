import { SetMetadata } from '@nestjs/common';
import type { CrmPermission } from './auth.types';

export const ROLES_KEY = 'roles';

/** Exige al menos uno de los permisos indicados. */
export const Roles = (...roles: CrmPermission[]) =>
  SetMetadata(ROLES_KEY, roles);
