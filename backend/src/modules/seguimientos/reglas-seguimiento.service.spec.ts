import { EntityManager } from 'typeorm';
import {
  Accion,
  EstadoSeguimiento,
  ReglaSeguimiento,
} from '../catalogos/entities/catalogos.entity';
import { Seguimiento } from './entities/seguimiento.entity';
import {
  ReglasSeguimientoService,
  sumarDias,
} from './reglas-seguimiento.service';

function makeManager(regla: unknown) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(regla),
  };
  const segRepo = {
    create: jest.fn((data: Partial<Seguimiento>) => ({ ...data })),
    save: jest
      .fn()
      .mockImplementation((data: Partial<Seguimiento>) =>
        Promise.resolve({ ...data, idSeguimientoCrm: 1 }),
      ),
  };
  const reglaRepo = { createQueryBuilder: jest.fn(() => qb) };
  const estadoRepo = {
    findOneBy: jest.fn().mockResolvedValue({ idEstado: 1 }),
  };
  const accionRepo = {
    findOneBy: jest
      .fn()
      .mockResolvedValue({ idAccion: 2, nombre: 'Llamar al cliente' }),
  };
  const manager = {
    query: jest.fn().mockResolvedValue([]),
    getRepository: jest.fn((entity: unknown) => {
      if (entity === ReglaSeguimiento) return reglaRepo;
      if (entity === EstadoSeguimiento) return estadoRepo;
      if (entity === Accion) return accionRepo;
      if (entity === Seguimiento) return segRepo;
      return undefined;
    }),
  };
  const asignacion = {
    elegir: jest.fn().mockResolvedValue(28),
  };
  return {
    manager: manager as unknown as EntityManager,
    qb,
    segRepo,
    reglaRepo,
    asignacion,
  };
}

const contexto = {
  idTipo: 9,
  idResultado: 7,
  idInteraccion: 5,
  idCliente: 1,
  idEmpleado: 8,
  fecha: '2026-12-13',
};

describe('sumarDias', () => {
  it('suma el plazo sin desfase de zona', () => {
    expect(sumarDias('2026-12-13', 2)).toBe('2026-12-15');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('ReglasSeguimientoService', () => {
  const regla = {
    idRegla: 3,
    idTipo: 9,
    idResultado: 7,
    idAccion: 2,
    idEstado: 1,
    plazoDias: 2,
    prioridad: 'alta',
    perfilEmpleado: 'interno',
  };

  it('crea el seguimiento con acción, plazo, prioridad y ejecutivo', async () => {
    const { manager, segRepo, asignacion } = makeManager(regla);

    const creado = await new ReglasSeguimientoService(
      asignacion as never,
    ).aplicar(manager, contexto);

    expect(creado).toMatchObject({
      idInteraccion: 5,
      idInteraccionOrigen: 5,
      fechaProgramada: '2026-12-15',
      fechaVencimiento: '2026-12-15',
      accionRequerida: 'Llamar al cliente',
      idAccion: 2,
      prioridad: 'alta',
      idEstado: 1,
      idEmpleadoAsignado: 28,
    });
    expect(segRepo.save).toHaveBeenCalledTimes(1);
  });

  it('no crea nada si no hay regla para el tipo/resultado', async () => {
    const { manager, segRepo, asignacion } = makeManager(null);

    await expect(
      new ReglasSeguimientoService(asignacion as never).aplicar(
        manager,
        contexto,
      ),
    ).resolves.toBeNull();
    expect(segRepo.save).not.toHaveBeenCalled();
  });

  it('prefiere la regla con resultado exacto sobre la genérica', async () => {
    const { manager, qb, asignacion } = makeManager(regla);

    await new ReglasSeguimientoService(asignacion as never).aplicar(
      manager,
      contexto,
    );

    expect(qb.orderBy).toHaveBeenCalledWith('r.idResultado IS NULL', 'ASC');
    expect(qb.andWhere).toHaveBeenCalledWith(
      '(r.idResultado = :idResultado OR r.idResultado IS NULL)',
      { idResultado: 7 },
    );
  });

  it('no duplica una acción que ya está abierta en la interacción', async () => {
    const { manager, segRepo, asignacion } = makeManager(regla);
    (manager.query as jest.Mock).mockResolvedValue([{ existe: 1 }]);

    await expect(
      new ReglasSeguimientoService(asignacion as never).aplicar(
        manager,
        contexto,
      ),
    ).resolves.toBeNull();
    expect(segRepo.save).not.toHaveBeenCalled();
  });
});
