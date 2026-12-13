import { Module } from '@nestjs/common';
import { AutomaticasModule } from '../automaticas/automaticas.module';
import { HistorialModule } from '../historial/historial.module';
import { EcommerceIntegracionController } from './ecommerce.controller';
import { IntegracionController } from './integracion.controller';
import { IntegracionListener } from './integracion.listener';
import { IntegracionService } from './integracion.service';
import { EventLogService } from './event-log.service';

/** Ingesta de eventos y bitácora en memoria para la demo. */
@Module({
  imports: [AutomaticasModule, HistorialModule],
  controllers: [IntegracionController, EcommerceIntegracionController],
  providers: [IntegracionService, IntegracionListener, EventLogService],
  exports: [EventLogService],
})
export class IntegracionModule {}
