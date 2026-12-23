export type Dimension = 'Alta' | 'Media' | 'Baja' | 'Sin datos';
export type SatisfaccionNivel =
  | 'muy_satisfecho'
  | 'satisfecho'
  | 'insatisfecho'
  | 'Sin datos';
export type Vigencia = 'Sin compras' | 'Nuevo' | 'Activo' | 'Inactivo';
export type Tramo = 'alto' | 'medio' | 'bajo';
export type CategoriaComercial = 'premium' | 'gold' | 'basico';
export type ModoUmbral = 'FIJO' | 'PERCENTIL';

export interface Parametros {
  /** Pesos aditivos; deben sumar 1.00. */
  pesoPoderAdquisitivo: number;
  pesoSatisfaccion: number;
  pesoFrecuencia: number;
  pesoVolumen: number;
  /** Peso de las reseñas dentro de la satisfacción (0 a 1, independiente). */
  pesoCalificacionSatisfaccion: number;
  /** Multiplicadores W_vig, independientes de la suma de pesos. */
  vigenciaActivo: number;
  vigenciaNuevo: number;
  vigenciaInactivo: number;
  vigenciaSinCompras: number;
  diasClienteNuevo: number;
  diasUmbralInactividad: number;
  minOrdenesRecurrente: number;
  /** Umbrales de ticket, volumen y frecuencia. */
  umbralTicketBajo: number;
  umbralTicketAlto: number;
  modoUmbralTicket: ModoUmbral;
  umbralVolumenBajo: number;
  umbralVolumenAlto: number;
  modoUmbralVolumen: ModoUmbral;
  umbralFrecuenciaBaja: number;
  umbralFrecuenciaAlta: number;
  modoUmbralFrecuencia: ModoUmbral;
  /** Satisfacción. */
  maxReclamosMuySatisfecho: number;
  maxHorasResolucionSatisfecho: number;
  maxTasaAtrasoSatisfecho: number;
  /** Salida del índice. */
  umbralPotencialMedio: number;
  umbralPotencialAlto: number;
  bloqueoInsatisfecho: boolean;
}

export interface Umbrales {
  ticketBajo: number;
  ticketAlto: number;
  volumenBajo: number;
  volumenAlto: number;
  frecuenciaBaja: number;
  frecuenciaAlta: number;
}

export interface MetricasCliente {
  pedidos: number;
  unidades: number;
  ticketPromedio: number;
  gastoTotal: number;
  reclamos: number;
  resueltos: number;
  entregasFallidas: number;
  diasResolucionPromedio: number | null;
  diasRecompra: number | null;
  primeraCompra: string | null;
  ultimaCompra: string | null;
  fechaRegistro: string | null;
  /** Reseñas del cliente en `crm.user_review`. */
  resenas: number;
  calificacionPromedio: number | null;
}

export interface SegmentoCalculado {
  satisfaccion: SatisfaccionNivel;
  volumen: Dimension;
  frecuencia: Dimension;
  poderAdquisitivo: Dimension;
  vigencia: Vigencia;
  indicePotencial: number;
  tramo: Tramo;
  esPotencial: boolean;
  categoriaComercial: CategoriaComercial;
}

const num = (valor: unknown, porDefecto: number): number =>
  Number.isFinite(Number(valor)) ? Number(valor) : porDefecto;

const modo = (valor: unknown, porDefecto: ModoUmbral): ModoUmbral =>
  valor === 'PERCENTIL' || valor === 'FIJO' ? valor : porDefecto;

