import 'reflect-metadata';
import { BadRequestException, Logger } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { CatalogosService } from '../catalogos/catalogos.service';
import { EstadoSeguimiento } from '../catalogos/entities/catalogos.entity';
import { HistorialService } from '../historial/historial.service';
import { Interaccion } from '../interacciones/entities/interaccion.entity';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';
import { Seguimiento } from './entities/seguimiento.entity';
import { ReglasSeguimientoService } from './reglas-seguimiento.service';
import {
  buildSeguimientoCreadoEvent,
  SeguimientosService,
} from './seguimientos.service';

const interaccion = {
  idInteraccion: 2,
  idCliente: 1,
  idEmpleado: 1,
  idTipo: 11,
} as Interaccion;

const seguimiento = {
  idSeguimientoCrm: 11,
  idInteraccion: 2,
  fechaProgramada: '2026-12-08',
  accionRequerida: 'Llamar al cliente',
  idEstado: 1,
  idResultado: null,
  idAccion: null,
  detalleAccion: null,
  prioridad: 'media',
  fechaVencimiento: null,
  idEmpleadoAsignado: null,
  intentos: 0,
  idInteraccionOrigen: null,
} as Seguimiento;

function makeService() {
  const interaccionRepo = {
    findOneBy: jest.fn().mockResolvedValue(interaccion),
  };
  const histRepo = { save: jest.fn().mockResolvedValue({}) };
  const estadoRepo = {
    findOneBy: jest.fn().mockResolvedValue({ idEstado: 1, codigo: 'pendiente' }),
  };
  const segRepo = {
    create: jest.fn().mockImplementation((dto: Partial<Seguimiento>) => ({
      ...dto,
    })),
    save: jest
      .fn()
      .mockImplementation((row: Partial<Seguimiento>) =>
        Promise.resolve({ ...seguimiento, ...row }),
      ),
    findOne: jest
      .fn()
      .mockImplementation(() =>
        Promise.resolve({ ...seguimiento, interaccion }),
      ),
    createQueryBuilder: jest.fn(),
  };
  const manager = {
    getRepository: jest.fn((entity) => {
      if (entity === Interaccion) return interaccionRepo;
      if (entity === SeguimientoEstadoHist) return histRepo;
      if (entity === EstadoSeguimiento) return estadoRepo;
      return segRepo;
    }),
    query: jest.fn().mockResolvedValue([]),
  };
  const dataSource = {
    transaction: jest.fn((callback: (m: unknown) => unknown) =>
      Promise.resolve(callback(manager)),
    ),
  };
  const catalogos = {
    idEstadoPorCodigo: jest.fn().mockResolvedValue(1),
  };
  const reglas = { aplicar: jest.fn().mockResolvedValue(null) };
  const registrar = jest.fn().mockResolvedValue({});
  const publish = jest.fn().mockResolvedValue(undefined);
  const service = new SeguimientosService(
    segRepo as unknown as Repository<Seguimiento>,
    dataSource as unknown as DataSource,
    { registrar } as unknown as HistorialService,
    catalogos as unknown as CatalogosService,
    reglas as unknown as ReglasSeguimientoService,
    { publish },
  );
  return {
    service,
    segRepo,
    interaccionRepo,
    histRepo,
    estadoRepo,
    manager,
    catalogos,
    reglas,
    registrar,
    publish,
  };
}

describe('buildSeguimientoCreadoEvent', () => {
  it('publica solo los campos acordados con facturación', () => {
    const event = buildSeguimientoCreadoEvent(seguimiento, interaccion);

    expect(event).toMatchObject({
      source: 'crm',
      type: 'seguimiento.creado',
      version: '1.0',
      payload: {
        idSeguimientoCrm: 11,
        idInteraccion: 2,
        idCliente: 1,
        idEmpleado: 1,
        fechaProgramada: '2026-12-08',
        accionRequerida: 'Llamar al cliente',
        idEstado: 1,
      },
    });
    expect(event.payload).not.toHaveProperty('detalle');
  });
});

