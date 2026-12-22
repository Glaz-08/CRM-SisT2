import {
  calcularSegmento,
  categoriaComercial,
  clasificarFrecuencia,
  clasificarPoderAdquisitivo,
  clasificarSatisfaccion,
  clasificarVigencia,
  clasificarVolumen,
  indicePotencial,
  mediana,
  parametrosDesde,
  percentil,
  umbralesDesde,
  tramoPotencial,
  type MetricasCliente,
  type Umbrales,
} from './segmentacion.logic';

const parametros = parametrosDesde([
  { clave: 'dias_cliente_nuevo', valor: 30, modo: 'FIJO' },
  { clave: 'dias_umbral_inactividad', valor: 90, modo: 'FIJO' },
  { clave: 'min_ordenes_recurrente', valor: 2, modo: 'FIJO' },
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
  resenas: 0,
  calificacionPromedio: null,
  ...parcial,
});

describe('parametrosDesde', () => {
  it('usa los pesos y defaults aprobados 35/30/20/15', () => {
    const p = parametrosDesde([{ clave: 'umbral_ticket_alto', valor: '40000' }]);
    expect(p.umbralTicketAlto).toBe(40000);
    expect(p.pesoPoderAdquisitivo).toBe(0.35);
    expect(p.pesoSatisfaccion).toBe(0.3);
    expect(p.pesoFrecuencia).toBe(0.2);
    expect(p.pesoVolumen).toBe(0.15);
    expect(p.pesoCalificacionSatisfaccion).toBe(0.5);
    expect(p.vigenciaActivo).toBe(1);
    expect(p.vigenciaSinCompras).toBe(0);
    expect(p.umbralPotencialMedio).toBe(55);
    expect(p.umbralPotencialAlto).toBe(80);
  });

  it('lee el peso de las reseñas desde crm.parametro', () => {
    const p = parametrosDesde([
      { clave: 'peso_calificacion_satisfaccion', valor: '0.2' },
    ]);
    expect(p.pesoCalificacionSatisfaccion).toBe(0.2);
  });
});

