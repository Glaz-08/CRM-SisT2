import { DataSource } from 'typeorm';
import {
  PostventaReadAdapter,
  normalizarEstadoReclamo,
} from './postventa-read.adapter';

function make(rows: unknown[]) {
  const query = jest.fn().mockResolvedValue(rows);
  return {
    adapter: new PostventaReadAdapter({ query } as unknown as DataSource),
    query,
  };
}

describe('normalizarEstadoReclamo', () => {
  it('unifica los estados del flujo de Postventa', () => {
    expect(normalizarEstadoReclamo('Abierto')).toBe('abierto');
    expect(normalizarEstadoReclamo('En revisión')).toBe('en_revision');
    expect(normalizarEstadoReclamo('Aprobado')).toBe('aprobado');
    expect(normalizarEstadoReclamo('Rechazado')).toBe('rechazado');
    expect(normalizarEstadoReclamo('Cerrado')).toBe('cerrado');
    expect(normalizarEstadoReclamo('otro')).toBe('desconocido');
  });
});

describe('PostventaReadAdapter', () => {
  it('lee los reclamos del cliente con estado normalizado', async () => {
    const { adapter, query } = make([
      {
        id_reclamo: 4,
        id_venta: 9,
        id_cliente: 1,
        motivo: 'Producto dañado',
        estado: 'En revisión',
      },
    ]);

    await expect(adapter.findReclamosByCliente(1)).resolves.toEqual([
      expect.objectContaining({
        idReclamo: 4,
        estado: 'En revisión',
        estadoNormalizado: 'en_revision',
      }),
    ]);
    expect(query.mock.calls[0][0]).toContain('postventa.reclamo');
    expect(query.mock.calls[0][1]).toEqual([1]);
  });

  it('lee los KPI del reclamo desde la vista', async () => {
    const { adapter } = make([
      {
        id_reclamo: 4,
        id_venta: 9,
        id_cliente: 1,
        tipo_solicitud: 'Reembolso',
        estado_actual: 'Cerrado',
        caso_terminal: true,
        cantidad_eventos: 5,
        resultado_final: 'Aprobado',
        fecha_registro: '2026-11-01',
        fecha_termino: '2026-11-05',
      },
    ]);

    await expect(adapter.findKpiByReclamo(4)).resolves.toMatchObject({
      idReclamo: 4,
      tipoSolicitud: 'Reembolso',
      casoTerminal: true,
      cantidadEventos: 5,
      resultadoFinal: 'Aprobado',
    });
  });

  it('devuelve null si el reclamo no tiene fila KPI', async () => {
    const { adapter } = make([]);
    await expect(adapter.findKpiByReclamo(99)).resolves.toBeNull();
  });

  it('lee los reembolsos del cliente cruzando el reclamo', async () => {
    const { adapter, query } = make([
      {
        id_reembolso: 2,
        id_reclamo: 4,
        monto_reembolsado: '19990.00',
        estado: 'Aprobado',
        fecha_solicitud: '2026-11-02T10:00:00.000Z',
      },
    ]);

    await expect(adapter.findReembolsosByCliente(1)).resolves.toEqual([
      {
        idReembolso: 2,
        idReclamo: 4,
        montoReembolsado: 19990,
        estado: 'Aprobado',
        fechaSolicitud: '2026-11-02T10:00:00.000Z',
      },
    ]);
    expect(query.mock.calls[0][0]).toContain('postventa.reembolso');
  });

  it('no multiplica dias_resolucion por los pedidos del cliente', async () => {
    const { adapter, query } = make([
      {
        id_cliente: 1,
        reclamos: 1,
        resueltos: 1,
        dias_resolucion: 5,
        dias_recompra: null,
      },
    ]);

    await expect(adapter.findMetricasPorCliente()).resolves.toEqual([
      {
        idCliente: 1,
        reclamos: 1,
        resueltos: 1,
        diasResolucionPromedio: 5,
        diasRecompra: null,
      },
    ]);
    expect(query.mock.calls[0][0]).not.toContain('ON p.id_cliente = r.id_cliente');
    expect(query.mock.calls[0][0]).toContain('LEFT JOIN LATERAL');
  });
});