describe('SeguimientosService', () => {
  const dto = {
    idInteraccion: 2,
    fechaProgramada: '2026-12-08',
    accionRequerida: 'Llamar al cliente',
  };

  it('guarda en el estado pendiente del catálogo, escribe historial y publica', async () => {
    const { service, segRepo, interaccionRepo, catalogos, registrar, publish } =
      makeService();

    const result = await service.create(dto);

    expect(result.idEstado).toBe(1);
    expect(catalogos.idEstadoPorCodigo).toHaveBeenCalledWith('pendiente');
    expect(segRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        ...dto,
        idEstado: 1,
        prioridad: 'media',
        idAccion: null,
      }),
    );
    expect(interaccionRepo.findOneBy).toHaveBeenCalledWith({
      idInteraccion: 2,
    });
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        tipoEvento: 'seguimiento_creado',
        idCliente: 1,
        descripcion:
          'Se creó el seguimiento #11 (estado inicial: pendiente) para la interacción #2: Llamar al cliente',
      }),
      expect.anything(),
    );
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'seguimiento.creado' }),
      'facturacion',
    );
  });

  it('falla cerrado si el catálogo no tiene el estado pendiente', async () => {
    const { service, catalogos } = makeService();
    catalogos.idEstadoPorCodigo.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rechaza crear un seguimiento sin interacción', async () => {
    const { service, interaccionRepo, publish } = makeService();
    interaccionRepo.findOneBy.mockResolvedValue(null);

    await expect(service.create(dto)).rejects.toMatchObject({
      message: 'Interacción 2 no encontrada; no se puede crear el seguimiento',
    });
    expect(publish).not.toHaveBeenCalled();
  });

  it('no revierte el seguimiento si falla la entrega del evento', async () => {
    const { service, publish } = makeService();
    const logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    publish.mockRejectedValue(new Error('webhook caído'));

    await expect(service.create(dto)).resolves.toMatchObject({ idEstado: 1 });
    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining('No se pudo publicar seguimiento.creado'),
    );
    logError.mockRestore();
  });

  it('rechaza un rango de fechas invertido', async () => {
    const { service } = makeService();

    await expect(
      service.findAll({ desde: '2026-12-10', hasta: '2026-12-08' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('aplica todos los filtros al listado', async () => {
    const { service, segRepo } = makeService();
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([seguimiento]),
    };
    segRepo.createQueryBuilder.mockReturnValue(qb);

    const result = await service.findAll({
      idInteraccion: 2,
      idCliente: 1,
      idEstado: 1,
      desde: '2026-12-01',
      hasta: '2026-12-31',
    });

    expect(result).toEqual([seguimiento]);
    expect(segRepo.createQueryBuilder).toHaveBeenCalledWith('s');
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith('s.interaccion', 'i');
    expect(qb.orderBy).toHaveBeenCalledWith('s.fechaProgramada', 'ASC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('s.idSeguimientoCrm', 'ASC');
    expect(qb.andWhere).toHaveBeenCalledTimes(5);
    expect(qb.andWhere).toHaveBeenCalledWith(
      's.idInteraccion = :idInteraccion',
      {
        idInteraccion: 2,
      },
    );
    expect(qb.andWhere).toHaveBeenCalledWith('i.idCliente = :idCliente', {
      idCliente: 1,
    });
    expect(qb.andWhere).toHaveBeenCalledWith('s.idEstado = :idEstado', {
      idEstado: 1,
    });
    expect(qb.andWhere).toHaveBeenCalledWith('s.fechaProgramada >= :desde', {
      desde: '2026-12-01',
    });
    expect(qb.andWhere).toHaveBeenCalledWith('s.fechaProgramada <= :hasta', {
      hasta: '2026-12-31',
    });
  });

  it('no agrega filtros con una consulta vacía ni con fechas iguales', async () => {
    const { service, segRepo } = makeService();
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    segRepo.createQueryBuilder.mockReturnValue(qb);

    await expect(service.findAll()).resolves.toEqual([]);
    expect(qb.andWhere).not.toHaveBeenCalled();

    await expect(
      service.findAll({ desde: '2026-12-08', hasta: '2026-12-08' }),
    ).resolves.toEqual([]);
    expect(qb.andWhere).toHaveBeenCalledTimes(2);
  });

  it('responde 404 si el seguimiento no existe', async () => {
    const { service, segRepo } = makeService();
    segRepo.findOne.mockResolvedValue(null);

    await expect(service.findOne(99)).rejects.toMatchObject({
      message: 'Seguimiento 99 no encontrado',
    });
    expect(segRepo.findOne).toHaveBeenCalledWith({
      where: { idSeguimientoCrm: 99 },
      relations: ['interaccion'],
    });
  });

  it('no escribe historial si el estado no cambia', async () => {
    const { service, histRepo, registrar } = makeService();

    await service.updateEstado(11, { idEstado: 1 });

    expect(registrar).not.toHaveBeenCalled();
    expect(histRepo.save).not.toHaveBeenCalled();
  });

  it('guarda el cambio de estado y lo registra con fecha y responsable', async () => {
    const { service, segRepo, histRepo, registrar } = makeService();

    await service.updateEstado(11, { idEstado: 3 }, '28');

    expect(segRepo.findOne).toHaveBeenCalledWith({
      where: { idSeguimientoCrm: 11 },
      relations: ['interaccion'],
    });
    expect(segRepo.save).toHaveBeenCalled();
    expect(histRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        idSeguimiento: 11,
        idEstadoAnterior: 1,
        idEstadoNuevo: 3,
        responsable: '28',
      }),
    );
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        tipoEvento: 'seguimiento_actualizado',
        descripcion: 'El seguimiento #11 cambió del estado 1 al estado 3',
      }),
      expect.anything(),
    );
  });

  it('al completar con resultado encadena la siguiente regla', async () => {
    const { service, estadoRepo, reglas } = makeService();
    estadoRepo.findOneBy.mockResolvedValue({
      idEstado: 3,
      codigo: 'completado',
    });

    await service.updateEstado(11, { idEstado: 3, idResultado: 7 }, '28');

    expect(reglas.aplicar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        idTipo: 11,
        idResultado: 7,
        idInteraccion: 2,
        idCliente: 1,
      }),
    );
  });

  it('no encadena si el seguimiento no queda completado', async () => {
    const { service, reglas } = makeService();

    await service.updateEstado(11, { idEstado: 2, idResultado: 7 }, '28');

    expect(reglas.aplicar).not.toHaveBeenCalled();
  });

  it('responde 404 al cambiar el estado de un seguimiento inexistente', async () => {
    const { service, segRepo } = makeService();
    segRepo.findOne.mockResolvedValue(null);

    await expect(
      service.updateEstado(99, { idEstado: 3 }),
    ).rejects.toMatchObject({ message: 'Seguimiento 99 no encontrado' });
  });
});
