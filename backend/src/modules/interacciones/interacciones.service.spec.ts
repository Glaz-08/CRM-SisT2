import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InteraccionesService } from './interacciones.service';

describe('InteraccionesService.updateEstado (cierre bloqueado)', () => {
  function makeService(abiertos: { existe: number }[]) {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('FROM crm.estado_interaccion')) {
        return [{ codigo: 'cerrada' }];
      }
      if (sql.includes('NOT e.es_terminal')) return abiertos;
      return [];
    });
    const manager = {
      query,
      getRepository: () => ({
        findOne: jest.fn().mockResolvedValue({ idInteraccion: 1, idEstado: 2 }),
      }),
    };
    const dataSource = {
      transaction: (callback: (m: unknown) => Promise<unknown>) =>
        callback(manager),
    } as unknown as DataSource;
    const service = new InteraccionesService(
      {} as never,
      dataSource,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    return { service, query };
  }

  it('rechaza cerrar cuando queda un seguimiento vencido o escalado', async () => {
    const { service, query } = makeService([{ existe: 1 }]);

    await expect(
      service.updateEstado(1, { idEstado: 3 }, 'Admin', true),
    ).rejects.toThrow(BadRequestException);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('AND NOT e.es_terminal'),
      [1],
    );
  });

  it('permite cerrar cuando no quedan seguimientos no terminales', async () => {
    const { service } = makeService([]);

    await expect(
      service.updateEstado(1, { idEstado: 3 }, 'Admin', true),
    ).rejects.not.toThrow(
      'No se puede cerrar: la interacción tiene seguimientos abiertos',
    );
  });
});
