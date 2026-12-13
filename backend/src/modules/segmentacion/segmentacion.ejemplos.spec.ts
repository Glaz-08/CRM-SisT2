import {
  calcularSegmento,
  parametrosDesde,
  type MetricasCliente,
} from './segmentacion.logic';

const parametros = parametrosDesde([]);

const base: MetricasCliente = {
  pedidos: 4,
  unidades: 12,
  ticketPromedio: 60000,
  gastoTotal: 240000,
  reclamos: 0,
  resueltos: 0,
  entregasFallidas: 0,
  diasResolucionPromedio: null,
  diasRecompra: null,
  primeraCompra: '2026-10-01',
  ultimaCompra: '2026-12-10',
  fechaRegistro: '2026-09-01',
};

/** Casos de ejemplo del documento (4.1): alto, medio y bajo potencial. */
describe('Casos de ejemplo de segmentación', () => {
  it('cliente de alto potencial: 100 puntos, tramo alto', () => {
    const clienteAlto: MetricasCliente = {
      ...base,
      pedidos: 6,
      unidades: 30,
      ticketPromedio: 60000,
      gastoTotal: 360000,
      primeraCompra: '2026-10-01',
      ultimaCompra: '2026-12-10',
    };

    const segmento = calcularSegmento(clienteAlto, parametros, '2026-12-13');

    expect(segmento).toMatchObject({
      satisfaccion: 'Alta',
      volumen: 'Alta',
      frecuencia: 'Alta',
      poderAdquisitivo: 'Alta',
      indicePotencial: 100,
      tramo: 'alto',
      esPotencial: true,
    });
  });

  it('cliente de potencial medio: 56 puntos, tramo medio', () => {
    const clienteMedio: MetricasCliente = {
      ...base,
      pedidos: 3,
      unidades: 6,
      ticketPromedio: 25000,
      gastoTotal: 75000,
      reclamos: 1,
      primeraCompra: '2026-06-01',
      ultimaCompra: '2026-12-01',
    };

    const segmento = calcularSegmento(clienteMedio, parametros, '2026-12-13');

    expect(segmento).toMatchObject({
      satisfaccion: 'Media',
      volumen: 'Media',
      frecuencia: 'Baja',
      poderAdquisitivo: 'Media',
      indicePotencial: 56,
      tramo: 'medio',
      esPotencial: false,
    });
  });

  it('cliente de bajo potencial: 20 puntos, tramo bajo', () => {
    const clienteBajo: MetricasCliente = {
      ...base,
      pedidos: 3,
      unidades: 3,
      ticketPromedio: 5000,
      gastoTotal: 15000,
      reclamos: 2,
      entregasFallidas: 1,
      diasResolucionPromedio: 5,
      primeraCompra: '2026-01-01',
      ultimaCompra: '2026-12-01',
    };

    const segmento = calcularSegmento(clienteBajo, parametros, '2026-12-13');

    expect(segmento).toMatchObject({
      satisfaccion: 'Baja',
      volumen: 'Baja',
      frecuencia: 'Baja',
      poderAdquisitivo: 'Baja',
      indicePotencial: 20,
      tramo: 'bajo',
      esPotencial: false,
    });
  });
});
