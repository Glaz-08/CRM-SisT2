import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toBoolean } from '../common/config/env';
import {
  CLIENTE_MAESTRO_PORT,
  MaestroNoDisponibleError,
} from '../common/ports/maestro.port';
import type { ClienteMaestroPort } from '../common/ports/maestro.port';
import { ClienteCredencial } from './entities/cliente-credencial.entity';
import { mapRoleToPermission } from './roles';
import type { AuthenticatedUser, RrhhLoginResponse } from './auth.types';
import { verifyPassword } from './cliente-credencial.util';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
    @InjectRepository(ClienteCredencial)
    private readonly credenciales: Repository<ClienteCredencial>,
    @Inject(CLIENTE_MAESTRO_PORT)
    private readonly clientes: ClienteMaestroPort,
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
    this.logger.log(`RRHH -> POST ${baseUrl}/auth/login (usuario=${username})`);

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
      this.logger.warn(`RRHH <- HTTP 401 para ${username}`);
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    if (!response.ok || !body || typeof body !== 'object') {
      this.logger.warn(
        `RRHH <- HTTP ${response.status} sin cuerpo válido (${baseUrl})`,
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
   * Valida credenciales de cliente contra `crm.cliente_credencial`.
   *
   * La tabla real se indexa por correo: se resuelve el `id_cliente` recibido
   * (`usuario`) contra `master.cliente`, se toma su correo y se busca la
   * credencial activa por email. Emite un JWT con permiso `cliente`.
   */
  async validateCliente(
    usuario: string,
    password: string,
  ): Promise<{ accessToken: string; user: AuthenticatedUser }> {
    const idCliente = Number(usuario.trim());
    if (!Number.isInteger(idCliente) || idCliente < 1) {
      throw new UnauthorizedException('Credenciales de cliente inválidas');
    }

    let cliente;
    try {
      cliente = await this.clientes.findById(idCliente);
    } catch (error) {
      if (error instanceof MaestroNoDisponibleError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }

    if (!cliente || !cliente.email) {
      throw new UnauthorizedException('Credenciales de cliente inválidas');
    }

    const credencial = await this.credenciales.findOne({
      where: { email: cliente.email, activo: true },
    });

    if (
      !credencial ||
      !credencial.activo ||
      !(await verifyPassword(password, credencial.passwordHash))
    ) {
      this.logger.warn(`Cliente ${idCliente}: credenciales inválidas`);
      throw new UnauthorizedException('Credenciales de cliente inválidas');
    }

    const user: AuthenticatedUser = {
      id: idCliente,
      idCliente,
      username: String(idCliente),
      role: 'Cliente',
      tipo: 'cliente',
      source: 'db',
      permission: 'cliente',
    };
    const accessToken = await this.jwtService.signAsync({
      sub: idCliente,
      username: String(idCliente),
      role: 'Cliente',
      idCliente,
      tipo: 'cliente',
      source: 'db',
    });

    this.logger.log(`Cliente ${idCliente} autenticado en CRM`);
    return { accessToken, user };
  }
}
