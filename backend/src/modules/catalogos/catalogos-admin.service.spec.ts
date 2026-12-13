import { ConflictException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CatalogosAdminService } from './catalogos-admin.service';

function repo(rows: unknown[] = []) {
  return {
    create: jest.fn((data: unknown) => data),
    save: jest.fn().mockImplementation((data: unknown) => Promise.resolve(data)),
    findOneBy: jest.fn().mockResolvedValue(rows[0] ?? null),
  } as unknown as Repository<never>;
}

function makeService(canales = repo()) {
  return {
    service: new CatalogosAdminService(
      canales,
      repo(),
      repo(),
      repo(),
      repo(),
    ),
    canales,
  };
}

describe('CatalogosAdminService', () => {
  it('crea un canal nuevo', async () => {
    const { service, canales } = makeService();

    await expect(
      service.crearCanal({ codigo: 'messenger', nombre: 'Messenger' }),
    ).resolves.toEqual({ codigo: 'messenger', nombre: 'Messenger' });
    expect(canales.save).toHaveBeenCalled();
  });

  it('responde 404 al actualizar un canal inexistente', async () => {
    const { service } = makeService();

    await expect(service.actualizarCanal(99, { nombre: 'X' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('convierte el código duplicado en 409', async () => {
    const canales = repo();
    (canales.save as jest.Mock).mockRejectedValue({
      driverError: { code: '23505' },
    });
    const { service } = makeService(canales);

    await expect(
      service.crearCanal({ codigo: 'email', nombre: 'Email' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('activa/desactiva un canal existente', async () => {
    const canales = repo([{ idCanal: 3, codigo: 'email', activo: true }]);
    const { service } = makeService(canales);

    await expect(
      service.actualizarCanal(3, { activo: false }),
    ).resolves.toMatchObject({ idCanal: 3, activo: false });
  });
});
