import type { AuthenticatedUser, CrmPermission } from './auth.types';

/**
 * El rol global `Administrador` de `rrhh.rol` ("Acceso total al sistema") equivale
 * a `CRM_ADMIN`: ambos dan acceso total dentro del CRM.
 */
const ADMIN_ROLES = new Set(['administrador', 'crm_admin']);

/** Roles de RRHH que tienen acceso al CRM (global + roles del módulo CRM). */
const CRM_ROLES = new Set([...ADMIN_ROLES, 'crm_ejecutivo', 'crm_analista']);

const WRITE_ROLES = new Set([...ADMIN_ROLES, 'crm_ejecutivo']);
const READ_ONLY_ROLES = new Set(['crm_analista']);

function normalize(role: string): string {
  return role.trim().toLowerCase();
}

export function isCrmRole(role: string): boolean {
  return CRM_ROLES.has(normalize(role));
}

export function isCrmAdminRole(role: string): boolean {
  return ADMIN_ROLES.has(normalize(role));
}

/** Administradores y CRM_ADMIN pueden con ambas familias sin perfil asignado. */
export function isAdminUser(
  user: Pick<AuthenticatedUser, 'role' | 'roles'>,
): boolean {
  return (
    isCrmAdminRole(user.role) ||
    (user.roles ?? []).some((rol) => isCrmAdminRole(rol))
  );
}

/**
 * Mapea el rol textual de RRHH al permiso interno del CRM.
 * `rrhh.rol` usa nombres como `JEFE_VENTAS` o `ASISTENTE_COMPRAS`: el sufijo se ignora.
 * Desconocido => consulta (más restrictivo).
 */
export function mapRoleToPermission(role: string): CrmPermission {
  const normalized = normalize(role);
  if (
    WRITE_ROLES.has(normalized) ||
    normalized.startsWith('jefe') ||
    normalized.startsWith('analista')
  ) {
    return 'agente';
  }
  if (
    READ_ONLY_ROLES.has(normalized) ||
    normalized.startsWith('asistente') ||
    normalized.startsWith('consulta')
  ) {
    return 'consulta';
  }
  return 'consulta';
}

export function canWrite(permission: CrmPermission): boolean {
  return permission === 'agente';
}
