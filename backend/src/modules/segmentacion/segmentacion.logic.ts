export type Dimension = 'Alta' | 'Media' | 'Baja' | 'Sin datos';
export type Vigencia = 'Sin compras' | 'Nuevo' | 'Activo' | 'Inactivo';
export type Tramo = 'alto' | 'medio' | 'bajo';

export interface Parametros {
  diasInactividad: number;
  diasClienteNuevo: number;
  minPedidos: number;
  frecuenciaAlta: number;
  frecuenciaMedia: number;
  volumenAlto: number;
  volumenMedio: number;
  ticketAlto: number;
  ticketMedio: number;
  satisfaccionAlta: number;
  satisfaccionMedia: number;
  potencialAlto: number;
  potencialMedio: number;
  pesoSatisfaccion: number;
  pesoVolumen: number;
  pesoPoder: number;
  pesoFrecuencia: number;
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
}

export interface SegmentoCalculado {
  satisfaccion: Dimension;
  volumen: Dimension;
  frecuencia: Dimension;
  poderAdquisitivo: Dimension;
  vigencia: Vigencia;
  indicePotencial: number;
  tramo: Tramo;
  esPotencial: boolean;
}

const num = (valor: unknown, porDefecto: number): number =>
  Number.isFinite(Number(valor)) ? Number(valor) : porDefecto;

/** Convierte las filas de `crm.parametro` en el objeto tipado. */
export function parametrosDesde(
  filas: { clave: string; valor: number | string }[],
): Parametros {
  const mapa = new Map(filas.map((fila) => [fila.clave, fila.valor]));
  return {
    diasInactividad: num(mapa.get('dias_inactividad'), 90),
    diasClienteNuevo: num(mapa.get('dias_cliente_nuevo'), 7),
    minPedidos: num(mapa.get('min_pedidos_clasificacion'), 3),
    frecuenciaAlta: num(mapa.get('frecuencia_alta'), 2),
    frecuenciaMedia: num(mapa.get('frecuencia_media'), 1),
    volumenAlto: num(mapa.get('volumen_alto'), 5),
    volumenMedio: num(mapa.get('volumen_medio'), 2),
    ticketAlto: num(mapa.get('ticket_alto'), 50000),
    ticketMedio: num(mapa.get('ticket_medio'), 20000),
    satisfaccionAlta: num(mapa.get('satisfaccion_alta'), 80),
    satisfaccionMedia: num(mapa.get('satisfaccion_media'), 50),
    potencialAlto: num(mapa.get('potencial_alto'), 70),
    potencialMedio: num(mapa.get('potencial_medio'), 40),
    pesoSatisfaccion: num(mapa.get('peso_satisfaccion'), 0.35),
    pesoVolumen: num(mapa.get('peso_volumen'), 0.35),
    pesoPoder: num(mapa.get('peso_poder'), 0.2),
    pesoFrecuencia: num(mapa.get('peso_frecuencia'), 0.1),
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

/** P7: cada señal se puntúa por separado y se usa tasa de reclamos, no conteo. */
export function clasificarSatisfaccion(
  metricas: MetricasCliente,
  p: Parametros,
): Dimension {
  if (metricas.pedidos < p.minPedidos) return 'Sin datos';
  const tasa = (metricas.reclamos / metricas.pedidos) * 100;
  const score =
    100 -
    Math.min(50, tasa * 4) -
    Math.min(40, metricas.entregasFallidas * 10) -
    Math.min(20, metricas.diasResolucionPromedio ?? 0);
  const normalizado = Math.max(0, Math.min(100, score));
  if (normalizado >= p.satisfaccionAlta) return 'Alta';
  if (normalizado >= p.satisfaccionMedia) return 'Media';
  return 'Baja';
}

export function clasificarVolumen(
  metricas: MetricasCliente,
  p: Parametros,
): Dimension {
  if (metricas.pedidos < p.minPedidos) return 'Sin datos';
  const promedio = metricas.unidades / metricas.pedidos;
  if (promedio >= p.volumenAlto) return 'Alta';
  if (promedio >= p.volumenMedio) return 'Media';
  return 'Baja';
}

export function clasificarFrecuencia(
  metricas: MetricasCliente,
  p: Parametros,
  hoy: string,
): Dimension {
  if (metricas.pedidos === 0) return 'Sin datos';
  const porMes = pedidosPorMes(metricas, hoy);
  if (porMes >= p.frecuenciaAlta) return 'Alta';
  if (porMes >= p.frecuenciaMedia) return 'Media';
  return 'Baja';
}

export function clasificarPoderAdquisitivo(
  metricas: MetricasCliente,
  p: Parametros,
): Dimension {
  if (metricas.pedidos < p.minPedidos) return 'Sin datos';
  if (metricas.ticketPromedio >= p.ticketAlto) return 'Alta';
  if (metricas.ticketPromedio >= p.ticketMedio) return 'Media';
  return 'Baja';
}

export function clasificarVigencia(
  metricas: Pick<MetricasCliente, 'pedidos' | 'ultimaCompra' | 'fechaRegistro'>,
  p: Parametros,
  hoy: string,
): Vigencia {
  if (metricas.pedidos === 0 || !metricas.ultimaCompra) return 'Sin compras';
  const dias = (fecha: string): number =>
    (new Date(`${hoy}T00:00:00.000Z`).getTime() -
      new Date(`${fecha}T00:00:00.000Z`).getTime()) /
    (1000 * 60 * 60 * 24);
  if (metricas.fechaRegistro && dias(metricas.fechaRegistro) <= p.diasClienteNuevo) {
    return 'Nuevo';
  }
  return dias(metricas.ultimaCompra) <= p.diasInactividad ? 'Activo' : 'Inactivo';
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

/** P2: pesos 35/35/20/10 sobre satisfacción, volumen, poder y frecuencia. */
export function indicePotencial(
  dimensiones: Pick<
    SegmentoCalculado,
    'satisfaccion' | 'volumen' | 'poderAdquisitivo' | 'frecuencia'
  >,
  p: Parametros,
): number {
  const indice =
    puntajeDimension(dimensiones.satisfaccion) * p.pesoSatisfaccion +
    puntajeDimension(dimensiones.volumen) * p.pesoVolumen +
    puntajeDimension(dimensiones.poderAdquisitivo) * p.pesoPoder +
    puntajeDimension(dimensiones.frecuencia) * p.pesoFrecuencia;
  return Math.round(indice * 100) / 100;
}

export function tramoPotencial(indice: number, p: Parametros): Tramo {
  if (indice >= p.potencialAlto) return 'alto';
  if (indice >= p.potencialMedio) return 'medio';
  return 'bajo';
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
  hoy: string,
): SegmentoCalculado {
  const satisfaccion = clasificarSatisfaccion(metricas, p);
  const volumen = clasificarVolumen(metricas, p);
  const frecuencia = clasificarFrecuencia(metricas, p, hoy);
  const poderAdquisitivo = clasificarPoderAdquisitivo(metricas, p);
  const vigencia = clasificarVigencia(metricas, p, hoy);
  const indice = indicePotencial(
    { satisfaccion, volumen, poderAdquisitivo, frecuencia },
    p,
  );
  return {
    satisfaccion,
    volumen,
    frecuencia,
    poderAdquisitivo,
    vigencia,
    indicePotencial: indice,
    tramo: tramoPotencial(indice, p),
    esPotencial: indice >= p.potencialAlto,
  };
}
