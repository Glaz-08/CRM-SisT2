import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogosController } from './catalogos.controller';
import { CatalogosService } from './catalogos.service';
import {
  Accion,
  Canal,
  CategoriaInteraccion,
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
      ReglaSeguimiento,
    ]),
  ],
  controllers: [CatalogosController],
  providers: [CatalogosService],
  exports: [CatalogosService],
})
export class CatalogosModule {}
