import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventingModule } from '../../common/eventing.module';
import { CatalogosModule } from '../catalogos/catalogos.module';
import { ClientesModule } from '../clientes/clientes.module';
import { HistorialModule } from '../historial/historial.module';
import { Interaccion } from '../interacciones/entities/interaccion.entity';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';
import { Seguimiento } from './entities/seguimiento.entity';
import { AsignacionService } from './asignacion.service';
import { ReglasSeguimientoService } from './reglas-seguimiento.service';
import { SeguimientosController } from './seguimientos.controller';
import { SeguimientosVencidosService } from './seguimientos-vencidos.service';
import { SeguimientosService } from './seguimientos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Seguimiento, SeguimientoEstadoHist, Interaccion]),
    CatalogosModule,
    ClientesModule,
    HistorialModule,
    EventingModule,
  ],
  controllers: [SeguimientosController],
  providers: [
    SeguimientosService,
    ReglasSeguimientoService,
    AsignacionService,
    SeguimientosVencidosService,
  ],
  exports: [
    SeguimientosService,
    ReglasSeguimientoService,
    AsignacionService,
  ],
})
export class SeguimientosModule {}