describe('clasificación por dimensiones (2D.3)', () => {
  it('exige el mínimo de órdenes recurentes para satisfacción, volumen y poder', () => {
    const pocos = metricas({ pedidos: 1 });
    expect(clasificarSatisfaccion(pocos, parametros)).toBe('Sin datos');
    expect(clasificarVolumen(pocos, parametros, umbrales)).toBe('Sin datos');
    expect(clasificarPoderAdquisitivo(pocos, parametros, umbrales)).toBe(
      'Sin datos',
    );
  });

  it('puntúa satisfacción con reclamos, atrasos y horas de resolución', () => {
    expect(clasificarSatisfaccion(metricas(), parametros)).toBe(
      'muy_satisfecho',
    );
    expect(
      clasificarSatisfaccion(metricas({ reclamos: 1 }), parametros),
    ).toBe('satisfecho');
    expect(
      clasificarSatisfaccion(
        metricas({
          reclamos: 2,
          entregasFallidas: 1,
          diasResolucionPromedio: 5,
        }),
        parametros,
      ),
    ).toBe('insatisfecho');
  });

  it('mezcla la calificación del cliente con las métricas operativas', () => {
    // Sin reseñas el resultado es puramente operativo (muy satisfecho).
    expect(clasificarSatisfaccion(metricas(), parametros)).toBe(
      'muy_satisfecho',
    );

    // Misma operación (2 reclamos → score operativo 50), distinta reseña:
    // calificación alta (5) sube el score a 75 → satisfecho;
    // calificación baja (0) baja el score a 25 → insatisfecho.
    const conReclamos = { reclamos: 2 };
    expect(
      clasificarSatisfaccion(
        metricas({ ...conReclamos, resenas: 2, calificacionPromedio: 5 }),
        parametros,
      ),
    ).toBe('satisfecho');
    expect(
      clasificarSatisfaccion(
        metricas({ ...conReclamos, resenas: 2, calificacionPromedio: 0 }),
        parametros,
      ),
    ).toBe('insatisfecho');

    // Con w_R = 1 la calificación manda incluso con operación impecable.
    const soloResenas = { ...parametros, pesoCalificacionSatisfaccion: 1 };
    expect(
      clasificarSatisfaccion(
        metricas({ resenas: 3, calificacionPromedio: 1 }),
        soloResenas,
      ),
    ).toBe('insatisfecho');

    // Con w_R = 0 se ignora la reseña y vuelve al resultado operativo.
    const sinResenas = { ...parametros, pesoCalificacionSatisfaccion: 0 };
    expect(
      clasificarSatisfaccion(
        metricas({ ...conReclamos, resenas: 3, calificacionPromedio: 0 }),
        sinResenas,
      ),
    ).toBe('satisfecho');
  });

  it('clasifica volumen, frecuencia y poder con sus umbrales', () => {
    expect(
      clasificarVolumen(metricas({ unidades: 20 }), parametros, umbrales),
    ).toBe('Alta');
    expect(
      clasificarVolumen(metricas({ unidades: 8 }), parametros, umbrales),
    ).toBe('Media');
    expect(
      clasificarVolumen(metricas({ unidades: 4 }), parametros, umbrales),
    ).toBe('Baja');

    expect(
      clasificarFrecuencia(
        metricas({ primeraCompra: '2026-11-01' }),
        parametros,
        umbrales,
        '2026-12-13',
      ),
    ).toBe('Alta');
    expect(
      clasificarFrecuencia(
        metricas({ pedidos: 2, primeraCompra: '2026-01-01' }),
        parametros,
        umbrales,
        '2026-12-13',
      ),
    ).toBe('Baja');

    expect(
      clasificarPoderAdquisitivo(metricas(), parametros, umbrales),
    ).toBe('Alta');
    expect(
      clasificarPoderAdquisitivo(
        metricas({ ticketPromedio: 25000 }),
        parametros,
        umbrales,
      ),
    ).toBe('Media');
    expect(
      clasificarPoderAdquisitivo(
        metricas({ ticketPromedio: 5000 }),
        parametros,
        umbrales,
      ),
    ).toBe('Baja');
  });

  it('aplica la precedencia Sin compras → Nuevo → Activo → Inactivo', () => {
    expect(
      clasificarVigencia(
        metricas({ pedidos: 0, ultimaCompra: null }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Sin compras');
    expect(
      clasificarVigencia(
        metricas({ primeraCompra: '2026-12-10', ultimaCompra: '2026-12-10' }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Nuevo');
    expect(
      clasificarVigencia(
        metricas({ ultimaCompra: '2026-12-01' }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Activo');
    expect(
      clasificarVigencia(
        metricas({ ultimaCompra: '2026-01-01' }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Inactivo');
  });

  it('no considera activo a quien no alcanza las órdenes recurrentes', () => {
    expect(
      clasificarVigencia(
        metricas({ pedidos: 1, primeraCompra: '2026-01-01', ultimaCompra: '2026-12-01' }),
        parametros,
        '2026-12-13',
      ),
    ).toBe('Inactivo');
  });
});

describe('índice de potencial (2D.4)', () => {
  it('aplica los pesos 35/30/20/15 y W_vig', () => {
    expect(
      indicePotencial(
        {
          satisfaccion: 'muy_satisfecho',
          volumen: 'Alta',
          poderAdquisitivo: 'Alta',
          frecuencia: 'Alta',
          vigencia: 'Activo',
        },
        parametros,
      ),
    ).toBe(100);

    expect(
      indicePotencial(
        {
          satisfaccion: 'satisfecho',
          volumen: 'Media',
          poderAdquisitivo: 'Alta',
          frecuencia: 'Baja',
          vigencia: 'Activo',
        },
        parametros,
      ),
    ).toBe(66);

    expect(
      indicePotencial(
        {
          satisfaccion: 'muy_satisfecho',
          volumen: 'Alta',
          poderAdquisitivo: 'Alta',
          frecuencia: 'Alta',
          vigencia: 'Nuevo',
        },
        parametros,
      ),
    ).toBe(80);

    expect(
      indicePotencial(
        {
          satisfaccion: 'muy_satisfecho',
          volumen: 'Alta',
          poderAdquisitivo: 'Alta',
          frecuencia: 'Alta',
          vigencia: 'Sin compras',
        },
        parametros,
      ),
    ).toBe(0);
  });

  it('calcula el segmento completo y su tramo', () => {
    const segmento = calcularSegmento(
      metricas(),
      parametros,
      umbrales,
      '2026-12-13',
    );
    expect(segmento).toMatchObject({
      satisfaccion: 'muy_satisfecho',
      volumen: 'Media',
      poderAdquisitivo: 'Alta',
      vigencia: 'Activo',
      indicePotencial: 78,
      tramo: 'medio',
      esPotencial: true,
    });
  });

  it('bloquea como potencial a un cliente insatisfecho', () => {
    const segmento = calcularSegmento(
      metricas({
        pedidos: 6,
        unidades: 30,
        reclamos: 2,
        entregasFallidas: 1,
        diasResolucionPromedio: 5,
        primeraCompra: '2026-10-01',
        ultimaCompra: '2026-12-10',
      }),
      parametros,
      umbrales,
      '2026-12-13',
    );
    expect(segmento.satisfaccion).toBe('insatisfecho');
    expect(segmento.indicePotencial).toBeGreaterThanOrEqual(
      parametros.umbralPotencialMedio,
    );
    expect(segmento.esPotencial).toBe(false);
  });
});

describe('categoriaComercial (D6)', () => {
  it('premium para tramo alto y potencial, gold para medio, básico el resto', () => {
    expect(categoriaComercial({ tramo: 'alto', esPotencial: true })).toBe(
      'premium',
    );
    expect(categoriaComercial({ tramo: 'medio', esPotencial: true })).toBe(
      'gold',
    );
    expect(categoriaComercial({ tramo: 'bajo', esPotencial: false })).toBe(
      'basico',
    );
  });

  it('un tramo alto bloqueado por insatisfacción queda básico', () => {
    expect(categoriaComercial({ tramo: 'alto', esPotencial: false })).toBe(
      'basico',
    );
    expect(categoriaComercial({ tramo: 'medio', esPotencial: false })).toBe(
      'basico',
    );
  });

  it('el segmento calculado expone su categoría', () => {
    const segmento = calcularSegmento(
      metricas(),
      parametros,
      umbrales,
      '2026-12-13',
    );
    expect(segmento.categoriaComercial).toBe('gold');
  });
});

describe('mediana', () => {
  it('calcula mediana par, impar y vacía', () => {
    expect(mediana([1, 2, 3])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(mediana([])).toBe(0);
  });
});

describe('percentiles, compradores sin gasto y límites exactos', () => {
  it('interpola P33/P66 y devuelve 0 para listas vacías', () => {
    expect(percentil([], 0.33)).toBe(0);
    expect(percentil([100, 200, 300, 400], 0.33)).toBeCloseTo(199, 2);
    expect(percentil([100, 200, 300, 400], 0.66)).toBeCloseTo(298, 2);
  });

  it('usa umbrales fijos con menos de 3 compradores', () => {
    const u = umbralesDesde(
      { ...parametros, modoUmbralTicket: 'PERCENTIL' },
      [metricas({ pedidos: 1, ticketPromedio: 90000 })],
      '2026-12-13',
    );
    expect(u.ticketBajo).toBe(20000);
    expect(u.ticketAlto).toBe(50000);
  });

  it('excluye compradores con gasto cero del percentil y no los clasifica como Alta', () => {
    const compradores = [0, 100, 200, 300].map((ticketPromedio) =>
      metricas({
        pedidos: 2,
        unidades: ticketPromedio > 0 ? 2 : 0,
        gastoTotal: ticketPromedio * 2,
        ticketPromedio,
        primeraCompra: '2026-10-01',
        ultimaCompra: '2026-12-10',
      }),
    );
    const u = umbralesDesde(
      { ...parametros, modoUmbralTicket: 'PERCENTIL' },
      compradores,
      '2026-12-13',
    );
    expect(u.ticketBajo).toBeCloseTo(166, 2);
    expect(u.ticketAlto).toBeCloseTo(232, 2);
    expect(
      clasificarPoderAdquisitivo(compradores[0], parametros, u),
    ).toBe('Baja');
  });

  it('un cliente sin compras siempre da índice 0 aunque W_vig sin compras sea 1', () => {
    const p = { ...parametros, vigenciaSinCompras: 1 };
    const segmento = calcularSegmento(
      metricas({ pedidos: 0, unidades: 0, gastoTotal: 0, ticketPromedio: 0 }),
      p,
      umbrales,
      '2026-12-13',
    );
    expect(segmento).toMatchObject({
      vigencia: 'Sin compras',
      satisfaccion: 'Sin datos',
      volumen: 'Sin datos',
      frecuencia: 'Sin datos',
      poderAdquisitivo: 'Sin datos',
      indicePotencial: 0,
      tramo: 'bajo',
      esPotencial: false,
    });
  });

  it('respeta los cortes exactos de tramo y la frecuencia recurrente', () => {
    expect(tramoPotencial(54.99, parametros)).toBe('bajo');
    expect(tramoPotencial(55, parametros)).toBe('medio');
    expect(tramoPotencial(79.99, parametros)).toBe('medio');
    expect(tramoPotencial(80, parametros)).toBe('alto');
    expect(
      clasificarFrecuencia(
        metricas({ pedidos: 1, primeraCompra: '2026-11-01' }),
        parametros,
        umbrales,
        '2026-12-13',
      ),
    ).toBe('Sin datos');
  });
});
