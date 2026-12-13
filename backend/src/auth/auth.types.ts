/** Usuario autenticado: empleado (JWT de RRHH) o cliente (validador externo). */
export type CrmPermission = 'agente' | 'consulta' | 'cliente';

/** Perfil del ejecutivo: define si gestiona la Familia A o la B. */
export type PerfilEmpleado = 'interno' | 'externo';

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: string;
  /** Roles vigentes leídos de RRHH (nunca tomados del payload del token). */
  roles?: string[];
  employeeId?: number;
  perfil?: PerfilEmpleado;
  idCliente?: number;
  tipo: 'empleado' | 'cliente';
  source: string;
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
