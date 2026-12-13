import { EntityManager } from 'typeorm';
import type { EventEnvelope } from '../../common/contracts/events/event-envelope.dto';
import { HistorialService } from '../historial/historial.service';
import { AsignacionService } from '../seguimientos/asignacion.service';
import { ReglasSeguimientoService } from '../seguimientos/reglas-seguimiento.service';
import { InteraccionesAutomaticasService } from './interacciones-automaticas.service';

function makeService(opciones: {
  duplicado?: boolean;
  sinEjecutivo?: boolean;
  tipo?: string;
}) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FROM crm.canal')) return Promise.resolve([{ id_canal: 1 }]);
    if (sql.includes('FROM crm.tipo_interaccion')) {
      return Promise.resolve([{ id_tipo: 2 }]);
    }
    if (sql.includes('INSERT INTO crm.evento_procesado')) {
      return Promise.resolve(opciones.duplicado ? [] : [{ '?column?': 1 }]);
    }
    if (sql.includes('INSERT INTO crm.interaccion_crm')) {
      return Promise.resolve([
        {
          id_interaccion: 30,
          id_cliente: 1,
          id_empleado: 10,
          fecha: '2026-12-13',
          id_canal: 1,
          id_tipo: 2,
          id_resultado: null,
          origen_tipo: 'guia',
          origen_id: 'GD-1',
          detalle: 'Guía entregada',
        },
      ]);
    }
    return Promise.resolve([]);
  });
  const manager = { query } as unknown as EntityManager;
  const registrar = jest.fn().mockResolvedValue({});
  const aplicar = jest.fn().mockResolvedValue(null);
  const asignacion = {
    elegir: jest
      .fn()
      .mockResolvedValue(opciones.sinEjecutivo ? null : 10),
  };
  const service = new InteraccionesAutomaticasService(
    { registrar } as unknown as HistorialService,
    { aplicar } as unknown as ReglasSeguimientoService,
    asignacion as unknown as AsignacionService,
  );
  return { service, manager, query, registrar, aplicar, asignacion };
}

const datos = {
  tipo: 'entrega' as const,
  idCliente: 1,
  clave: 'auto:guia:GD-1:entrega',
  origenTipo: 'guia' as const,
  origenId: 'GD-1',
  idPedido: '16',
  detalle: 'Guía entregada',
};

describe('InteraccionesAutomaticasService', () => {
  it('crea la interacción, historial, regla y encuesta de una entrega', async () => {
    const { service, manager, registrar, aplicar, query } = makeService({});

    const creada = await service.registrar(manager, datos);

    expect(creada).toMatchObject({
      idInteraccion: 30,
      idCliente: 1,
      idTipo: 2,
      origenTipo: 'guia',
      origenId: 'GD-1',
    });
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ tipoEvento: 'interaccion_entrega' }),
      manager,
    );
    expect(aplicar).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({ idTipo: 2, idInteraccion: 30 }),
    );
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO crm.encuesta_recepcion'),
      [30, 1, '16'],
    );
  });

  it('no crea nada si la clave ya se procesó', async () => {
    const { service, manager, query } = makeService({ duplicado: true });

    await expect(service.registrar(manager, datos)).resolves.toBeNull();
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).includes('INSERT INTO crm.interaccion_crm'),
      ),
    ).toBe(false);
  });

  it('no crea nada si no hay ejecutivo externo', async () => {
    const { service, manager, query } = makeService({ sinEjecutivo: true });

    await expect(service.registrar(manager, datos)).resolves.toBeNull();
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).includes('INSERT INTO crm.evento_procesado'),
      ),
    ).toBe(false);
  });

  it('tipifica pedido.creado y reclamo.creado (2B.2)', async () => {
    const pedido = makeService({});
    const spyPedido = jest
      .spyOn(pedido.service, 'registrar')
      .mockResolvedValue(null);
    await pedido.service.registrarDesdeEvento(pedido.manager, {
      id: 'evt-1',
      source: 'ecommerce',
      type: 'pedido.creado',
      payload: { idPedido: 16, idCliente: 1, fecha: '2026-12-13' },
    } as EventEnvelope);
    expect(spyPedido).toHaveBeenCalledWith(
      pedido.manager,
      expect.objectContaining({ tipo: 'pedido_creado', origenId: '16' }),
    );

    const reclamo = makeService({});
    const spyReclamo = jest
      .spyOn(reclamo.service, 'registrar')
      .mockResolvedValue(null);
    await reclamo.service.registrarDesdeEvento(reclamo.manager, {
      id: 'evt-2',
      source: 'postventa',
      type: 'reclamo.creado',
      payload: { idReclamo: 4, idCliente: 1, fecha: '2026-12-13' },
    } as EventEnvelope);
    expect(spyReclamo).toHaveBeenCalledWith(
      reclamo.manager,
      expect.objectContaining({ tipo: 'reclamo_creado', origenId: '4' }),
    );
  });
});
