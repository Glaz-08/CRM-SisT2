import { Module } from '@nestjs/common';
import { ClientesModule } from '../clientes/clientes.module';
import { LecturaModule } from '../lectura/lectura.module';
import { LogisticaModule } from '../logistica/logistica.module';
import { FichaClienteService } from './ficha-cliente.service';
import { FichaController } from './ficha.controller';

@Module({
  imports: [ClientesModule, LecturaModule, LogisticaModule],
  controllers: [FichaController],
  providers: [FichaClienteService],
  exports: [FichaClienteService],
})
export class FichaModule {}
