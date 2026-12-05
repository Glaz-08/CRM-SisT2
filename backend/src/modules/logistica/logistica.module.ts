import { Module } from '@nestjs/common';
import { HttpLogisticaAdapter } from '../../common/adapters/http-logistica.adapter';
import { LOGISTICA_PORT } from '../../common/ports/logistica.port';
import { ClientesModule } from '../clientes/clientes.module';
import { LogisticaController } from './logistica.controller';
import { LogisticaService } from './logistica.service';

@Module({
  imports: [ClientesModule],
  controllers: [LogisticaController],
  providers: [
    LogisticaService,
    {
      provide: LOGISTICA_PORT,
      useClass: HttpLogisticaAdapter,
    },
  ],
  exports: [LogisticaService],
})
export class LogisticaModule {}
