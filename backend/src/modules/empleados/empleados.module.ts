import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientesModule } from '../clientes/clientes.module';
import { CrearEjecutivoService } from './crear-ejecutivo.service';
import { EmpleadoPerfil } from './entities/empleado-perfil.entity';
import { EmpleadosController } from './empleados.controller';
import { EmpleadosService } from './empleados.service';

@Module({
  imports: [TypeOrmModule.forFeature([EmpleadoPerfil]), ClientesModule],
  controllers: [EmpleadosController],
  providers: [EmpleadosService, CrearEjecutivoService],
  exports: [EmpleadosService],
})
export class EmpleadosModule {}
