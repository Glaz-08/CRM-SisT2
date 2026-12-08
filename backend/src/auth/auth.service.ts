import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { toBoolean } from '../common/config/env';
import { mapRoleToPermission } from './roles';
import type { AuthenticatedUser, RrhhLoginResponse } from './auth.types';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Proxy de login hacia RRHH.
   * Útil en Docker: el browser habla solo con el CRM y el contenedor llama a RRHH.
   */
  async login(
    username: string,
    password: string,
  ): Promise<RrhhLoginResponse & { permission: string }> {
    if (!toBoolean(this.config.get<string>('AUTH_ENABLED'), false)) {
      this.logger.warn('AUTH_ENABLED=false: sesión demo, RRHH no requerido');
      return {
        accessToken: 'demo-token',
        user: {
          id: 1,
          username,
          role: 'Administrador',
          employeeId: 1,
          source: 'demo',
        },
        permission: 'agente',
      };
    }

    const baseUrl = this.config
      .get<string>('RRHH_AUTH_URL', 'http://localhost:3000')
      .replace(/\/$/, '');
    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '3000'));
    const url = `${baseUrl}/auth/login`;
    this.logger.log(`RRHH -> POST ${url} (usuario=${username})`);

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo contactar RRHH en ${baseUrl}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ServiceUnavailableException(
        'RRHH no está disponible. Levanta Lesgo-RRHH en el puerto configurado.',
      );
    }

    const body = (await response.json().catch(() => null)) as unknown;

    if (response.status === 401) {
      this.logger.warn(`RRHH <- HTTP 401 para ${username}`);
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (!response.ok || !body || typeof body !== 'object') {
      this.logger.warn(
        `RRHH <- HTTP ${response.status} sin cuerpo válido (${url})`,
      );
      throw new ServiceUnavailableException(
        `RRHH respondió HTTP ${response.status}`,
      );
    }

    const data = body as RrhhLoginResponse;
    if (!data.accessToken || !data.user) {
      this.logger.warn(`RRHH <- HTTP ${response.status} sin accessToken/user`);
      throw new ServiceUnavailableException(
        'RRHH no devolvió accessToken/user',
      );
    }

    this.logger.log(
      `RRHH <- autenticado ${data.user.username} (employeeId=${data.user.employeeId}, role=${data.user.role}, source=${data.user.source})`,
    );

    return {
      ...data,
      permission: mapRoleToPermission(data.user.role),
    };
  }

  /**
   * Valida credenciales de cliente contra el servicio externo y emite un JWT
   * de cliente con permiso `cliente` (solo lectura de su propio id).
   */
  async validateCliente(
    usuario: string,
    password: string,
  ): Promise<{ accessToken: string; user: AuthenticatedUser }> {
    const baseUrl = this.config
      .get<string>('AUTH_VALIDATOR_URL', '')
      .replace(/\/$/, '');
    const token = this.config.get<string>('AUTH_VALIDATOR_TOKEN');
    if (!baseUrl || !token) {
      throw new ServiceUnavailableException(
        'AUTH_VALIDATOR_URL y AUTH_VALIDATOR_TOKEN deben estar configurados',
      );
    }

    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '3000'));

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/credenciales/validar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Request-Id': randomUUID(),
        },
        body: JSON.stringify({ origen: 'crm', usuario, password }),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      this.logger.warn(
        `No se pudo contactar el validador de clientes en ${baseUrl}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw new ServiceUnavailableException(
        'El validador de clientes no está disponible',
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new UnauthorizedException('Credenciales de cliente inválidas');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException(
        `El validador respondió HTTP ${response.status}`,
      );
    }

    const body = (await response.json().catch(() => null)) as unknown;
    const data =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    // El contrato de respuesta aún no está confirmado; aceptar ambos nombres aquí.
    const idCliente = Number(data.id_cliente ?? data.idCliente);

    if (!Number.isInteger(idCliente) || idCliente < 1) {
      throw new ServiceUnavailableException(
        'El validador no devolvió un idCliente válido',
      );
    }

    const user: AuthenticatedUser = {
      id: idCliente,
      idCliente,
      username: usuario,
      role: 'Cliente',
      tipo: 'cliente',
      source: 'validator',
      permission: 'cliente',
    };
    const accessToken = await this.jwtService.signAsync({
      sub: idCliente,
      username: usuario,
      role: 'Cliente',
      idCliente,
      tipo: 'cliente',
      source: 'validator',
    });

    return { accessToken, user };
  }
}
