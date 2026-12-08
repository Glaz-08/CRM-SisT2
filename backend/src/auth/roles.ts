import type { CrmPermission } from './auth.types';

/** Nombres exactos que no siguen el patrón `JEFE_MODULO` de `rrhh.rol`. */
const WRITE_ROLES = new Set(['administrador', 'crm_admin', 'crm_ejecutivo']);
const READ_ONLY_ROLES = new Set(['crm_analista']);

/**
 * Mapea el rol textual de RRHH al permiso interno del CRM.
 * `rrhh.rol` usa nombres como `JEFE_VENTAS` o `ASISTENTE_COMPRAS`: el sufijo se ignora.
 * Desconocido => consulta (más restrictivo).
 */
export function mapRoleToPermission(role: string): CrmPermission {
  const normalized = role.trim().toLowerCase();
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
