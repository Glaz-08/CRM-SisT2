import type { CrmPermission } from './auth.types';

/** Roles de RRHH con permiso de escritura en el CRM. */
const WRITE_ROLES = new Set(
  [
    'Administrador',
    'CRM_ADMIN',
    'CRM_EJECUTIVO',
    'Jefe(a) / Administrador(a) de módulo',
    'Analista',
  ].map((role) => role.toLowerCase()),
);

/** Roles de RRHH con permiso de solo lectura. */
const READ_ONLY_ROLES = new Set(
  ['CRM_ANALISTA', 'Asistente'].map((role) => role.toLowerCase()),
);

/**
 * Mapea el rol textual de RRHH al permiso interno del CRM.
 * Desconocido => consulta (más restrictivo).
 */
export function mapRoleToPermission(role: string): CrmPermission {
  const normalized = role.trim().toLowerCase();
  if (WRITE_ROLES.has(normalized)) {
    return 'agente';
  }
  if (READ_ONLY_ROLES.has(normalized)) {
    return 'consulta';
  }
  return 'consulta';
}

export function canWrite(permission: CrmPermission): boolean {
  return permission === 'agente';
}
