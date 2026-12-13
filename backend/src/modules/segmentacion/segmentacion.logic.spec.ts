import {
  calcularSegmento,
  clasificarFrecuencia,
  clasificarPoderAdquisitivo,
  clasificarSatisfaccion,
  clasificarVigencia,
  clasificarVolumen,
  indicePotencial,
  mediana,
  parametrosDesde,
  type MetricasCliente,
} from './segmentacion.logic';

const parametros = parametrosDesde([
  { clave: 'dias_inactividad', valor: 90 },
  { clave: 'dias_cliente_nuevo', valor: 7 },
  { clave: 'min_pedidos_clasificacion', valor: 3 },
]);

const metricas = (parcial: Partial<MetricasCliente> = {}): MetricasCliente => ({
  pedidos: 4,
  unidades: 12,
  ticketPromedio: 60000,
  gastoTotal: 240000,
  reclamos: 0,
  resueltos: 0,
  entregasFallidas: 0,
  diasResolucionPromedio: null,
  diasRecompra: null,
  primeraCompra: '2026-01-01',
  ultimaCompra: '2026-12-01',
  fechaRegistro: '2026-01-01',
  ...parcial,
});

describe('parametrosDesde', () => {
  it('usa los valores del catálogo y deja defaults para claves faltantes', () => {
    const p = parametrosDesde([
      { clave: 'ticket_alto', valor: '40000' },
    ]);
    expect(p.ticketAlto).toBe(40000);
    expect(p.diasInactividad).toBe(90);
    expect(p.pesoSatisfaccion).toBe(0.35);
  });
});

describe('clasificación por dimensiones (2D.3)', () => {
  it('exige el mínimo de pedidos para satisfacción, volumen y poder', () => {
    const pocos = metricas({ pedidos: 2 });
    expect(clasificarSatisfaccion(pocos, parametros)).toBe('Sin datos');
    expect(clasificarVolumen(pocos, parametros)).toBe('Sin datos');
    expect(clasificarPoderAdquisitivo(pocos, parametros)).toBe('Sin datos');
  });

  it('castiga tasa de reclamos y entregas fallidas', () => {
    expect(
      clasificarSatisfaccion(
        metricas({
          reclamos: 2,
          entregasFallidas: 1,
          diasResolucionPromedio: 5,
        }),
        parametros,
      ),
    ).toBe('Baja');
    expect(
      clasificarSatisfaccion(metricas({ entregasFallidas: 5 }), parametros),
    ).toBe('Media');
    expect(clasificarSatisfaccion(metricas(), parametros)).toBe('Alta');
  });

  it('clasifica volumen, frecuencia y poder con sus umbrales', () => {
    expect(clasificarVolumen(metricas({ unidades: 20 }), parametros)).toBe('Alta');
    expect(clasificarVolumen(metricas({ unidades: 8 }), parametros)).toBe('Media');
    expect(clasificarVolumen(metricas({ unidades: 4 }), parametros)).toBe('Baja');

    expect(
      clasificarFrecuencia(metricas({ primeraCompra: '2026-11-01' }), parametros, '2026-12-13'),
    ).toBe('Alta');
    expect(
      clasificarFrecuencia(metricas({ pedidos: 2, primeraCompra: '2026-01-01' }), parametros, '2026-12-13'),
    ).toBe('Baja');

    expect(clasificarPoderAdquisitivo(metricas(), parametros)).toBe('Alta');
    expect(
      clasificarPoderAdquisitivo(metricas({ ticketPromedio: 25000 }), parametros),
    ).toBe('Media');
    expect(
      clasificarPoderAdquisitivo(metricas({ ticketPromedio: 5000 }), parametros),
    ).toBe('Baja');
  });

  it('clasifica vigencia con Nuevo, Activo, Inactivo y Sin compras (P5)', () => {
    expect(
      clasificarVigencia(metricas({ pedidos: 0, ultimaCompra: null }), parametros, '2026-12-13'),
    ).toBe('Sin compras');
    expect(
      clasificarVigencia(
        metricas({ fechaRegistro: '2026-12-10', ultimaCompra: '2026-12-10' }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Nuevo');
    expect(
      clasificarVigencia(metricas({ ultimaCompra: '2026-12-01' }), parametros, '2026-12-13'),
    ).toBe('Activo');
    expect(
      clasificarVigencia(metricas({ ultimaCompra: '2026-01-01' }), parametros, '2026-12-13'),
    ).toBe('Inactivo');
  });
});

describe('índice de potencial (2D.4)', () => {
  it('aplica los pesos 35/35/20/10', () => {
    expect(
      indicePotencial(
        {
          satisfaccion: 'Alta',
          volumen: 'Alta',
          poderAdquisitivo: 'Alta',
          frecuencia: 'Alta',
        },
        parametros,
      ),
    ).toBe(100);

    expect(
      indicePotencial(
        {
          satisfaccion: 'Alta',
          volumen: 'Media',
          poderAdquisitivo: 'Baja',
          frecuencia: 'Sin datos',
        },
        parametros,
      ),
    ).toBe(60);
  });

  it('calcula el segmento completo y su tramo', () => {
    const segmento = calcularSegmento(metricas(), parametros, '2026-12-13');
    expect(segmento).toMatchObject({
      satisfaccion: 'Alta',
      volumen: 'Media',
      poderAdquisitivo: 'Alta',
      vigencia: 'Activo',
      indicePotencial: 78,
      tramo: 'alto',
      esPotencial: true,
    });
  });
});

describe('mediana', () => {
  it('calcula mediana par, impar y vacía', () => {
    expect(mediana([1, 2, 3])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(mediana([])).toBe(0);
  });
});
