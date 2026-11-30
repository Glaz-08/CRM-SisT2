import { mapRoleToPermission, canWrite } from './roles';

describe('mapRoleToPermission', () => {
  it('mapea roles operativos a agente', () => {
    expect(mapRoleToPermission('CRM_EJECUTIVO')).toBe('agente');
    expect(mapRoleToPermission('CRM_ADMIN')).toBe('agente');
    expect(mapRoleToPermission('Administrador')).toBe('agente');
  });

  it('mapea roles de solo lectura a consulta', () => {
    expect(mapRoleToPermission('CRM_ANALISTA')).toBe('consulta');
    expect(mapRoleToPermission('Asistente')).toBe('consulta');
  });

  it('trata roles desconocidos como consulta', () => {
    expect(mapRoleToPermission('AlgoRaro')).toBe('consulta');
  });

  it('canWrite solo permite agente', () => {
    expect(canWrite('agente')).toBe(true);
    expect(canWrite('consulta')).toBe(false);
  });
});
