import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Accion,
  Canal,
  CategoriaInteraccion,
  EstadoCliente,
  EstadoInteraccion,
  EstadoSeguimiento,
  ReglaSeguimiento,
  Resultado,
  TipoCliente,
  TipoInteraccion,
} from './entities/catalogos.entity';

export interface CatalogosResponse {
  tiposCliente: TipoCliente[];
  categorias: CategoriaInteraccion[];
  tipos: TipoInteraccion[];
  canales: Canal[];
  resultados: Resultado[];
  acciones: Accion[];
  estadosSeguimiento: EstadoSeguimiento[];
  estadosInteraccion: EstadoInteraccion[];
  estadosCliente: EstadoCliente[];
  reglas: ReglaSeguimiento[];
}

/** Catálogos tipificados que alimentan los formularios del CRM. */
@Injectable()
export class CatalogosService {
  constructor(
    @InjectRepository(TipoCliente)
    private readonly tiposCliente: Repository<TipoCliente>,
    @InjectRepository(CategoriaInteraccion)
    private readonly categorias: Repository<CategoriaInteraccion>,
    @InjectRepository(TipoInteraccion)
    private readonly tipos: Repository<TipoInteraccion>,
    @InjectRepository(Canal)
    private readonly canales: Repository<Canal>,
    @InjectRepository(Resultado)
    private readonly resultados: Repository<Resultado>,
    @InjectRepository(Accion)
    private readonly acciones: Repository<Accion>,
    @InjectRepository(EstadoSeguimiento)
    private readonly estados: Repository<EstadoSeguimiento>,
    @InjectRepository(EstadoInteraccion)
    private readonly estadosInteraccion: Repository<EstadoInteraccion>,
    @InjectRepository(EstadoCliente)
    private readonly estadosCliente: Repository<EstadoCliente>,
    @InjectRepository(ReglaSeguimiento)
    private readonly reglas: Repository<ReglaSeguimiento>,
  ) {}

  /** ID del estado (p. ej. "pendiente") según el catálogo cargado. */
  async idEstadoPorCodigo(codigo: string): Promise<number | null> {
    const estado = await this.estados.findOne({ where: { codigo } });
    return estado?.idEstado ?? null;
  }

  async findAll(): Promise<CatalogosResponse> {
    const [
      tiposCliente,
      categorias,
      tipos,
      canales,
      resultados,
      acciones,
      estadosSeguimiento,
      estadosInteraccion,
      estadosCliente,
      reglas,
    ] = await Promise.all([
      this.tiposCliente.find({ order: { idTipoCliente: 'ASC' } }),
      this.categorias.find({ order: { idCategoria: 'ASC' } }),
      this.tipos.find({ order: { idTipo: 'ASC' } }),
      this.canales.find({ order: { idCanal: 'ASC' } }),
      this.resultados.find({ order: { idResultado: 'ASC' } }),
      this.acciones.find({ order: { idAccion: 'ASC' } }),
      this.estados.find({ order: { idEstado: 'ASC' } }),
      this.estadosInteraccion.find({ order: { idEstado: 'ASC' } }),
      this.estadosCliente.find({ order: { idEstado: 'ASC' } }),
      this.reglas.find({ order: { idRegla: 'ASC' } }),
    ]);
    return {
      tiposCliente,
      categorias,
      tipos,
      canales,
      resultados,
      acciones,
      estadosSeguimiento,
      estadosInteraccion,
      estadosCliente,
      reglas,
    };
  }
}
