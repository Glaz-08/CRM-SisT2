import { DataSource } from 'typeorm';
import {
  EcommerceReadAdapter,
  normalizarEstadoPedido,
} from './ecommerce-read.adapter';

function make(rows: unknown[]) {
  const query = jest.fn().mockResolvedValue(rows);
  return {
    adapter: new EcommerceReadAdapter({ query } as unknown as DataSource),
    query,
  };
}

describe('normalizarEstadoPedido', () => {
  it('unifica mayúsculas, acentos y singular/plural', () => {
    expect(normalizarEstadoPedido('Pagada')).toBe('pagada');
    expect(normalizarEstadoPedido('pagada')).toBe('pagada');
    expect(normalizarEstadoPedido('Pendiente')).toBe('pendiente');
    expect(normalizarEstadoPedido('Entregado')).toBe('entregada');
    expect(normalizarEstadoPedido(' cancelada ')).toBe('cancelada');
    expect(normalizarEstadoPedido('En revisión')).toBe('desconocido');
  });
});

describe('EcommerceReadAdapter', () => {
  it('lee los pedidos del cliente y normaliza el estado', async () => {
    const { adapter, query } = make([
      {
        id_pedido: 16,
        id_cliente: 1,
        fecha_pedido: '2026-12-01',
        monto_total: '19990.00',
        estado: 'Pagada',
        direccion_entrega: 'Av. Siempre Viva 742',
        comuna_entrega: 'Santiago',
        metodo_pago: 'tarjeta',
      },
    ]);

    const pedidos = await adapter.findPedidosByCliente(1);

    expect(pedidos).toEqual([
      expect.objectContaining({
        idPedido: 16,
        montoTotal: 19990,
        estadoNormalizado: 'pagada',
        metodoPago: 'tarjeta',
      }),
    ]);
    expect(query.mock.calls[0][0]).toContain(
      'ecommerce_ventas.ecom_pedido',
    );
    expect(query.mock.calls[0][1]).toEqual([1]);
  });

  it('lee el detalle de un pedido', async () => {
    const { adapter, query } = make([
      {
        id_detalle_ped: 7,
        id_pedido: 16,
        id_producto: 3,
        cantidad: 2,
        precio_unitario: '9995.00',
      },
    ]);

    await expect(adapter.findDetalleByPedido(16)).resolves.toEqual([
      {
        idDetallePed: 7,
        idPedido: 16,
        idProducto: 3,
        cantidad: 2,
        precioUnitario: 9995,
      },
    ]);
    expect(query.mock.calls[0][1]).toEqual([16]);
  });

  it('limita los resúmenes de compra y productos a pedidos completados de 365 días', async () => {
    const { adapter, query } = make([]);

    await adapter.findResumenComprasPorCliente();
    await adapter.findProductosMasComprados(5);

    expect(query.mock.calls[0][0]).toContain(
      "lower(p.estado) IN ('pagada', 'enviada', 'entregada')",
    );
    expect(query.mock.calls[0][0]).toContain("AT TIME ZONE 'America/Santiago')::date - 365");
    expect(query.mock.calls[1][0]).toContain(
      "lower(ped.estado) IN ('pagada', 'enviada', 'entregada')",
    );
    expect(query.mock.calls[1][0]).toContain('JOIN ecommerce_ventas.ecom_pedido ped');
  });

  it('agrupa los carritos del cliente con sus líneas y unidades', async () => {
    const { adapter } = make([
      {
        id_carrito: 5,
        id_cliente: 1,
        fecha_creacion: '2026-12-02T10:00:00.000Z',
        lineas: 2,
        unidades: 3,
      },
    ]);

    await expect(adapter.findCarritosByCliente(1)).resolves.toEqual([
      {
        idCarrito: 5,
        idCliente: 1,
        fechaCreacion: '2026-12-02T10:00:00.000Z',
        lineas: 2,
        unidades: 3,
      },
    ]);
  });
});
