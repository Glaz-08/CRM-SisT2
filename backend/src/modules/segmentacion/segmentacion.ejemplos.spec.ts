import {
  calcularSegmento,
  parametrosDesde,
  type MetricasCliente,
  type Umbrales,
} from './segmentacion.logic';

const parametros = parametrosDesde([
  { clave: 'umbral_ticket_bajo', valor: 20000, modo: 'FIJO' },
  { clave: 'umbral_ticket_alto', valor: 50000, modo: 'FIJO' },
  { clave: 'umbral_volumen_bajo', valor: 2, modo: 'FIJO' },
  { clave: 'umbral_volumen_alto', valor: 5, modo: 'FIJO' },
  { clave: 'umbral_frecuencia_baja', valor: 1, modo: 'FIJO' },
  { clave: 'umbral_frecuencia_alta', valor: 2, modo: 'FIJO' },
]);
const umbrales: Umbrales = {
  ticketBajo: 20000,
  ticketAlto: 50000,
  volumenBajo: 2,
  volumenAlto: 5,
  frecuenciaBaja: 1,
  frecuenciaAlta: 2,
};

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
  resenas: 0,
  calificacionPromedio: null,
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

    const segmento = calcularSegmento(
      clienteAlto,
      parametros,
      umbrales,
      '2026-12-13',
    );

    expect(segmento).toMatchObject({
      satisfaccion: 'muy_satisfecho',
      volumen: 'Alta',
      frecuencia: 'Alta',
      poderAdquisitivo: 'Alta',
      vigencia: 'Activo',
      indicePotencial: 100,
      tramo: 'alto',
      esPotencial: true,
    });
  });

  it('cliente de potencial medio: 58 puntos, tramo medio', () => {
    const clienteMedio: MetricasCliente = {
      ...base,
      pedidos: 3,
      unidades: 18,
      ticketPromedio: 25000,
      gastoTotal: 75000,
      reclamos: 1,
      primeraCompra: '2026-06-01',
      ultimaCompra: '2026-12-01',
    };

    const segmento = calcularSegmento(
      clienteMedio,
      parametros,
      umbrales,
      '2026-12-13',
    );

    expect(segmento).toMatchObject({
      satisfaccion: 'satisfecho',
      volumen: 'Alta',
      frecuencia: 'Baja',
      poderAdquisitivo: 'Media',
      vigencia: 'Activo',
      indicePotencial: 58,
      tramo: 'medio',
      esPotencial: true,
    });
  });

  it('cliente de bajo potencial inactivo aplica W_vig 0.4: 8 puntos', () => {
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
      ultimaCompra: '2026-01-01',
    };

    const segmento = calcularSegmento(
      clienteBajo,
      parametros,
      umbrales,
      '2026-12-13',
    );

    expect(segmento).toMatchObject({
      satisfaccion: 'insatisfecho',
      volumen: 'Baja',
      frecuencia: 'Baja',
      poderAdquisitivo: 'Baja',
      vigencia: 'Inactivo',
      indicePotencial: 8,
      tramo: 'bajo',
      esPotencial: false,
    });
  });
});
