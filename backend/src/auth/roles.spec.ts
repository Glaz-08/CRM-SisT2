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

  it('ignora el sufijo de módulo de rrhh.rol', () => {
    expect(mapRoleToPermission('ANALISTA_VENTAS')).toBe('agente');
    expect(mapRoleToPermission('JEFE_COMPRAS')).toBe('agente');
    expect(mapRoleToPermission('ASISTENTE_COMPRAS')).toBe('consulta');
    expect(mapRoleToPermission('CONSULTA_BODEGA')).toBe('consulta');
  });

  it('reconoce el rol CRM de solo lectura y normaliza espacios', () => {
    expect(mapRoleToPermission('CRM_ANALISTA')).toBe('consulta');
    expect(mapRoleToPermission('  asistente  ')).toBe('consulta');
    expect(mapRoleToPermission('xconsulta')).toBe('consulta');
    expect(mapRoleToPermission('ayudante_asistente')).toBe('consulta');
  });

  it('trata roles desconocidos como consulta', () => {
    expect(mapRoleToPermission('AlgoRaro')).toBe('consulta');
  });

  it('canWrite solo permite agente', () => {
    expect(canWrite('agente')).toBe(true);
    expect(canWrite('consulta')).toBe(false);
  });
});
