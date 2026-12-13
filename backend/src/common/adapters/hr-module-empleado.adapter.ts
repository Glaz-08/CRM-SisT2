/* eslint-disable @typescript-eslint/no-base-to-string */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmpleadoMaestro,
  EmpleadoMaestroPort,
  MaestroNoDisponibleError,
} from '../ports/maestro.port';

interface RrhhModuleUser {
  employeeId: number;
  name: string;
  roles: string[];
}

/**
 * Maestro de empleados del CRM leído de la API de módulos de RRHH.
 * Reemplaza al mock (solo IDs 1-3), que hacía que ningún ejecutivo real
 * (8, 10, 28, 29) pudiera crear interacciones.
 */
@Injectable()
export class HrModuleEmpleadoAdapter implements EmpleadoMaestroPort {
  private readonly logger = new Logger(HrModuleEmpleadoAdapter.name);
  private usuarios: RrhhModuleUser[] | null = null;
  private expira = 0;

  constructor(private readonly config: ConfigService) {}

  private get cacheMs(): number {
    const raw = Number(this.config.get<string>('RRHH_USERS_CACHE_MS', '15000'));
    return Number.isFinite(raw) && raw > 0 ? raw : 15000;
  }

  async findAll(): Promise<EmpleadoMaestro[]> {
    return (await this.getUsuarios()).map((usuario) => this.toMaestro(usuario));
  }

  async findById(id: number): Promise<EmpleadoMaestro | null> {
    const usuarios = await this.getUsuarios();
    const usuario = usuarios.find((item) => item.employeeId === id);
    return usuario ? this.toMaestro(usuario) : null;
  }

  private toMaestro(usuario: RrhhModuleUser): EmpleadoMaestro {
    return {
      idEmpleado: usuario.employeeId,
      nombre: usuario.name,
      cargo: usuario.roles.length ? usuario.roles.join(', ') : null,
    };
  }

  private async getUsuarios(): Promise<RrhhModuleUser[]> {
    if (this.usuarios && this.expira > Date.now()) return this.usuarios;

    const baseUrl = this.config
      .get<string>('RRHH_API_URL')
      ?.replace(/\/+$/, '');
    const apiKey = this.config.get<string>('RRHH_MODULE_API_KEY')?.trim();
    if (!baseUrl || !apiKey) {
      throw new MaestroNoDisponibleError(
        'RRHH_API_URL o RRHH_MODULE_API_KEY no están configurados',
      );
    }

    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '3000'));
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/hr/modules/crm/users`, {
        headers: {
          Accept: 'application/json',
          'X-Caller-Module': 'crm',
          'X-Module-API-Key': apiKey,
        },
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo consultar RRHH: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new MaestroNoDisponibleError(
        'No se pudo consultar los usuarios de RRHH para el CRM',
      );
    }

    if (!response.ok) {
      throw new MaestroNoDisponibleError(
        `RRHH respondió HTTP ${response.status} al consultar usuarios del CRM`,
      );
    }

    const raw = (await response.json()) as unknown;
    if (!Array.isArray(raw)) {
      throw new MaestroNoDisponibleError(
        'RRHH devolvió una lista de usuarios inválida',
      );
    }

    const usuarios = raw.filter((item): item is RrhhModuleUser => {
      if (!item || typeof item !== 'object') return false;
      const user = item as Record<string, unknown>;
      return (
        Number.isInteger(user.employeeId) &&
        Number(user.employeeId) > 0 &&
        typeof user.name === 'string' &&
        Array.isArray(user.roles) &&
        user.roles.every((role) => typeof role === 'string')
      );
    });

    this.usuarios = usuarios;
    this.expira = Date.now() + this.cacheMs;
    return usuarios;
  }
}
