import { DataSource } from 'typeorm';
import { FinanzasReadAdapter } from './finanzas-read.adapter';

function make(rows: unknown[]) {
  const query = jest.fn().mockResolvedValue(rows);
  return {
    adapter: new FinanzasReadAdapter({ query } as unknown as DataSource),
    query,
  };
}

const fila = {
  id_cobro: 1,
  id_solicitud: 10,
  id_venta: 20,
  id_pedido: 30,
  id_cliente: 1,
  metodo_pago: 'tarjeta',
  referencia_transaccion: 'TX-123',
  fecha_confirmacion: '2026-12-03T10:00:00.000Z',
};

describe('FinanzasReadAdapter', () => {
  it('lee los cobros del cliente', async () => {
    const { adapter, query } = make([fila]);

    await expect(adapter.findCobrosByCliente(1)).resolves.toEqual([
      {
        idCobro: 1,
        idSolicitud: 10,
        idVenta: 20,
        idPedido: 30,
        idCliente: 1,
        metodoPago: 'tarjeta',
        referenciaTransaccion: 'TX-123',
        fechaConfirmacion: '2026-12-03T10:00:00.000Z',
      },
    ]);
    expect(query.mock.calls[0][0]).toContain('finanzas.cobro_ecommerce');
    expect(query.mock.calls[0][0]).toContain('WHERE id_cliente = $1');
    expect(query.mock.calls[0][1]).toEqual([1]);
  });

  it('lee los cobros de un pedido', async () => {
    const { adapter, query } = make([fila]);

    await adapter.findCobrosByPedido(30);

    expect(query.mock.calls[0][0]).toContain('WHERE id_pedido = $1');
    expect(query.mock.calls[0][1]).toEqual([30]);
  });
});
