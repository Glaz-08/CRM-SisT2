import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mapRoleToPermission } from './roles';
import type { RrhhLoginResponse } from './auth.types';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly config: ConfigService) {}

  /**
   * Proxy de login hacia RRHH.
   * Útil en Docker: el browser habla solo con el CRM y el contenedor llama a RRHH.
   */
  async login(
    username: string,
    password: string,
  ): Promise<RrhhLoginResponse & { permission: string }> {
    const baseUrl = this.config
      .get<string>('RRHH_AUTH_URL', 'http://localhost:3001')
      .replace(/\/$/, '');
    const timeout = Number(this.config.get<string>('HTTP_TIMEOUT_MS', '3000'));

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/auth/login`, {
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
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (!response.ok || !body || typeof body !== 'object') {
      throw new ServiceUnavailableException(
        `RRHH respondió HTTP ${response.status}`,
      );
    }

    const data = body as RrhhLoginResponse;
    if (!data.accessToken || !data.user) {
      throw new ServiceUnavailableException(
        'RRHH no devolvió accessToken/user',
      );
    }

    return {
      ...data,
      permission: mapRoleToPermission(data.user.role),
    };
  }
}
