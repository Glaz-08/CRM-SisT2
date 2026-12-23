import { DataSource } from 'typeorm';
import { MaestrosService } from '../clientes/maestros.service';
import { EcommerceReadAdapter } from '../lectura/ecommerce-read.adapter';
import { PostventaReadAdapter } from '../lectura/postventa-read.adapter';
import { SegmentacionService } from './segmentacion.service';

function makeService(
  reviews: { id_cliente: number; total: number; promedio: number | null }[] = [],
) {
  const query = jest.fn((sql: string) => {
    if (sql.includes('FROM crm.parametro_hist')) {
      return Promise.resolve([
        {
          fecha: '2026-12-13T12:00:00.000Z',
          responsable: 'Empleado #29',
        },
      ]);
    }
    if (sql.includes('FROM crm.parametro')) {
      return Promise.resolve([
        { clave: 'dias_umbral_inactividad', valor: '90', modo: 'FIJO' },
        { clave: 'min_ordenes_recurrente', valor: '2', modo: 'FIJO' },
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
          resenas: 2,
          calificacion_promedio: 4.25,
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
    if (sql.includes('FROM crm.user_review')) {
      return Promise.resolve(reviews);
    }
    return Promise.resolve([]);
  });
  const dataSource = {
    query,
    transaction: async (
      callback: (manager: { query: typeof query }) => Promise<unknown>,
    ) => callback({ query }),
  } as unknown as DataSource;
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
    findProductosMasComprados: jest.fn().mockResolvedValue([
      { idProducto: 3, nombreProducto: 'Explorer Train', sku: '60470-1', unidades: 10 },
    ]),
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

  it('las reseñas bajas bloquean el potencial al recalcular', async () => {
    const { service, query } = makeService([
      { id_cliente: 1, total: 2, promedio: 0 },
    ]);

    await service.recalcular();

    const insert = query.mock.calls.find(([sql]) =>
      String(sql).startsWith('INSERT INTO crm.cliente_segmento'),
    );
    // Cliente 1: score operativo 60, reseña 0 con w_R 0.5 → 30 → insatisfecho.
    expect(insert?.[1][10]).toBe('insatisfecho');
    expect(insert?.[1][17]).toBe(false);
  });

  it('expone reseñas y calificación en la lista de segmentos', async () => {
    const { service } = makeService();

    const segmentos = await service.findSegmentos();

    expect(segmentos[0]).toMatchObject({ resenas: 2, calificacionPromedio: 4.25 });
    expect(segmentos[1]).toMatchObject({
      resenas: 0,
      calificacionPromedio: null,
    });
  });

  it('calcula el cliente promedio con medianas', async () => {
    const { service } = makeService();

    await expect(service.getClientePromedio()).resolves.toEqual({
      pedidos: 4,
      unidadesPorPedido: 3,
      ticketPromedio: 60000,
      gastoTotal: 240000,
      tipoCliente: 'Persona',
      productosMasComprados: [
        { idProducto: 3, nombreProducto: 'Explorer Train', sku: '60470-1', unidades: 10 },
      ],
    });
  });

  it('devuelve los parámetros y la última actualización auditable', async () => {
    const { service } = makeService();

    await expect(service.getParametros()).resolves.toMatchObject({
      parametros: { pesoPoderAdquisitivo: 0.35, umbralPotencialAlto: 80 },
      ultimaActualizacion: {
        fecha: '2026-12-13T12:00:00.000Z',
        responsable: 'Empleado #29',
      },
    });
  });

  it('previsualiza sin guardar ni auditar (vista previa)', async () => {
    const { service, query } = makeService();

    const preview = await service.previsualizarParametros({
      umbralPotencialMedio: 70,
    });

    expect(preview.clientes).toHaveLength(2);
    expect(preview.pierdenPotencial).toBe(1);
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).startsWith('INSERT INTO crm.parametro'),
      ),
    ).toBe(false);
  });

  it('rechaza pesos que no suman 100%', async () => {
    const { service, query } = makeService();

    await expect(
      service.actualizarParametros(
        { pesoPoderAdquisitivo: 0.5 },
        'Empleado #29',
      ),
    ).rejects.toThrow('Los pesos deben sumar 100%');
    expect(
      query.mock.calls.some(([sql]) =>
        String(sql).startsWith('INSERT INTO crm.parametro'),
      ),
    ).toBe(false);
  });

  it('guarda el cambio y escribe la auditoría en una transacción', async () => {
    const { service, query } = makeService();

    const resultado = await service.actualizarParametros(
      { umbralPotencialAlto: 90 },
      'Empleado #29',
    );

    expect(resultado).toMatchObject({
      cambios: 1,
      clientes: 2,
      parametros: { umbralPotencialAlto: 90 },
    });
    const historial = query.mock.calls.filter(([sql]) =>
      String(sql).startsWith('INSERT INTO crm.parametro_hist'),
    );
    expect(historial).toHaveLength(1);
    expect(historial[0][1]).toEqual([
      'umbral_potencial_alto',
      80,
      90,
      null,
      null,
      'Empleado #29',
    ]);
  });

  it('calcula tipoCliente solo sobre clientes con compras', async () => {
    const { service, query } = makeService();

    await service.getClientePromedio();

    const tipo = query.mock.calls.find(([sql]) =>
      String(sql).includes('SELECT tc.nombre'),
    );
    expect(tipo![0]).toContain('cs.pedidos > 0');
  });

  it('conserva el modo PERCENTIL al editar un umbral alto', async () => {
    const { service, query } = makeService();

    await service.actualizarParametros(
      { umbralTicketAlto: 60000 },
      'Empleado #29',
    );

    expect(
      query.mock.calls.some(
        ([sql, args]) =>
          String(sql).startsWith('INSERT INTO crm.parametro') &&
          args?.[0] === 'umbral_ticket_alto' &&
          args?.[3] === 'PERCENTIL',
      ),
    ).toBe(true);
  });

  it('devuelve la última auditoría real cuando el PATCH no cambia parámetros', async () => {
    const { service } = makeService();

    const resultado = await service.actualizarParametros({}, 'Empleado #29');

    expect(resultado.cambios).toBe(0);
    expect(resultado.ultimaActualizacion).toEqual({
      fecha: '2026-12-13T12:00:00.000Z',
      responsable: 'Empleado #29',
    });
  });

  it('rechaza recalcular si los pesos en BD no suman 100%', async () => {
    const { service, query } = makeService();
    query.mockImplementation(async (sql: string) =>
      sql === 'SELECT clave, valor, modo FROM crm.parametro'
        ? [
            { clave: 'peso_poder_adquisitivo', valor: '0.20', modo: 'FIJO' },
            { clave: 'peso_satisfaccion', valor: '0.30', modo: 'FIJO' },
            { clave: 'peso_frecuencia', valor: '0.20', modo: 'FIJO' },
            { clave: 'peso_volumen', valor: '0.15', modo: 'FIJO' },
          ]
        : [],
    );

    await expect(service.recalcular()).rejects.toThrow(
      'Los pesos deben sumar 100%',
    );
  });
});
