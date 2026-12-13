import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CreateAccionDto,
  CreateCanalDto,
  CreateEstadoDto,
  CreateResultadoDto,
  CreateTipoDto,
  UpdateAccionDto,
  UpdateCanalDto,
  UpdateEstadoDto,
  UpdateResultadoDto,
  UpdateTipoDto,
} from './dto/catalogo-admin.dto';
import {
  Accion,
  Canal,
  EstadoSeguimiento,
  Resultado,
  TipoInteraccion,
} from './entities/catalogos.entity';

/** Alta y mantenimiento de catálogos (solo Administrador / CRM_ADMIN). */
@Injectable()
export class CatalogosAdminService {
  constructor(
    @InjectRepository(Canal)
    private readonly canales: Repository<Canal>,
    @InjectRepository(TipoInteraccion)
    private readonly tipos: Repository<TipoInteraccion>,
    @InjectRepository(Resultado)
    private readonly resultados: Repository<Resultado>,
    @InjectRepository(Accion)
    private readonly acciones: Repository<Accion>,
    @InjectRepository(EstadoSeguimiento)
    private readonly estados: Repository<EstadoSeguimiento>,
  ) {}

  crearCanal(dto: CreateCanalDto): Promise<Canal> {
    return this.persistir(() => this.canales.save(this.canales.create(dto)));
  }

  async actualizarCanal(id: number, dto: UpdateCanalDto): Promise<Canal> {
    const fila = await this.canales.findOneBy({ idCanal: id });
    if (!fila) throw new NotFoundException(`Canal ${id} no encontrado`);
    Object.assign(fila, dto);
    return this.persistir(() => this.canales.save(fila));
  }

  crearTipo(dto: CreateTipoDto): Promise<TipoInteraccion> {
    return this.persistir(() => this.tipos.save(this.tipos.create(dto)));
  }

  async actualizarTipo(
    id: number,
    dto: UpdateTipoDto,
  ): Promise<TipoInteraccion> {
    const fila = await this.tipos.findOneBy({ idTipo: id });
    if (!fila) throw new NotFoundException(`Tipo ${id} no encontrado`);
    Object.assign(fila, dto);
    return this.persistir(() => this.tipos.save(fila));
  }

  crearResultado(dto: CreateResultadoDto): Promise<Resultado> {
    return this.persistir(() =>
      this.resultados.save(this.resultados.create(dto)),
    );
  }

  async actualizarResultado(
    id: number,
    dto: UpdateResultadoDto,
  ): Promise<Resultado> {
    const fila = await this.resultados.findOneBy({ idResultado: id });
    if (!fila) throw new NotFoundException(`Resultado ${id} no encontrado`);
    Object.assign(fila, dto);
    return this.persistir(() => this.resultados.save(fila));
  }

  crearAccion(dto: CreateAccionDto): Promise<Accion> {
    return this.persistir(() => this.acciones.save(this.acciones.create(dto)));
  }

  async actualizarAccion(id: number, dto: UpdateAccionDto): Promise<Accion> {
    const fila = await this.acciones.findOneBy({ idAccion: id });
    if (!fila) throw new NotFoundException(`Acción ${id} no encontrada`);
    Object.assign(fila, dto);
    return this.persistir(() => this.acciones.save(fila));
  }

  crearEstado(dto: CreateEstadoDto): Promise<EstadoSeguimiento> {
    return this.persistir(() => this.estados.save(this.estados.create(dto)));
  }

  async actualizarEstado(
    id: number,
    dto: UpdateEstadoDto,
  ): Promise<EstadoSeguimiento> {
    const fila = await this.estados.findOneBy({ idEstado: id });
    if (!fila) throw new NotFoundException(`Estado ${id} no encontrado`);
    Object.assign(fila, dto);
    return this.persistir(() => this.estados.save(fila));
  }

  private async persistir<T>(accion: () => Promise<T>): Promise<T> {
    try {
      return await accion();
    } catch (error) {
      const codigo = (error as { driverError?: { code?: string } })
        .driverError?.code;
      if (codigo === '23505') {
        throw new ConflictException('El código del catálogo ya existe');
      }
      throw error;
    }
  }
}
