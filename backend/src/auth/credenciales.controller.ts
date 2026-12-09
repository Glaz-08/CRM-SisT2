import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { ValidarCredencialDto } from './dto/validar-credencial.dto';
import { IntegrationApiKeyGuard } from './integration-api-key.guard';
import { Public } from './public.decorator';

/**
 * Validador de credenciales de cliente para E-Commerce.
 * Mantiene el contrato { ok, id_cliente, motivo } que ya consume ese módulo.
 */
@Public()
@Controller('v1/credenciales')
@UseGuards(IntegrationApiKeyGuard)
export class CredencialesController {
  constructor(private readonly authService: AuthService) {}

  @Post('validar')
  @HttpCode(HttpStatus.OK)
  async validar(@Body() dto: ValidarCredencialDto) {
    try {
      const { user } = await this.authService.validateCliente(
        dto.usuario,
        dto.password,
      );
      return { ok: true, id_cliente: user.idCliente };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        return { ok: false, motivo: 'credenciales_invalidas' };
      }
      throw error;
    }
  }
}
