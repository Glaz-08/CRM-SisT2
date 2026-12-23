import { EntityManager } from 'typeorm';
import { MaestrosService } from '../clientes/maestros.service';
import { AsignacionService } from './asignacion.service';

function makeManager(respuestas: {
  habitual?: number | null;
  tipoHabitual?: 'interno' | 'externo';
  perfiles?: { id_empleado: number; tipo: string }[];
  cargas?: { id_empleado: number; abiertos: number }[];
}) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('GROUP BY id_empleado')) {
      return Promise.resolve(
        respuestas.habitual == null ? [] : [{ id_empleado: respuestas.habitual }],
      );
    }
    if (sql.includes('SELECT tipo FROM crm.empleado_perfil')) {
      return Promise.resolve(
        respuestas.tipoHabitual
          ? [{ tipo: respuestas.tipoHabitual }]
          : [],
      );
    }
    if (sql.includes('WHERE tipo = $1')) {
      return Promise.resolve(
        (respuestas.perfiles ?? [])
          .filter((p) => p.tipo === 'interno')
          .map((p) => ({ id_empleado: p.id_empleado })),
      );
    }
    if (sql.includes('SELECT id_empleado, tipo')) {
      return Promise.resolve(respuestas.perfiles ?? []);
    }
    if (sql.includes('count(*)::int AS abiertos')) {
      return Promise.resolve(respuestas.cargas ?? []);
    }
    return Promise.reject(new Error(`SQL no esperada: ${sql}`));
  });
  return { query } as unknown as EntityManager;
}

function maestros(ids: number[]): MaestrosService {
  return {
    findAllEmpleados: jest.fn().mockResolvedValue(
      ids.map((id) => ({ idEmpleado: id, nombre: `E${id}`, cargo: null })),
    ),
  } as unknown as MaestrosService;
}

describe('AsignacionService', () => {
  it('elige al ejecutivo habitual si su perfil calza', async () => {
    const manager = makeManager({ habitual: 8, tipoHabitual: 'interno' });
    const service = new AsignacionService(maestros([8, 9]));

    await expect(service.elegir(manager, 1, 'interno')).resolves.toBe(8);
  });

  it('elige al de menor carga entre los del perfil requerido', async () => {
    const manager = makeManager({
      habitual: null,
      perfiles: [
        { id_empleado: 8, tipo: 'interno' },
        { id_empleado: 9, tipo: 'interno' },
        { id_empleado: 10, tipo: 'externo' },
      ],
      cargas: [
        { id_empleado: 8, abiertos: 4 },
        { id_empleado: 9, abiertos: 1 },
      ],
    });
    const service = new AsignacionService(maestros([8, 9, 10]));

    await expect(service.elegir(manager, 1, 'interno')).resolves.toBe(9);
  });

  it('desempata por id cuando hay igual carga', async () => {
    const manager = makeManager({
      habitual: null,
      perfiles: [
        { id_empleado: 12, tipo: 'externo' },
        { id_empleado: 10, tipo: 'externo' },
      ],
      cargas: [],
    });
    const service = new AsignacionService(maestros([10, 12]));

    await expect(service.elegir(manager, 1, 'externo')).resolves.toBe(10);
  });

  it('cae a los perfiles del CRM si RRHH no está disponible', async () => {
    const manager = makeManager({
      habitual: null,
      perfiles: [{ id_empleado: 15, tipo: 'interno' }],
      cargas: [],
    });
    const sinRrhh = {
      findAllEmpleados: jest.fn().mockRejectedValue(new Error('sin API key')),
    } as unknown as MaestrosService;
    const service = new AsignacionService(sinRrhh);

    await expect(service.elegir(manager, 1, 'interno')).resolves.toBe(15);
  });

  it('devuelve null si no hay candidatos del perfil', async () => {
    const manager = makeManager({ habitual: null, perfiles: [], cargas: [] });
    const service = new AsignacionService(maestros([]));

    await expect(service.elegir(manager, 1, 'externo')).resolves.toBeNull();
  });

  it('cuenta todos los seguimientos no terminales en la carga', async () => {
    const manager = makeManager({
      habitual: null,
      perfiles: [{ id_empleado: 15, tipo: 'interno' }],
      cargas: [],
    });
    const service = new AsignacionService(maestros([15]));

    await service.elegir(manager, 1, 'interno');

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE NOT e.es_terminal'),
      [[15]],
    );
  });
});