/** Convierte `crm.parametro` en el objeto tipado (con defaults del modelo). */
export function parametrosDesde(
  filas: { clave: string; valor: number | string; modo?: string | null }[],
): Parametros {
  const mapa = new Map(filas.map((fila) => [fila.clave, fila]));
  const valor = (clave: string, porDefecto: number): number =>
    num(mapa.get(clave)?.valor, porDefecto);

  return {
    pesoPoderAdquisitivo: valor('peso_poder_adquisitivo', 0.35),
    pesoSatisfaccion: valor('peso_satisfaccion', 0.3),
    pesoFrecuencia: valor('peso_frecuencia', 0.2),
    pesoVolumen: valor('peso_volumen', 0.15),
    pesoCalificacionSatisfaccion: valor(
      'peso_calificacion_satisfaccion',
      0.5,
    ),
    vigenciaActivo: valor('vigencia_activo', 1),
    vigenciaNuevo: valor('vigencia_nuevo', 0.8),
    vigenciaInactivo: valor('vigencia_inactivo', 0.4),
    vigenciaSinCompras: valor('vigencia_sin_compras', 0),
    diasClienteNuevo: valor('dias_cliente_nuevo', 30),
    diasUmbralInactividad: valor('dias_umbral_inactividad', 90),
    minOrdenesRecurrente: valor('min_ordenes_recurrente', 2),
    umbralTicketBajo: valor('umbral_ticket_bajo', 20000),
    umbralTicketAlto: valor('umbral_ticket_alto', 50000),
    modoUmbralTicket: modo(mapa.get('umbral_ticket_bajo')?.modo, 'PERCENTIL'),
    umbralVolumenBajo: valor('umbral_volumen_bajo', 2),
    umbralVolumenAlto: valor('umbral_volumen_alto', 5),
    modoUmbralVolumen: modo(
      mapa.get('umbral_volumen_bajo')?.modo,
      'PERCENTIL',
    ),
    umbralFrecuenciaBaja: valor('umbral_frecuencia_baja', 1),
    umbralFrecuenciaAlta: valor('umbral_frecuencia_alta', 2),
    modoUmbralFrecuencia: modo(
      mapa.get('umbral_frecuencia_baja')?.modo,
      'PERCENTIL',
    ),
    maxReclamosMuySatisfecho: valor('max_reclamos_muy_satisfecho', 0),
    maxHorasResolucionSatisfecho: valor(
      'max_horas_resolucion_satisfecho',
      24,
    ),
    maxTasaAtrasoSatisfecho: valor('max_tasa_atraso_satisfecho', 0.05),
    umbralPotencialMedio: valor('umbral_potencial_medio', 55),
    umbralPotencialAlto: valor('umbral_potencial_alto', 80),
    bloqueoInsatisfecho: valor('bloqueo_insatisfecho', 1) !== 0,
  };
}

export function pedidosPorMes(
  metricas: Pick<MetricasCliente, 'pedidos' | 'primeraCompra'>,
  hoy: string,
): number {
  if (metricas.pedidos <= 0 || !metricas.primeraCompra) return 0;
  const inicio = new Date(`${metricas.primeraCompra}T00:00:00.000Z`).getTime();
  const fin = new Date(`${hoy}T00:00:00.000Z`).getTime();
  const meses = Math.max(1, (fin - inicio) / (1000 * 60 * 60 * 24 * 30));
  return metricas.pedidos / meses;
}

export function percentil(valores: number[], fraccion: number): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const posicion = (ordenados.length - 1) * fraccion;
  const inferior = Math.floor(posicion);
  const superior = Math.ceil(posicion);
  if (inferior === superior) return ordenados[inferior];
  const peso = posicion - inferior;
  return ordenados[inferior] * (1 - peso) + ordenados[superior] * peso;
}

/**
 * Umbrales efectivos: P33/P66 de los compradores en modo PERCENTIL;
 * el valor de `crm.parametro` si el modo es FIJO o hay menos de 3 compradores.
 * Excluye compradores con gasto o unidades en cero para que P33 no se hunda
 * y nadie quede clasificado como «Alta» contra un umbral 0.
 */
export function umbralesDesde(
  p: Parametros,
  metricas: MetricasCliente[],
  hoy: string,
): Umbrales {
  const compradores = metricas.filter(
    (m) => m.pedidos > 0 && m.gastoTotal > 0 && m.unidades > 0,
  );
  const tickets = compradores.map((m) => m.ticketPromedio);
  const volumenes = compradores.map((m) => m.unidades / m.pedidos);
  const frecuencias = compradores.map((m) => pedidosPorMes(m, hoy));

  const bajo = (modo: ModoUmbral, valores: number[], fijo: number): number =>
    modo === 'PERCENTIL' && valores.length >= 3
      ? Math.round(percentil(valores, 0.33) * 100) / 100
      : fijo;
  const alto = (modo: ModoUmbral, valores: number[], fijo: number): number =>
    modo === 'PERCENTIL' && valores.length >= 3
      ? Math.round(percentil(valores, 0.66) * 100) / 100
      : fijo;

  return {
    ticketBajo: bajo(p.modoUmbralTicket, tickets, p.umbralTicketBajo),
    ticketAlto: alto(p.modoUmbralTicket, tickets, p.umbralTicketAlto),
    volumenBajo: bajo(p.modoUmbralVolumen, volumenes, p.umbralVolumenBajo),
    volumenAlto: alto(p.modoUmbralVolumen, volumenes, p.umbralVolumenAlto),
    frecuenciaBaja: bajo(
      p.modoUmbralFrecuencia,
      frecuencias,
      p.umbralFrecuenciaBaja,
    ),
    frecuenciaAlta: alto(
      p.modoUmbralFrecuencia,
      frecuencias,
      p.umbralFrecuenciaAlta,
    ),
  };
}

