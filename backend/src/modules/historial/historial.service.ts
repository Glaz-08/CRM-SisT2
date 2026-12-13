import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ListHistorialQueryDto } from './dto/list-historial-query.dto';
import { Historial } from './entities/historial.entity';

/** Lee y escribe la vista 360° del cliente en `crm.historial_cliente`. */
@Injectable()
export class HistorialService {
  constructor(
    @InjectRepository(Historial)
    private readonly historialRepository: Repository<Historial>,
  ) {}

  findAll(): Promise<Historial[]> {
    return this.historialRepository.find({
      order: { fecha: 'DESC', idHistorial: 'DESC' },
    });
  }

  async findByCliente(
    idCliente: number,
    filtros: ListHistorialQueryDto = {},
  ): Promise<Historial[]> {
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      throw new BadRequestException(
        'El parámetro "desde" no puede ser posterior a "hasta"',
      );
    }

    const qb = this.historialRepository
      .createQueryBuilder('h')
      .where('h.idCliente = :idCliente', { idCliente })
      .orderBy('h.fecha', 'DESC')
      .addOrderBy('h.idHistorial', 'DESC');

    if (filtros.origen) {
      qb.andWhere('h.origen = :origen', { origen: filtros.origen });
    }
    if (filtros.tipoEvento) {
      qb.andWhere('h.tipoEvento = :tipoEvento', {
        tipoEvento: filtros.tipoEvento,
      });
    }
    if (filtros.idPedido != null) {
      qb.andWhere('h.origenId = :origenId', {
        origenId: String(filtros.idPedido),
      });
    }
    if (filtros.desde) {
      qb.andWhere('h.fecha >= :desde', { desde: filtros.desde });
    }
    if (filtros.hasta) {
      qb.andWhere('h.fecha <= :hasta', { hasta: filtros.hasta });
    }

    return qb.getMany();
  }

  /**
   * Permite participar de la transacción de otro módulo (mismo EntityManager).
   * Si no se pasa manager, usa la conexión normal.
   */
  async registrar(
    entry: Partial<Historial>,
    manager?: EntityManager,
  ): Promise<Historial> {
    const repository = manager
      ? manager.getRepository(Historial)
      : this.historialRepository;

    return repository.save(repository.create(entry));
  }
}
