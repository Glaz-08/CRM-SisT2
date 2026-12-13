import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../clientes/clientes.module';
import { HistorialModule } from '../historial/historial.module';
import { SeguimientosModule } from '../seguimientos/seguimientos.module';
import { CasosController } from './casos.controller';
import { CasosService } from './casos.service';
import { GrafoService } from './grafo.service';
import { Interaccion } from './entities/interaccion.entity';
import { InteraccionesController } from './interacciones.controller';
import { InteraccionesService } from './interacciones.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Interaccion]),
    ClientesModule,
    HistorialModule,
    SeguimientosModule,
  ],
  controllers: [InteraccionesController, CasosController],
  providers: [InteraccionesService, CasosService, GrafoService],
  exports: [InteraccionesService],
})
export class InteraccionesModule {}
