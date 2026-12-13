import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Historial } from './entities/historial.entity';
import { HistorialService } from './historial.service';

function makeService() {
  const qb = {
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
  };
  const repo = { createQueryBuilder: jest.fn(() => qb) };
  return {
    service: new HistorialService(repo as unknown as Repository<Historial>),
    qb,
  };
}

describe('HistorialService.findByCliente', () => {
  it('aplica origen, tipo, pedido y rango de fechas (2C.4)', async () => {
    const { service, qb } = makeService();

    await service.findByCliente(1, {
      origen: 'Postventa',
      tipoEvento: 'interaccion_reclamo_creado',
      idPedido: 16,
      desde: '2026-12-01',
      hasta: '2026-12-31',
    });

    expect(qb.where).toHaveBeenCalledWith('h.idCliente = :idCliente', {
      idCliente: 1,
    });
    expect(qb.andWhere).toHaveBeenCalledWith('h.origen = :origen', {
      origen: 'Postventa',
    });
    expect(qb.andWhere).toHaveBeenCalledWith(
      'h.tipoEvento = :tipoEvento',
      { tipoEvento: 'interaccion_reclamo_creado' },
    );
    expect(qb.andWhere).toHaveBeenCalledWith('h.origenId = :origenId', {
      origenId: '16',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('h.fecha >= :desde', {
      desde: '2026-12-01',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('h.fecha <= :hasta', {
      hasta: '2026-12-31',
    });
  });

  it('rechaza un rango invertido', async () => {
    const { service } = makeService();

    await expect(
      service.findByCliente(1, { desde: '2026-12-31', hasta: '2026-12-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
