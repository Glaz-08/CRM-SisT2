import type { LogisticaGuiaTracking } from '../../common/ports/logistica.port';
import type { EcomPedido } from './ecommerce-read.adapter';
import { agruparPorPedido } from './pedido-agrupador';

const pedido = (idPedido: number): EcomPedido => ({
  idPedido,
  idCliente: 1,
  fechaPedido: '2026-12-01',
  montoTotal: 1000,
  estado: 'Pagada',
  estadoNormalizado: 'pagada',
  direccionEntrega: null,
  comunaEntrega: null,
  metodoPago: 'tarjeta',
});

const guia = (
  idGuia: string,
  idPedido: string | null,
): LogisticaGuiaTracking => ({
  idGuia,
  idPedido,
  numSeguimiento: `SEG-${idGuia}`,
  estadoActual: 'EN_TRANSITO',
  fechaEmision: '2026-12-02',
  transportista: 'Chilexpress',
  clienteNombre: 'Cliente',
  clienteRut: '11111111-1',
  eventos: [],
});

describe('agruparPorPedido', () => {
  it('deja un grupo por pedido aunque tenga varias guías', () => {
    const resultado = agruparPorPedido(
      [pedido(16), pedido(17)],
      [guia('GD-1', '16'), guia('GD-2', '16'), guia('GD-3', '17')],
    );

    expect(resultado.pedidos).toHaveLength(2);
    const grupo16 = resultado.pedidos.find((item) => item.idPedido === '16');
    expect(grupo16?.pedido?.idPedido).toBe(16);
    expect(grupo16?.guias.map((item) => item.idGuia)).toEqual(['GD-1', 'GD-2']);
    expect(resultado.guiasSinPedido).toEqual([]);
  });

  it('incluye guías de pedidos que no vinieron en la lista', () => {
    const resultado = agruparPorPedido([], [guia('GD-9', '99')]);

    expect(resultado.pedidos).toEqual([
      { idPedido: '99', pedido: null, guias: [expect.objectContaining({ idGuia: 'GD-9' })] },
    ]);
  });

  it('separa las guías sin pedido y no duplica una guía repetida', () => {
    const resultado = agruparPorPedido(
      [pedido(16)],
      [guia('GD-1', '16'), guia('GD-1', '16'), guia('GD-X', null)],
    );

    expect(resultado.pedidos[0].guias).toHaveLength(1);
    expect(resultado.guiasSinPedido.map((item) => item.idGuia)).toEqual(['GD-X']);
  });
});
