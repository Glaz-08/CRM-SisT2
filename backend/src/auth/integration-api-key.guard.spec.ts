import 'reflect-metadata';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IntegrationApiKeyGuard } from './integration-api-key.guard';

function context(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

function guard(key?: string): IntegrationApiKeyGuard {
  const config = {
    get: (name: string) => (name === 'INTEGRATION_API_KEY' ? key : undefined),
  } as unknown as ConfigService;
  return new IntegrationApiKeyGuard(config);
}

describe('IntegrationApiKeyGuard', () => {
  it('permite la ingesta cuando no hay clave configurada', () => {
    expect(guard().canActivate(context({}))).toBe(true);
  });

  it('acepta X-API-Key con espacios circundantes', () => {
    expect(
      guard(' secreta ').canActivate(context({ 'x-api-key': 'secreta' })),
    ).toBe(true);
  });

  it('acepta Authorization: Bearer', () => {
    expect(
      guard('secreta').canActivate(
        context({ authorization: 'Bearer secreta' }),
      ),
    ).toBe(true);
  });

  it('rechaza peticiones sin clave', () => {
    expect(() => guard('secreta').canActivate(context({}))).toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza una clave distinta', () => {
    expect(() =>
      guard('secreta').canActivate(context({ 'x-api-key': 'otra' })),
    ).toThrow(UnauthorizedException);
  });

  it('rechaza un Bearer con otro valor', () => {
    expect(() =>
      guard('secreta').canActivate(context({ authorization: 'Bearer otra' })),
    ).toThrow('Clave de integración inválida');
  });

  it('exige que el Bearer sea el valor completo', () => {
    for (const authorization of [
      'Basic Bearer secreta',
      'Bearer secreta extra',
      'Bearer s',
    ]) {
      expect(() =>
        guard('secreta').canActivate(context({ authorization })),
      ).toThrow(UnauthorizedException);
    }
  });
});
