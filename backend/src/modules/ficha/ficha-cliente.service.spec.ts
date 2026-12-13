import { MaestrosService } from '../clientes/maestros.service';
import { EcommerceReadAdapter } from '../lectura/ecommerce-read.adapter';
import { FinanzasReadAdapter } from '../lectura/finanzas-read.adapter';
import { PostventaReadAdapter } from '../lectura/postventa-read.adapter';
import { LogisticaService } from '../logistica/logistica.service';
import { DataSource } from 'typeorm';
import { FichaClienteService } from './ficha-cliente.service';

const pedido = (idPedido: number, montoTotal: number) => ({
  idPedido,
  idCliente: 1,
  fechaPedido: '2026-12-01',
  montoTotal,
  estado: 'Pagada',
  estadoNormalizado: 'pagada' as const,
  direccionEntrega: null,
  comunaEntrega: null,
  metodoPago: 'tarjeta',
});

const guia = {
  idGuia: 'GD-1',
  idPedido: '16',
  numSeguimiento: 'SEG-1',
  estadoActual: 'ENTREGADO_CONFORME',
  fechaEmision: '2026-12-02',
  transportista: 'Chilexpress',
  clienteNombre: 'Cliente',
  clienteRut: '11.111.111-1',
  eventos: [],
};

function makeService(opciones: { trackingFalla?: boolean } = {}) {
  const maestros = {
    findClienteById: jest.fn().mockResolvedValue({
      idCliente: 1,
      rut: '11.111.111-1',
      nombre: 'Cliente',
      email: 'cliente@demo.cl',
      idTipoCliente: 1,
      fechaRegistro: '2026-01-01',
    }),
  };
  const ecommerce = {
    findPedidosByCliente: jest
      .fn()
      .mockResolvedValue([pedido(16, 1000), pedido(17, 500)]),
    findCarritosByCliente: jest
      .fn()
      .mockResolvedValue([{ idCarrito: 5, lineas: 2 }]),
  };
  const postventa = {
    findReclamosByCliente: jest.fn().mockResolvedValue([
      { idReclamo: 1, estadoNormalizado: 'abierto' },
      { idReclamo: 2, estadoNormalizado: 'cerrado' },
    ]),
    findReembolsosByCliente: jest
      .fn()
      .mockResolvedValue([{ idReembolso: 1, montoReembolsado: 200 }]),
    findDevolucionesByCliente: jest.fn().mockResolvedValue([]),
    findCambiosByCliente: jest.fn().mockResolvedValue([]),
  };
  const finanzas = {
    findCobrosByCliente: jest.fn().mockResolvedValue([{ idCobro: 1 }]),
  };
  const logistica = {
    getTracking: opciones.trackingFalla
      ? jest.fn().mockRejectedValue(new Error('sin tracking'))
      : jest.fn().mockResolvedValue({ disponible: true, guias: [guia] }),
  };
  const dataSource = { query: jest.fn().mockResolvedValue([]) };

  return new FichaClienteService(
    maestros as unknown as MaestrosService,
    ecommerce as unknown as EcommerceReadAdapter,
    postventa as unknown as PostventaReadAdapter,
    finanzas as unknown as FinanzasReadAdapter,
    logistica as unknown as LogisticaService,
    dataSource as unknown as DataSource,
  );
}

describe('FichaClienteService', () => {
  it('compone la ficha 360 y agrupa envíos por pedido', async () => {
    const ficha = await makeService().getFicha(1);

    expect(ficha.cliente).toMatchObject({
      idCliente: 1,
      idTipoCliente: 1,
      fechaRegistro: '2026-01-01',
    });
    expect(ficha.pedidos).toHaveLength(2);
    const pedido16 = ficha.pedidos.find((item) => item.idPedido === '16');
    expect(pedido16?.guias).toHaveLength(1);
    expect(ficha.resumen).toEqual({
      totalPedidos: 2,
      totalGastado: 1500,
      reclamosAbiertos: 1,
      totalReembolsado: 200,
      cobrosRegistrados: 1,
      carritosAbiertos: 1,
      totalDevuelto: 0,
      totalCambios: 0,
    });
  });

  it('devuelve la ficha aunque el tracking no esté disponible', async () => {
    const ficha = await makeService({ trackingFalla: true }).getFicha(1);

    expect(ficha.pedidos).toHaveLength(2);
    expect(ficha.pedidos.every((item) => item.guias.length === 0)).toBe(true);
    expect(ficha.guiasSinPedido).toEqual([]);
  });
});
