import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../modules/clientes/clientes.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CredencialesController } from './credenciales.controller';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { ClienteCredencial } from './entities/cliente-credencial.entity';
import { ClientesModule } from '../modules/clientes/clientes.module';

@Global()
@Module({
  imports: [
    ClientesModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
      }),
    }),
    TypeOrmModule.forFeature([ClienteCredencial]),
    ClientesModule,
  ],
  controllers: [AuthController, CredencialesController],
  providers: [
    AuthService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