/** P7: señal de satisfacción con tasa de atraso y horas de resolución. */
export function clasificarSatisfaccion(
  metricas: MetricasCliente,
  p: Parametros,
): SatisfaccionNivel {
  if (metricas.pedidos < p.minOrdenesRecurrente) return 'Sin datos';
  const tasaReclamos = (metricas.reclamos / metricas.pedidos) * 100;
  const tasaAtraso =
    metricas.pedidos > 0 ? metricas.entregasFallidas / metricas.pedidos : 0;
  const horasResolucion = (metricas.diasResolucionPromedio ?? 0) * 24;
  let score =
    100 -
    Math.min(50, tasaReclamos * 4) -
    Math.min(40, tasaAtraso * 400) -
    Math.min(20, horasResolucion / 24);

  // Mezcla la calificación del cliente con las métricas operativas.
  // Number.isFinite descarta tanto null como llamadores que no proveen el campo.
  if (Number.isFinite(metricas.calificacionPromedio)) {
    const scoreResena = (Number(metricas.calificacionPromedio) / 5) * 100;
    score =
      (1 - p.pesoCalificacionSatisfaccion) * score +
      p.pesoCalificacionSatisfaccion * scoreResena;
  }

  if (score < 50) return 'insatisfecho';
  const muySatisfecho =
    metricas.reclamos <= p.maxReclamosMuySatisfecho &&
    horasResolucion <= p.maxHorasResolucionSatisfecho &&
    tasaAtraso <= p.maxTasaAtrasoSatisfecho;
  return muySatisfecho ? 'muy_satisfecho' : 'satisfecho';
}

export function puntajeSatisfaccion(nivel: SatisfaccionNivel): number {
  switch (nivel) {
    case 'muy_satisfecho':
      return 100;
    case 'satisfecho':
      return 60;
    case 'insatisfecho':
      return 20;
    default:
      return 0;
  }
}

export function clasificarVolumen(
  metricas: MetricasCliente,
  p: Parametros,
  u: Umbrales,
): Dimension {
  if (metricas.pedidos < p.minOrdenesRecurrente) return 'Sin datos';
  const promedio = metricas.unidades / metricas.pedidos;
  if (u.volumenAlto > 0 && promedio >= u.volumenAlto) return 'Alta';
  if (promedio >= u.volumenBajo) return 'Media';
  return 'Baja';
}

export function clasificarFrecuencia(
  metricas: MetricasCliente,
  p: Parametros,
  u: Umbrales,
  hoy: string,
): Dimension {
  if (metricas.pedidos < p.minOrdenesRecurrente) return 'Sin datos';
  const porMes = pedidosPorMes(metricas, hoy);
  if (porMes >= u.frecuenciaAlta) return 'Alta';
  if (porMes >= u.frecuenciaBaja) return 'Media';
  return 'Baja';
}

export function clasificarPoderAdquisitivo(
  metricas: MetricasCliente,
  p: Parametros,
  u: Umbrales,
): Dimension {
  if (metricas.pedidos < p.minOrdenesRecurrente) return 'Sin datos';
  if (u.ticketAlto > 0 && metricas.ticketPromedio >= u.ticketAlto) return 'Alta';
  if (metricas.ticketPromedio >= u.ticketBajo) return 'Media';
  return 'Baja';
}

/**
 * Precedencia aprobada:
 * Sin compras -> Nuevo -> Activo -> Inactivo.
 */
