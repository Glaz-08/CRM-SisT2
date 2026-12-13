import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CasosService } from './casos.service';

function makeService() {
  const query = jest.fn().mockResolvedValue([{ idInteraccion: 1 }]);
  return {
    service: new CasosService({ query } as unknown as DataSource),
    query,
  };
}

describe('CasosService', () => {
  it('lista los casos con filtros de proceso, estado y fecha (2C.5)', async () => {
    const { service, query } = makeService();

    await service.findByCliente(1, {
      idTipo: 2,
      estado: 'pendiente',
      desde: '2026-12-01',
      hasta: '2026-12-31',
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE i.id_cliente = $1'),
      [1, 2, 'pendiente', '2026-12-01', '2026-12-31'],
    );
  });

  it('rechaza un rango de fechas invertido', async () => {
    const { service } = makeService();

    await expect(
      service.findByCliente(1, { desde: '2026-12-31', hasta: '2026-12-01' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
