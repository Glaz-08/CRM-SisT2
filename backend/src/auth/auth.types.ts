/** Usuario autenticado extraído del JWT emitido por RRHH. */
export type CrmPermission = 'agente' | 'consulta';

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: string;
  employeeId: number;
  source: 'demo' | 'db' | string;
  permission: CrmPermission;
}

export interface RrhhLoginResponse {
  accessToken: string;
  user: {
    id: number;
    username: string;
    role: string;
    employeeId: number;
    source: string;
  };
}
