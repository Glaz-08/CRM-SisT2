import { DataSource } from 'typeorm';
import { EstadoSeguimiento } from '../catalogos/entities/catalogos.entity';
import { HistorialService } from '../historial/historial.service';
import { SeguimientoEstadoHist } from './entities/seguimiento-estado-hist.entity';
import { SeguimientosVencidosService } from './seguimientos-vencidos.service';

function makeService(opciones: {
  estados?: { idEstado: number; codigo: string }[];
  filas?: { id: number; id_estado: number; id_cliente: number; prioridad: string }[];
}) {
  const histRepo = { save: jest.fn().mockResolvedValue({}) };
  const estadoRepo = {
    find: jest.fn().mockResolvedValue(opciones.estados ?? []),
  };
  const registrar = jest.fn().mockResolvedValue({});
  const query = jest.fn((sql: string) => {
    if (sql.includes('SELECT s.id_seguimiento_crm')) {
      return Promise.resolve(opciones.filas ?? []);
    }
    return Promise.resolve([]);
  });
  const manager = {
    query,
    getRepository: jest.fn((entity: unknown) => {
      if (entity === EstadoSeguimiento) return estadoRepo;
      if (entity === SeguimientoEstadoHist) return histRepo;
      return undefined;
    }),
  };
  const dataSource = {
    transaction: jest.fn((callback: (m: unknown) => unknown) =>
      Promise.resolve(callback(manager)),
    ),
  };
  return {
    service: new SeguimientosVencidosService(
      dataSource as unknown as DataSource,
      { registrar } as unknown as HistorialService,
    ),
    query,
    histRepo,
    registrar,
  };
}

const estados = [
  { idEstado: 1, codigo: 'pendiente' },
  { idEstado: 5, codigo: 'vencido' },
  { idEstado: 6, codigo: 'escalado' },
];

describe('SeguimientosVencidosService', () => {
  it('marca vencidos y escala los de prioridad alta con historial', async () => {
    const { service, query, histRepo, registrar } = makeService({
      estados,
      filas: [
        { id: 11, id_estado: 1, id_cliente: 1, prioridad: 'media' },
        { id: 12, id_estado: 1, id_cliente: 2, prioridad: 'alta' },
      ],
    });

    await expect(service.marcarVencidos('2026-12-13')).resolves.toEqual({
      vencidos: 1,
      escalados: 1,
    });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('AND COALESCE(s.fecha_vencimiento, s.fecha_programada) < $1'),
      ['2026-12-13'],
    );
    expect(histRepo.save).toHaveBeenCalledTimes(2);
    expect(histRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        idSeguimiento: 12,
        idEstadoAnterior: 1,
        idEstadoNuevo: 6,
        responsable: 'Sistema',
      }),
    );
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ tipoEvento: 'seguimiento_escalado' }),
      expect.anything(),
    );
  });

  it('no hace nada si el catálogo no tiene los estados de la tarea', async () => {
    const { service, query, histRepo } = makeService({ estados: [] });

    await expect(service.marcarVencidos('2026-12-13')).resolves.toEqual({
      vencidos: 0,
      escalados: 0,
    });
    expect(query).not.toHaveBeenCalled();
    expect(histRepo.save).not.toHaveBeenCalled();
  });
});
