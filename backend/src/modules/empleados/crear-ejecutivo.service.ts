import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateEjecutivoDto } from './dto/create-ejecutivo.dto';
import { EmpleadoPerfil } from './entities/empleado-perfil.entity';

export interface EjecutivoCreado {
  idEmpleado: number;
  email: string;
  role: 'CRM_EJECUTIVO' | 'CRM_ANALISTA';
  tipo: 'interno' | 'externo' | null;
}

/**
 * Alta de empleados CRM (ejecutivos y analistas) delegando el usuario y el rol
 * a RRHH. No escribe en el esquema rrhh: usa su API con el token del administrador.
 */
@Injectable()
export class CrearEjecutivoService {
  private readonly logger = new Logger(CrearEjecutivoService.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(EmpleadoPerfil)
    private readonly perfiles: Repository<EmpleadoPerfil>,
  ) {}

  async crear(
    dto: CreateEjecutivoDto,
    authorization: string | undefined,
  ): Promise<EjecutivoCreado> {
    const baseUrl = this.config
      .get<string>('RRHH_API_URL')
      ?.replace(/\/+$/, '');
    if (!baseUrl) {
      throw new ServiceUnavailableException(
        'RRHH_API_URL no está configurada en el CRM',
      );
    }
    if (dto.role === 'CRM_EJECUTIVO' && !dto.tipo) {
      throw new BadRequestException(
        'Selecciona el perfil interno o externo del ejecutivo',
      );
    }
    if (dto.role === 'CRM_EJECUTIVO') {
      const tablas = await this.perfiles.query<
        { tabla: string | null }[]
      >("SELECT to_regclass('crm.empleado_perfil') AS tabla");
      if (!tablas[0]?.tabla) {
        throw new ServiceUnavailableException(
          'Falta crm.empleado_perfil: aplica las migraciones del CRM antes de crear ejecutivos',
        );
      }
    }

    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '5000'));
    const authorizationFinal =
      (await this.tokenDeServicio(baseUrl, timeout)) ?? authorization;
    if (!authorizationFinal) {
      throw new UnauthorizedException(
        'Falta el token de RRHH para crear el usuario',
      );
    }
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/hr/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authorizationFinal,
        },
        body: JSON.stringify({
          name: dto.nombre,
          surname: dto.apellido,
          rut: dto.rut,
          email: dto.email.trim().toLowerCase(),
          password: dto.password,
          role: dto.role,
        }),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo crear el ejecutivo en RRHH: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ServiceUnavailableException(
        'No se pudo contactar RRHH para crear el ejecutivo',
      );
    }

    const body = (await response.json().catch(() => null)) as
      | { message?: unknown; employeeId?: unknown; id?: unknown }
      | null;

    if (response.status === 401) {
      throw new UnauthorizedException(
        'La sesión de RRHH expiró; vuelve a iniciar sesión',
      );
    }
    if (response.status === 403) {
      throw new ForbiddenException(
        'Tu usuario no tiene permisos de administración en RRHH para crear usuarios',
      );
    }
    if (response.status === 409) {
      throw new ConflictException(
        'El correo o RUT ya existe en RRHH',
      );
    }
    if (!response.ok) {
      const detalle = this.mensaje(body?.message);
      this.logger.warn(`RRHH rechazó el alta: ${response.status} ${detalle}`);
      throw new BadRequestException(
        detalle || `RRHH respondió HTTP ${response.status}`,
      );
    }

    const idEmpleado = Number(body?.employeeId ?? body?.id);
    if (!Number.isInteger(idEmpleado) || idEmpleado < 1) {
      throw new ServiceUnavailableException(
        'RRHH creó el usuario pero no devolvió un employeeId válido',
      );
    }

    if (dto.role === 'CRM_EJECUTIVO' && dto.tipo) {
      await this.perfiles.upsert(
        { idEmpleado, tipo: dto.tipo, fechaActualizacion: new Date() },
        { conflictPaths: ['idEmpleado'] },
      );
    }

    return {
      idEmpleado,
      email: dto.email.trim().toLowerCase(),
      role: dto.role,
      tipo: dto.role === 'CRM_EJECUTIVO' ? (dto.tipo ?? null) : null,
    };
  }

  /**
   * Token de una cuenta de servicio RRHH (opcional). Permite que un CRM_ADMIN
   * sin rol de administrador en RRHH pueda crear ejecutivos.
   */
  private async tokenDeServicio(
    baseUrl: string,
    timeout: number,
  ): Promise<string | undefined> {
    const username = this.config.get<string>('RRHH_ADMIN_USER')?.trim();
    const password = this.config.get<string>('RRHH_ADMIN_PASSWORD');
    if (!username || !password) return undefined;

    try {
      const response = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) {
        this.logger.warn(
          `La cuenta de servicio RRHH no pudo iniciar sesión (HTTP ${response.status})`,
        );
        return undefined;
      }
      const body = (await response.json()) as { accessToken?: unknown };
      return typeof body.accessToken === 'string'
        ? `Bearer ${body.accessToken}`
        : undefined;
    } catch (error) {
      this.logger.warn(
        `No se pudo autenticar la cuenta de servicio RRHH: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return undefined;
    }
  }

  private mensaje(valor: unknown): string {
    if (typeof valor === 'string') return valor;
    if (Array.isArray(valor)) return valor.join('; ');
    return '';
  }
}
