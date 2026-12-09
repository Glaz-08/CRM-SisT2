import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { ClientLoginDto } from './dto/client-login.dto';
import { LoginDto } from './dto/login.dto';
import { Public } from './public.decorator';
import type { AuthenticatedUser } from './auth.types';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.username, dto.password);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('clientes/login')
  loginCliente(@Body() dto: ClientLoginDto) {
    return this.authService.validateCliente(dto.usuario, dto.password);
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }
}
