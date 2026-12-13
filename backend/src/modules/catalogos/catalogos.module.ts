import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogosAdminController } from './catalogos-admin.controller';
import { CatalogosAdminService } from './catalogos-admin.service';
import { CatalogosController } from './catalogos.controller';
import { CatalogosService } from './catalogos.service';
import {
  Accion,
  Canal,
  CategoriaInteraccion,
  EstadoCliente,
  EstadoInteraccion,
  EstadoSeguimiento,
  ReglaSeguimiento,
  Resultado,
  TipoCliente,
  TipoInteraccion,
} from './entities/catalogos.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TipoCliente,
      CategoriaInteraccion,
      TipoInteraccion,
      Canal,
      Resultado,
      Accion,
      EstadoSeguimiento,
      EstadoInteraccion,
      EstadoCliente,
      ReglaSeguimiento,
    ]),
  ],
  controllers: [CatalogosController, CatalogosAdminController],
  providers: [CatalogosService, CatalogosAdminService],
  exports: [CatalogosService],
})
export class CatalogosModule {}
