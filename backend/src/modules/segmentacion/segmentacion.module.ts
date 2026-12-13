import { Module } from '@nestjs/common';
import { ClientesModule } from '../clientes/clientes.module';
import { LecturaModule } from '../lectura/lectura.module';
import { SegmentacionController } from './segmentacion.controller';
import { SegmentacionService } from './segmentacion.service';

@Module({
  imports: [ClientesModule, LecturaModule],
  controllers: [SegmentacionController],
  providers: [SegmentacionService],
  exports: [SegmentacionService],
})
export class SegmentacionModule {}
