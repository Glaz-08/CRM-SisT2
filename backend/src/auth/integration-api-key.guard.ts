import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

/** Exige la clave compartida en la ingesta cuando INTEGRATION_API_KEY está configurada. */
@Injectable()
export class IntegrationApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('INTEGRATION_API_KEY')?.trim();
    if (!expected) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = request.headers['x-api-key'];
    const fromHeader = Array.isArray(apiKey) ? apiKey[0] : apiKey;
    const fromBearer =
      request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const received = fromHeader ?? fromBearer;

    if (!received || !safeEqual(received, expected)) {
      throw new UnauthorizedException('Clave de integración inválida');
    }

    return true;
  }
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
