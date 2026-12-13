/**
 * Combinaciones de clases reutilizables.
 * Los colores (brick, stud, panel, etc.) se definen en src/index.css (@theme).
 */

export const layout = {
  page: 'min-h-screen bg-canvas',
  container: 'mx-auto w-full max-w-6xl px-4 sm:px-6',
  main: 'mx-auto grid w-full max-w-6xl gap-6 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[15rem_1fr]',
  content: 'flex min-w-0 flex-col gap-6',
} as const

export const header = {
  bar: 'relative bg-brick shadow-sm',
  inner: 'mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6',
  logo: 'font-brand text-2xl font-semibold tracking-tight text-white',
  logoTag:
    'ml-2 rounded-md bg-stud px-1.5 py-0.5 align-middle font-display text-[11px] font-bold text-brick-dark',
  nav: 'order-3 flex w-full gap-5 overflow-x-auto font-display text-sm font-bold text-white/85',
  navLink:
    'whitespace-nowrap rounded-md px-1 py-0.5 outline-none transition-colors hover:text-stud focus-visible:ring-2 focus-visible:ring-stud',
  actions: 'ml-auto flex items-center gap-3',
  studs: 'pointer-events-none absolute inset-x-0 top-full flex gap-5 overflow-hidden px-6',
  stud: 'h-2 w-8 shrink-0 rounded-b-md bg-brick',
} as const

export const panel = {
  base: 'rounded-2xl border border-line bg-white p-5',
  title: 'font-display text-lg font-extrabold tracking-tight text-ink',
} as const

export const sidebar = {
  root: 'hidden flex-col gap-4 self-start lg:sticky lg:top-6 lg:flex',
  heading: 'px-3 text-xs font-semibold text-muted',
  list: 'flex flex-col gap-1',
  item:
    'flex items-center gap-3 rounded-lg border-l-2 border-transparent px-3 py-2 text-sm text-ink/80 outline-none transition-colors hover:bg-panel hover:text-ink focus-visible:ring-2 focus-visible:ring-brick',
  itemActive: 'border-transparent bg-panel text-ink shadow-[inset_2px_0_0_var(--color-brick)]',
  dot: 'size-2.5 shrink-0 rounded-full',
  label: 'flex-1 font-display font-semibold',
  count: 'rounded-full bg-panel px-2 py-0.5 font-display text-xs font-semibold tabular-nums text-muted',
} as const

export const card = {
  grid: 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3',
  base: 'flex h-full scroll-mt-10 flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-brick/30',
  head: 'flex items-center gap-3',
  media: 'flex size-11 shrink-0 items-center justify-center rounded-lg bg-panel',
  title: 'font-display text-base font-extrabold leading-tight tracking-tight text-ink',
  text: 'text-sm leading-relaxed text-muted',
  footer: 'mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm',
  count: 'whitespace-nowrap font-display text-xs font-semibold text-muted',
  cta: 'whitespace-nowrap font-display text-sm font-bold text-brick-dark transition-transform group-hover:translate-x-0.5',
} as const

export const search = {
  root: 'relative w-full max-w-xl',
  icon: 'pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted',
  input:
    'w-full rounded-lg border border-line bg-white py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-muted/60 outline-none transition-colors focus:border-brick focus-visible:ring-2 focus-visible:ring-brick/20',
} as const

export const button = {
  primary:
    'inline-flex items-center justify-center rounded-lg bg-brick-dark px-4 py-2.5 font-display text-sm font-bold text-white outline-none transition-colors hover:bg-ink focus-visible:ring-2 focus-visible:ring-stud',
  secondary:
    'inline-flex items-center justify-center rounded-lg border border-panel-strong bg-white px-4 py-2.5 font-display text-sm font-bold text-ink outline-none transition-colors hover:bg-panel focus-visible:ring-2 focus-visible:ring-brick disabled:opacity-50',
  small:
    'inline-flex items-center justify-center gap-2 rounded-lg border border-panel-strong bg-white px-3 py-1.5 font-display text-xs font-bold text-ink outline-none transition-colors hover:bg-panel focus-visible:ring-2 focus-visible:ring-brick disabled:opacity-40',
  tab:
    'inline-flex items-center justify-center rounded-lg border border-panel-strong bg-white px-3 py-1.5 font-display text-sm font-bold text-muted outline-none transition-colors hover:bg-panel focus-visible:ring-2 focus-visible:ring-brick',
  tabActive:
    'inline-flex items-center justify-center rounded-lg border border-brick bg-brick px-3 py-1.5 font-display text-sm font-bold text-white outline-none transition-colors hover:bg-brick-dark focus-visible:ring-2 focus-visible:ring-brick',
} as const

/** Mini ventana emergente para probar la API (usa <dialog> nativo). */
export const dialog = {
  root:
    'm-auto w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/50 backdrop:backdrop-blur-[2px]',
  body: 'flex flex-col items-center gap-3 px-6 pb-6 pt-7 text-center',
  icon: 'flex size-16 items-center justify-center rounded-full',
  title: 'font-display text-2xl font-extrabold tracking-tight',
  text: 'text-sm leading-relaxed text-muted',
  detail: 'rounded-lg bg-panel px-3 py-2 font-mono text-xs text-ink',
  actions: 'mt-2 flex w-full flex-col-reverse gap-2 sm:flex-row',
} as const

/** Apariencia según el resultado de la prueba de la API. */
export const healthTone = {
  checking: { icon: 'bg-panel text-muted' },
  ok: { icon: 'bg-lego-green text-white' },
  error: { icon: 'bg-brick text-white' },
} as const

