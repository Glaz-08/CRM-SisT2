import { DataSource } from 'typeorm';
import { MaestrosService } from '../clientes/maestros.service';
import { EcommerceReadAdapter } from '../lectura/ecommerce-read.adapter';
import { PostventaReadAdapter } from '../lectura/postventa-read.adapter';
import { SegmentacionService } from './segmentacion.service';

function makeService() {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FROM crm.parametro')) {
      return Promise.resolve([
        { clave: 'dias_inactividad', valor: '90' },
        { clave: 'min_pedidos_clasificacion', valor: '3' },
      ]);
    }
    if (sql.includes("t.codigo = 'entrega_fallida'")) {
      return Promise.resolve([{ id_cliente: 1, total: 1 }]);
    }
    if (sql.startsWith('INSERT INTO crm.cliente_segmento')) {
      return Promise.resolve([]);
    }
    if (sql.includes('FROM crm.cliente_segmento')) {
      return Promise.resolve([
        {
          id_cliente: 1,
          pedidos: 4,
          unidades: 12,
          unidades_por_pedido: 3,
          ticket_promedio: 60000,
          gasto_total: 240000,
          reclamos: 0,
          tasa_reclamos: 0,
          entregas_fallidas: 1,
          dias_recompra: null,
          satisfaccion: 'Alta',
          volumen: 'Media',
          frecuencia: 'Baja',
          poder_adquisitivo: 'Alta',
          vigencia: 'Activo',
          indice_potencial: 78,
          tramo: 'alto',
          es_potencial: true,
          fecha_calculo: '2026-12-13T00:00:00.000Z',
        },
        {
          id_cliente: 2,
          pedidos: 0,
          unidades: 0,
          unidades_por_pedido: 0,
          ticket_promedio: 0,
          gasto_total: 0,
          reclamos: 0,
          tasa_reclamos: 0,
          entregas_fallidas: 0,
          dias_recompra: null,
          satisfaccion: 'Sin datos',
          volumen: 'Sin datos',
          frecuencia: 'Sin datos',
          poder_adquisitivo: 'Sin datos',
          vigencia: 'Sin compras',
          indice_potencial: 0,
          tramo: 'bajo',
          es_potencial: false,
          fecha_calculo: '2026-12-13T00:00:00.000Z',
        },
      ]);
    }
    if (sql.includes('SELECT tc.nombre')) {
      return Promise.resolve([{ nombre: 'Persona' }]);
    }
    return Promise.resolve([]);
  });
  const dataSource = { query } as unknown as DataSource;
  const maestros = {
    findAllClientes: jest.fn().mockResolvedValue([
      {
        idCliente: 1,
        rut: '11.111.111-1',
        nombre: 'Cliente Uno',
        email: 'uno@demo.cl',
        idTipoCliente: 1,
        fechaRegistro: '2026-01-01',
      },
      {
        idCliente: 2,
        rut: '22.222.222-2',
        nombre: 'Cliente Dos',
        email: null,
        idTipoCliente: 2,
        fechaRegistro: '2026-12-01',
      },
    ]),
  };
  const ecommerce = {
    findResumenComprasPorCliente: jest.fn().mockResolvedValue([
      {
        idCliente: 1,
        pedidos: 4,
        unidades: 12,
        gastoTotal: 240000,
        primeraCompra: '2026-01-01',
        ultimaCompra: '2026-12-01',
      },
    ]),
    findProductosMasComprados: jest
      .fn()
      .mockResolvedValue([{ idProducto: 3, unidades: 10 }]),
  };
  const postventa = {
    findMetricasPorCliente: jest.fn().mockResolvedValue([]),
  };

  return {
    service: new SegmentacionService(
      dataSource,
      maestros as unknown as MaestrosService,
      ecommerce as unknown as EcommerceReadAdapter,
      postventa as unknown as PostventaReadAdapter,
    ),
    query,
  };
}

describe('SegmentacionService', () => {
  it('recalcula y guarda un segmento por cliente (2D.6)', async () => {
    const { service, query } = makeService();

    await expect(service.recalcular()).resolves.toEqual({
      clientes: 2,
      fecha: expect.any(String),
    });

    const inserts = query.mock.calls.filter(([sql]) =>
      String(sql).startsWith('INSERT INTO crm.cliente_segmento'),
    );
    expect(inserts).toHaveLength(2);
    expect(inserts[0][1][0]).toBe(1);
    expect(inserts[1][1][0]).toBe(2);
  });

  it('calcula el cliente promedio con medianas', async () => {
    const { service } = makeService();

    await expect(service.getClientePromedio()).resolves.toEqual({
      pedidos: 4,
      unidadesPorPedido: 3,
      ticketPromedio: 60000,
      gastoTotal: 240000,
      tipoCliente: 'Persona',
      productosMasComprados: [{ idProducto: 3, unidades: 10 }],
    });
  });
});
