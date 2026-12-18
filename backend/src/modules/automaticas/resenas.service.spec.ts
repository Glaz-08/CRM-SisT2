import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { CrearResenaDto } from './dto/crear-resena.dto';
import { ResenasService } from './resenas.service';

function makeService(idPedido: string | null = '1604') {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FOR UPDATE')) {
      return Promise.resolve(
        idPedido === null ? [] : [{ id_pedido: idPedido }],
      );
    }
    return Promise.resolve([]);
  });
  const service = new ResenasService({
    query,
  } as unknown as DataSource);
  return { service, query };
}

describe('ResenasService', () => {
  it('guarda la reseña con la calificación y el comentario del pedido de la encuesta', async () => {
    const { service, query } = makeService();

    const guardada = await service.guardar(1, {
      idEncuesta: 5,
      calificacion: 4.5,
      comentario: '  Llegó a tiempo  ',
    });

    expect(guardada).toEqual({
      idPedido: 1604,
      idCliente: 1,
      calificacion: 4.5,
      comentario: 'Llegó a tiempo',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO crm.user_review'),
      [1604, 1, 'Llegó a tiempo', 4.5],
    );
  });

  it('rechaza una encuesta que no pertenece al cliente', async () => {
    const { service, query } = makeService(null);

    await expect(
      service.guardar(2, { idEncuesta: 5, calificacion: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO crm.user_review'),
      expect.anything(),
    );
  });

  it('rechaza una encuesta con id de pedido no numérico', async () => {
    const { service } = makeService('GUIA-123');

    await expect(
      service.guardar(1, { idEncuesta: 5, calificacion: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('CrearResenaDto', () => {
  it('acepta solo calificaciones de 0 a 5 en pasos de 0,5', async () => {
    const dto = new CrearResenaDto();
    dto.idEncuesta = 5;
    dto.calificacion = 4.3;

    const errores = await validate(dto);

    expect(errores.some((error) => error.property === 'calificacion')).toBe(
      true,
    );
  });
});
