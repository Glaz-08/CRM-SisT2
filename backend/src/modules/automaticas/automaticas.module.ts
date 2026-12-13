import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../clientes/clientes.module';
import { HistorialModule } from '../historial/historial.module';
import { LecturaModule } from '../lectura/lectura.module';
import { LogisticaModule } from '../logistica/logistica.module';
import { SeguimientosModule } from '../seguimientos/seguimientos.module';
import { EncuestaRecepcion } from './entities/encuesta-recepcion.entity';
import { DeteccionProgramadaService } from './deteccion-programada.service';
import { EncuestasController } from './encuestas.controller';
import { EncuestasService } from './encuestas.service';
import { InteraccionesAutomaticasService } from './interacciones-automaticas.service';

/** Interacciones automáticas (Familia A) y encuesta de recepción. */
@Module({
  imports: [
    TypeOrmModule.forFeature([EncuestaRecepcion]),
    ClientesModule,
    HistorialModule,
    LecturaModule,
    LogisticaModule,
    SeguimientosModule,
  ],
  controllers: [EncuestasController],
  providers: [
    InteraccionesAutomaticasService,
    DeteccionProgramadaService,
    EncuestasService,
  ],
  exports: [InteraccionesAutomaticasService],
})
export class AutomaticasModule {}