export const text = {
  h1: 'font-brand text-4xl font-bold tracking-tight text-ink sm:text-5xl',
  lead: 'max-w-[62ch] text-base leading-relaxed text-muted',
  empty: 'rounded-xl border border-dashed border-panel-strong bg-white px-5 py-8 text-center text-muted',
} as const

/** Cabecera y acciones comunes de las pantallas de datos. */
export const page = {
  header: 'flex flex-col gap-2 border-b border-line pb-5',
  title: 'font-brand text-3xl font-bold tracking-tight text-ink sm:text-4xl',
  description: 'max-w-[68ch] text-[0.95rem] leading-relaxed text-muted',
  actions: 'flex flex-wrap items-center gap-2',
} as const

/** Controles de formulario; el foco usa el rojo de marca para conservar el tema Lego. */
export const form = {
  grid: 'grid grid-cols-1 gap-4 sm:grid-cols-2',
  field: 'flex flex-col gap-1.5',
  label: 'font-display text-sm font-semibold text-ink',
  input:
    'w-full rounded-lg border border-panel-strong bg-white px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brick focus-visible:ring-2 focus-visible:ring-brick/20 disabled:opacity-60',
  textarea:
    'min-h-24 w-full resize-y rounded-lg border border-panel-strong bg-white px-3 py-2 font-body text-sm text-ink outline-none transition-colors placeholder:text-muted/70 focus:border-brick focus-visible:ring-2 focus-visible:ring-brick/20 disabled:opacity-60',
  code: 'min-h-48 w-full resize-y rounded-lg border border-panel-strong bg-ink px-3 py-2 font-mono text-xs leading-relaxed text-white outline-none focus:border-stud focus-visible:ring-2 focus-visible:ring-stud/40',
  hint: 'text-xs leading-relaxed text-muted',
  error: 'text-xs font-semibold text-brick-dark',
  actions: 'flex flex-wrap items-center gap-2 pt-1',
  inline: 'flex flex-wrap items-end gap-3',
  inlineField: 'flex min-w-36 flex-1 flex-col gap-1.5',
} as const

/** Tabla con scroll horizontal para no romper el layout en pantallas angostas. */
export const table = {
  wrapper: 'w-full overflow-x-auto',
  root: 'w-full min-w-[42rem] border-collapse text-left text-[13px]',
  head: 'border-b border-panel-strong text-[11px] uppercase tracking-wide text-muted',
  th: 'whitespace-nowrap px-3 py-2 font-display font-bold',
  body: 'divide-y divide-line',
  tr: 'align-top transition-colors hover:bg-panel/60',
  td: 'px-3 py-2.5 text-ink',
  muted: 'text-muted',
  mono: 'font-mono text-xs text-muted',
} as const

/** Mensajes de resultado y lista de errores de validación del backend. */
export const feedback = {
  success: 'rounded-lg border border-lego-green/25 bg-lego-green/10 px-4 py-3 text-sm text-ink',
  error: 'rounded-lg border border-brick/25 bg-brick/10 px-4 py-3 text-sm text-ink',
  info: 'rounded-lg border border-line bg-panel px-4 py-3 text-sm text-muted',
  list: 'mt-2 list-disc space-y-1 pl-5 text-xs text-muted',
} as const

/** Colores por estado de seguimiento, más un tono neutro para etiquetas libres. */
export const badge = {
  base: 'inline-flex items-center rounded-full px-2.5 py-0.5 font-display text-xs font-bold',
  pendiente: 'bg-lego-yellow/20 text-ink',
  en_proceso: 'bg-lego-blue/15 text-lego-blue',
  completado: 'bg-lego-green/15 text-lego-green',
  cancelado: 'bg-brick/15 text-brick-dark',
  neutral: 'bg-panel text-muted',
} as const

/** Pestañas simples del Mock ERP (sin router: solo cambian el panel visible). */
export const tabs = {
  list: 'flex flex-wrap gap-2 border-b border-line pb-2',
  item: 'rounded-full px-4 py-1.5 font-display text-sm font-semibold text-muted outline-none transition-colors hover:bg-panel focus-visible:ring-2 focus-visible:ring-brick',
  active: 'bg-brick text-white hover:bg-brick',
} as const

/** Tarjetas de métricas del reporte. */
export const stat = {
  grid: 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3',
  card: 'flex flex-col gap-1 rounded-xl border border-line bg-white p-4',
  label: 'font-display text-xs font-semibold text-muted',
  value: 'font-display text-3xl font-extrabold tabular-nums tracking-tight text-ink',
  detail: 'text-sm leading-relaxed text-muted',
} as const

/** Cronología del historial. */
export const timeline = {
  list: 'flex flex-col gap-3',
  item: 'flex flex-col gap-1 rounded-xl border border-line bg-white p-4',
  meta: 'flex flex-wrap items-center gap-2 text-xs text-muted',
  title: 'font-display text-base font-bold text-ink',
  text: 'text-sm leading-relaxed text-muted',
} as const

/** Bloque de solo lectura para el payload de un evento. */
export const json = {
  root: 'max-h-72 overflow-auto rounded-lg bg-ink p-3 font-mono text-xs leading-relaxed text-white',
} as const

/** Color de cada pieza (ladrillo, punto del menú) por módulo. */
export const brickColor = {
  red: 'text-lego-red',
  blue: 'text-lego-blue',
  yellow: 'text-lego-yellow',
  green: 'text-lego-green',
  orange: 'text-lego-orange',
} as const

export const dotColor = {
  red: 'bg-lego-red',
  blue: 'bg-lego-blue',
  yellow: 'bg-lego-yellow',
  green: 'bg-lego-green',
  orange: 'bg-lego-orange',
} as const

export type BrickColor = keyof typeof brickColor
export type HealthTone = keyof typeof healthTone
