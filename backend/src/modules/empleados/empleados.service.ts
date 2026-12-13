import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  EmpleadoPerfil,
  type TipoEmpleado,
} from './entities/empleado-perfil.entity';

/** Perfiles de ejecutivos: fuente de los permisos por familia. */
@Injectable()
export class EmpleadosService {
  constructor(
    @InjectRepository(EmpleadoPerfil)
    private readonly perfiles: Repository<EmpleadoPerfil>,
  ) {}

  findAll(): Promise<EmpleadoPerfil[]> {
    return this.perfiles.find({ order: { idEmpleado: 'ASC' } });
  }

  /** Sin perfil asignado el ejecutivo se considera interno (Familia B). */
  async findTipo(idEmpleado: number): Promise<TipoEmpleado> {
    const perfil = await this.perfiles.findOneBy({ idEmpleado });
    return perfil?.tipo ?? 'interno';
  }

  async upsert(idEmpleado: number, tipo: TipoEmpleado): Promise<EmpleadoPerfil> {
    await this.perfiles.upsert(
      { idEmpleado, tipo, fechaActualizacion: new Date() },
      { conflictPaths: ['idEmpleado'] },
    );
    return this.perfiles.findOneByOrFail({ idEmpleado });
  }
}
