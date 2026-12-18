import { Body, Controller, Post } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { CrearResenaDto } from './dto/crear-resena.dto';
import { ResenaGuardada, ResenasService } from './resenas.service';

/** Calificación de pedidos: solo el cliente autenticado puede calificar los suyos. */
@Controller('resenas')
export class ResenasController {
  constructor(private readonly resenas: ResenasService) {}

  /** El id de cliente nunca se lee del cuerpo: solo puede calificar sus pedidos. */
  @Roles('cliente')
  @Post()
  guardar(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CrearResenaDto,
  ): Promise<ResenaGuardada> {
    return this.resenas.guardar(user.idCliente ?? user.id, dto);
  }
}
