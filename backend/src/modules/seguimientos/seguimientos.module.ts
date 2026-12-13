import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventingModule } from '../../common/eventing.module';
import { CatalogosModule } from '../catalogos/catalogos.module';
import { HistorialModule } from '../historial/historial.module';
import { Interaccion } from '../interacciones/entities/interaccion.entity';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';
import { Seguimiento } from './entities/seguimiento.entity';
import { ReglasSeguimientoService } from './reglas-seguimiento.service';
import { SeguimientosController } from './seguimientos.controller';
import { SeguimientosService } from './seguimientos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Seguimiento, SeguimientoEstadoHist, Interaccion]),
    CatalogosModule,
    HistorialModule,
    EventingModule,
  ],
  controllers: [SeguimientosController],
  providers: [SeguimientosService, ReglasSeguimientoService],
  exports: [SeguimientosService, ReglasSeguimientoService],
})
export class SeguimientosModule {}