export function clasificarVigencia(
  metricas: Pick<
    MetricasCliente,
    'pedidos' | 'primeraCompra' | 'ultimaCompra' | 'fechaRegistro'
  >,
  p: Parametros,
  hoy: string,
): Vigencia {
  if (metricas.pedidos === 0 || !metricas.ultimaCompra) return 'Sin compras';

  const dias = (fecha: string): number =>
    Math.max(
      0,
      (new Date(`${hoy}T00:00:00.000Z`).getTime() -
        new Date(`${fecha}T00:00:00.000Z`).getTime()) /
        (1000 * 60 * 60 * 24),
    );

  if (
    metricas.primeraCompra &&
    dias(metricas.primeraCompra) <= p.diasClienteNuevo
  ) {
    return 'Nuevo';
  }
  if (
    metricas.pedidos >= p.minOrdenesRecurrente &&
    dias(metricas.ultimaCompra) <= p.diasUmbralInactividad
  ) {
    return 'Activo';
  }
  return 'Inactivo';
}

export function factorVigencia(vigencia: Vigencia, p: Parametros): number {
  switch (vigencia) {
    case 'Activo':
      return p.vigenciaActivo;
    case 'Nuevo':
      return p.vigenciaNuevo;
    case 'Inactivo':
      return p.vigenciaInactivo;
    default:
      return p.vigenciaSinCompras;
  }
}

export function puntajeDimension(dimension: Dimension): number {
  switch (dimension) {
    case 'Alta':
      return 100;
    case 'Media':
      return 60;
    case 'Baja':
      return 20;
    default:
      return 0;
  }
}

/** Fórmula: W_vig × (w_P·P + w_S·S + w_F·F + w_V·V). */
export function indicePotencial(
  dimensiones: Pick<
    SegmentoCalculado,
    'satisfaccion' | 'volumen' | 'poderAdquisitivo' | 'frecuencia' | 'vigencia'
  >,
  p: Parametros,
): number {
  const base =
    puntajeSatisfaccion(dimensiones.satisfaccion) * p.pesoSatisfaccion +
    puntajeDimension(dimensiones.poderAdquisitivo) *
      p.pesoPoderAdquisitivo +
    puntajeDimension(dimensiones.frecuencia) * p.pesoFrecuencia +
    puntajeDimension(dimensiones.volumen) * p.pesoVolumen;
  const indice = base * factorVigencia(dimensiones.vigencia, p);
  return Math.round(Math.max(0, Math.min(100, indice)) * 100) / 100;
}

export function tramoPotencial(indice: number, p: Parametros): Tramo {
  if (indice >= p.umbralPotencialAlto) return 'alto';
  if (indice >= p.umbralPotencialMedio) return 'medio';
  return 'bajo';
}

/** Categoría comercial: el tramo de potencial, respetando el bloqueo. */
export function categoriaComercial(
  segmento: Pick<SegmentoCalculado, 'tramo' | 'esPotencial'>,
): CategoriaComercial {
  if (segmento.esPotencial && segmento.tramo === 'alto') return 'premium';
  if (segmento.esPotencial && segmento.tramo === 'medio') return 'gold';
  return 'basico';
}

export function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0
    ? (ordenados[medio - 1] + ordenados[medio]) / 2
    : ordenados[medio];
}

export function calcularSegmento(
  metricas: MetricasCliente,
  p: Parametros,
  u: Umbrales,
  hoy: string,
): SegmentoCalculado {
  const satisfaccion = clasificarSatisfaccion(metricas, p);
  const volumen = clasificarVolumen(metricas, p, u);
  const frecuencia = clasificarFrecuencia(metricas, p, u, hoy);
  const poderAdquisitivo = clasificarPoderAdquisitivo(metricas, p, u);
  const vigencia = clasificarVigencia(metricas, p, hoy);
  const indice = indicePotencial(
    { satisfaccion, volumen, poderAdquisitivo, frecuencia, vigencia },
    p,
  );
  const bloqueado =
    p.bloqueoInsatisfecho && satisfaccion === 'insatisfecho';

  return {
    satisfaccion,
    volumen,
    frecuencia,
    poderAdquisitivo,
    vigencia,
    indicePotencial: indice,
    tramo: tramoPotencial(indice, p),
    // Potencial = tramo medio o alto; el bloqueo anula a los insatisfechos.
    esPotencial: indice >= p.umbralPotencialMedio && !bloqueado,
    categoriaComercial: categoriaComercial({
      tramo: tramoPotencial(indice, p),
      esPotencial: indice >= p.umbralPotencialMedio && !bloqueado,
    }),
  };
}
