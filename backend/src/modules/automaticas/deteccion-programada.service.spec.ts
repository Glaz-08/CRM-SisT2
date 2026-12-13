import { DataSource } from 'typeorm';
import { MaestrosService } from '../clientes/maestros.service';
import { EcommerceReadAdapter } from '../lectura/ecommerce-read.adapter';
import { PostventaReadAdapter } from '../lectura/postventa-read.adapter';
import { LogisticaService } from '../logistica/logistica.service';
import { DeteccionProgramadaService } from './deteccion-programada.service';
import { InteraccionesAutomaticasService } from './interacciones-automaticas.service';

function makeService() {
  const logistica = {
    getTracking: jest.fn().mockResolvedValue({
      disponible: true,
      guias: [
        {
          idGuia: 'GD-1',
          idPedido: '16',
          numSeguimiento: 'SEG-1',
          estadoActual: 'ENTREGADO_CONFORME',
          fechaEmision: null,
          transportista: null,
          clienteNombre: null,
          clienteRut: '11.111.111-1',
          eventos: [],
        },
        {
          idGuia: 'GD-2',
          idPedido: '17',
          numSeguimiento: 'SEG-2',
          estadoActual: 'ENTREGA_FALLIDA',
          fechaEmision: null,
          transportista: null,
          clienteNombre: null,
          clienteRut: '11.111.111-1',
          eventos: [],
        },
      ],
    }),
  };
  const ecommerce = {
    findPedidosRecientes: jest.fn().mockResolvedValue([
      {
        idPedido: 18,
        idCliente: 1,
        fechaPedido: '2026-01-01',
        estadoNormalizado: 'pendiente',
      },
      {
        idPedido: 19,
        idCliente: 2,
        fechaPedido: '2026-12-13',
        estadoNormalizado: 'cancelada',
      },
    ]),
    findCarritosAbandonados: jest
      .fn()
      .mockResolvedValue([{ idCarrito: 5, idCliente: 2, lineas: 2 }]),
  };
  const postventa = {
    findReclamosCerrados: jest
      .fn()
      .mockResolvedValue([{ idReclamo: 4, idCliente: 1 }]),
  };
  const maestros = {
    findClienteByRut: jest.fn().mockResolvedValue({ idCliente: 1 }),
  };
  const automaticas = {
    registrar: jest.fn().mockResolvedValue({ idInteraccion: 1 }),
  };
  const dataSource = {
    transaction: jest.fn((callback: (m: unknown) => unknown) =>
      Promise.resolve(callback({})),
    ),
  };

  return {
    service: new DeteccionProgramadaService(
      dataSource as unknown as DataSource,
      ecommerce as unknown as EcommerceReadAdapter,
      postventa as unknown as PostventaReadAdapter,
      logistica as unknown as LogisticaService,
      maestros as unknown as MaestrosService,
      automaticas as unknown as InteraccionesAutomaticasService,
    ),
    automaticas,
    logistica,
  };
}

describe('DeteccionProgramadaService', () => {
  it('detecta entregas, fallas, pagos, cancelaciones, carritos y reclamos', async () => {
    const { service, automaticas } = makeService();

    await expect(service.detectar()).resolves.toEqual({
      entrega: 1,
      entrega_fallida: 1,
      pago_pendiente: 1,
      pedido_cancelado: 1,
      carrito_abandonado: 1,
      reclamo_cerrado: 1,
    });

    const claves = automaticas.registrar.mock.calls.map(
      ([, datos]) => datos.clave,
    );
    expect(claves).toEqual(
      expect.arrayContaining([
        'auto:guia:GD-1:entrega',
        'auto:guia:GD-2:entrega_fallida',
        'auto:pedido:18:pago_pendiente',
        'auto:pedido:19:pedido_cancelado',
        'auto:carrito:5',
        'auto:reclamo:4',
      ]),
    );
  });

  it('no falla si Logística no está disponible', async () => {
    const { service, automaticas, logistica } = makeService();
    logistica.getTracking.mockResolvedValue({
      disponible: false,
      guias: [],
    });

    const resumen = await service.detectar();

    expect(resumen.entrega).toBe(0);
    expect(resumen.reclamo_cerrado).toBe(1);
    expect(automaticas.registrar).toHaveBeenCalled();
  });
});
