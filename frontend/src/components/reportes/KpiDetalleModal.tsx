import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { endpoints } from '../../api/endpoints'
import type {
  CatalogosListado,
  ClienteEstado,
  ClienteMaestro,
  EmpleadoMaestro,
  FichaCliente,
  Interaccion,
  KpisCrm,
  ResumenReporte,
  Seguimiento,
  SeguimientoHistorial,
  SegmentoCliente,
} from '../../api/types'
import type { ApiError } from '../../api/client'
import { feedback } from '../../styles/ui'
import { ErrorState, LoadingState } from '../ui/AsyncState'
import { DataTable, type Column } from '../ui/DataTable'
import { DetailModal } from '../ui/DetailModal'
import { ESTADO_LABELS } from '../ui/StatusBadge'

/** KPI pulsado y, si se pulsó una barra, el grupo concreto a detallar. */
export type SolicitudDetalle = {
  id: string
  bucket?: string
  bucketLabel?: string
}

type Fila = Record<string, unknown>

type Datos = {
  segmentos: SegmentoCliente[]
  clientes: ClienteMaestro[]
  catalogos: CatalogosListado | null
  seguimientos: Seguimiento[]
  interacciones: Interaccion[]
  empleados: EmpleadoMaestro[]
  estados: Record<number, ClienteEstado>
  fichas: Record<number, FichaCliente>
  historiales: Record<number, SeguimientoHistorial[]>
}

const VACIO: Datos = {
  segmentos: [],
  clientes: [],
  catalogos: null,
  seguimientos: [],
  interacciones: [],
  empleados: [],
  estados: {},
  fichas: {},
  historiales: {},
}

type Detalle = {
  titulo: string
  regla: string
  valor: string
  columnas: string[]
  filas: Fila[]
  nota?: string
}

const dinero = (n: number | null | undefined) =>
  n == null ? '—' : `$${Math.round(n).toLocaleString('es-CL')}`
const texto = (v: unknown) => (v == null || v === '' ? '—' : String(v))
const pct = (n: number | null | undefined) => (n == null ? '—' : `${n} %`)
/** Las fechas sin hora ya están en horario local; los timestamp ISO se convierten a America/Santiago. */
const fechaSantiago = (iso: string | null | undefined): string | null => {
  if (!iso) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return null
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Santiago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(fecha)
      .map((p) => [p.type, p.value]),
  )
  return `${partes.year}-${partes.month}-${partes.day}`
}
const diasEntre = (inicio: string | null, fin: string | null) =>
  inicio && fin
    ? Math.round(
        (new Date(`${fin}T00:00:00Z`).getTime() -
          new Date(`${inicio}T00:00:00Z`).getTime()) /
          86400000,
      )
    : null

const CAMPOS: Record<string, Column<Fila>> = {
  cliente: {
    key: 'cliente',
    header: 'Cliente',
    sortValue: (f) => String(f.cliente ?? ''),
    render: (f) =>
      f.idCliente != null ? (
        <Link
          to={`/clientes/${f.idCliente}/ficha`}
          className="font-semibold hover:underline"
        >
          {texto(f.cliente)}
        </Link>
      ) : (
        texto(f.cliente)
      ),
  },
  categoria: { key: 'categoria', header: 'Categoría', sortValue: (f) => texto(f.categoria), render: (f) => texto(f.categoria) },
  tramo: { key: 'tramo', header: 'Tramo', sortValue: (f) => texto(f.tramo), render: (f) => texto(f.tramo) },
  tipo: { key: 'tipo', header: 'Tipo', sortValue: (f) => texto(f.tipo), render: (f) => texto(f.tipo) },
  potencial: { key: 'potencial', header: 'Potencial', sortValue: (f) => Number(f.potencial ?? 0), render: (f) => (f.potencial == null ? '—' : Number(f.potencial).toFixed(1)) },
  gasto: { key: 'gasto', header: 'Gasto total', sortValue: (f) => Number(f.gasto ?? 0), render: (f) => dinero(Number(f.gasto ?? 0)) },
  pedidos: { key: 'pedidos', header: 'Pedidos', sortValue: (f) => Number(f.pedidos ?? 0), render: (f) => texto(f.pedidos) },
  ticket: { key: 'ticket', header: 'Ticket promedio', sortValue: (f) => Number(f.ticket ?? 0), render: (f) => dinero(Number(f.ticket ?? 0)) },
  diasRecompra: { key: 'diasRecompra', header: 'Días entre compras', sortValue: (f) => Number(f.diasRecompra ?? -1), render: (f) => texto(f.diasRecompra) },
  resenas: { key: 'resenas', header: 'Reseñas', sortValue: (f) => Number(f.resenas ?? 0), render: (f) => texto(f.resenas) },
  calificacion: { key: 'calificacion', header: 'Calificación', sortValue: (f) => Number(f.calificacion ?? -1), render: (f) => (f.calificacion == null ? '—' : Number(f.calificacion).toFixed(1)) },
  estado: { key: 'estado', header: 'Estado', sortValue: (f) => texto(f.estado), render: (f) => ESTADO_LABELS[String(f.estado)] ?? texto(f.estado) },
  empleado: { key: 'empleado', header: 'Empleado', sortValue: (f) => texto(f.empleado), render: (f) => texto(f.empleado) },
  canal: { key: 'canal', header: 'Canal', sortValue: (f) => texto(f.canal), render: (f) => texto(f.canal) },
  fecha: { key: 'fecha', header: 'Fecha', sortValue: (f) => texto(f.fecha), render: (f) => texto(f.fecha) },
  vencimiento: { key: 'vencimiento', header: 'Vencimiento', sortValue: (f) => texto(f.vencimiento), render: (f) => texto(f.vencimiento) },
  cierre: { key: 'cierre', header: 'Cierre real', sortValue: (f) => texto(f.cierre), render: (f) => texto(f.cierre) },
  dias: { key: 'dias', header: 'Días respuesta', sortValue: (f) => Number(f.dias ?? -1), render: (f) => texto(f.dias) },
  enPlazo: { key: 'enPlazo', header: '¿En plazo?', sortValue: (f) => texto(f.enPlazo), render: (f) => texto(f.enPlazo) },
  ultimaCompra: { key: 'ultimaCompra', header: 'Última compra', sortValue: (f) => texto(f.ultimaCompra), render: (f) => texto(f.ultimaCompra) },
  reclamos: { key: 'reclamos', header: 'Reclamos', sortValue: (f) => Number(f.reclamos ?? 0), render: (f) => texto(f.reclamos) },
  devoluciones: { key: 'devoluciones', header: 'Devoluciones', sortValue: (f) => Number(f.devoluciones ?? 0), render: (f) => texto(f.devoluciones) },
  cambios: { key: 'cambios', header: 'Cambios', sortValue: (f) => Number(f.cambios ?? 0), render: (f) => texto(f.cambios) },
  idSeguimiento: { key: 'idSeguimiento', header: 'Seguimiento', sortValue: (f) => Number(f.idSeguimiento ?? 0), render: (f) => f.idSeguimiento == null ? '—' : `#${f.idSeguimiento}` },
  idInteraccion: { key: 'idInteraccion', header: 'Interacción', sortValue: (f) => Number(f.idInteraccion ?? 0), render: (f) => f.idInteraccion == null ? '—' : `#${f.idInteraccion}` },
}

const columnas = (claves: string[]) => claves.map((clave) => CAMPOS[clave])

const SIN_FILAS = [
  'tasaRespuestaEncuestas',
  'csat',
] as const

function cargarBase(): Promise<
  Pick<Datos, 'segmentos' | 'clientes' | 'catalogos' | 'seguimientos' | 'interacciones' | 'empleados'>
> {
  return Promise.all([
    endpoints.segmentacion.clientes(),
    endpoints.clientes.list(),
    endpoints.catalogos.list(),
    endpoints.seguimientos.list(),
    endpoints.interacciones.list(),
    endpoints.empleados.list(),
  ]).then(([segmentos, clientes, catalogos, seguimientos, interacciones, empleados]) => ({
    segmentos,
    clientes,
    catalogos,
    seguimientos,
    interacciones,
    empleados,
  }))
}

/** Carga la base una sola vez por sesión; los extras se marcan después de guardar para reintentar si se cierra a mitad. */
function useDatosDetalle(id: string | undefined) {
  const [datos, setDatos] = useState<Datos>(VACIO)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [intento, setIntento] = useState(0)
  const baseRef = useRef<ReturnType<typeof cargarBase> | null>(null)
  const extrasRef = useRef({ estados: false, fichas: false, historiales: false })

  useEffect(() => {
    if (!id || (SIN_FILAS as readonly string[]).includes(id)) return
    let activo = true
    setLoading(true)
    setError(null)

    const cargar = async () => {
      if (!baseRef.current) baseRef.current = cargarBase()
      const base = await baseRef.current
      if (!activo) return
      setDatos((prev) => ({ ...prev, ...base }))

      if (
        ['tasaChurn', 'clientesRecuperados', 'clientesPorEstadoCicloVida'].includes(id) &&
        !extrasRef.current.estados
      ) {
        const pares = await Promise.all(
          base.clientes.map(async (c) =>
            [c.idCliente, await endpoints.clientes.estado(c.idCliente).catch(() => null)] as const,
          ),
        )
        if (activo) {
          const estados = Object.fromEntries(
            pares.filter((p): p is readonly [number, ClienteEstado] => p[1] !== null),
          )
          setDatos((prev) => ({ ...prev, estados: { ...prev.estados, ...estados } }))
          extrasRef.current.estados = true
        }
      }

      if (
        ['reclamosCada100Pedidos', 'tasaDevolucion', 'tasaCambio'].includes(id) &&
        !extrasRef.current.fichas
      ) {
        const pares = await Promise.all(
          base.clientes.map(async (c) =>
            [c.idCliente, await endpoints.clientes.ficha(c.idCliente).catch(() => null)] as const,
          ),
        )
        if (activo) {
          const fichas = Object.fromEntries(
            pares.filter((p): p is readonly [number, FichaCliente] => p[1] !== null),
          )
          setDatos((prev) => ({ ...prev, fichas: { ...prev.fichas, ...fichas } }))
          extrasRef.current.fichas = true
        }
      }

      if (
        ['seguimientosDentroDePlazo', 'tiempoRealRespuestaDias'].includes(id) &&
        !extrasRef.current.historiales
      ) {
        const completadosCodigo = base.catalogos?.estadosSeguimiento.find(
          (e) => e.codigo === 'completado',
        )?.idEstado
        const ids = base.seguimientos
          .filter((s) => s.idEstado === completadosCodigo)
          .map((s) => s.idSeguimientoCrm)
        const pares = await Promise.all(
          ids.map(async (s) =>
            [s, await endpoints.seguimientos.historial(s).catch(() => [])] as const,
          ),
        )
        if (activo) {
          setDatos((prev) => ({
            ...prev,
            historiales: { ...prev.historiales, ...Object.fromEntries(pares) },
          }))
          extrasRef.current.historiales = true
        }
      }
    }

    cargar()
      .catch((e: ApiError) => {
        if (activo) setError(e)
      })
      .finally(() => {
        if (activo) setLoading(false)
      })

    return () => {
      activo = false
    }
  }, [id, intento])

  return {
    datos,
    loading,
    error,
    recargar: () => {
      baseRef.current = null
      extrasRef.current = { estados: false, fichas: false, historiales: false }
      setIntento((n) => n + 1)
    },
  }
}

function construir(
  solicitud: SolicitudDetalle,
  datos: Datos,
  kpis: KpisCrm | null,
  resumen: ResumenReporte | null,
): Detalle {
  const { id, bucket, bucketLabel } = solicitud
  const sufijo = bucketLabel ? ` · ${bucketLabel}` : ''
  const nombreCliente = new Map(datos.clientes.map((c) => [c.idCliente, c.nombre]))
  const tipoCliente = new Map(
    (datos.catalogos?.tiposCliente ?? []).map((t) => [t.idTipoCliente, t.nombre]),
  )
  const estadoSeg = new Map(
    (datos.catalogos?.estadosSeguimiento ?? []).map((e) => [e.idEstado, e]),
  )
  const estadoInt = new Map(
    (datos.catalogos?.estadosInteraccion ?? []).map((e) => [e.idEstado, e.codigo]),
  )
  const canal = new Map((datos.catalogos?.canales ?? []).map((c) => [c.idCanal, c.codigo]))
  const tipoInt = new Map((datos.catalogos?.tipos ?? []).map((t) => [t.idTipo, t.codigo]))
  const nombreEmpleado = new Map(datos.empleados.map((e) => [e.idEmpleado, e.nombre]))
  const interaccionPorId = new Map(datos.interacciones.map((i) => [i.idInteraccion, i]))
  const etiquetaEmpleado = (idEmpleado: number | null | undefined) =>
    idEmpleado == null ? '—' : nombreEmpleado.get(idEmpleado) ?? `#${idEmpleado}`

  // Alias de presentación: CAMPOS lee claves propias, no los nombres del API SegmentoCliente.
  const segmentos = datos.segmentos.map((s) => ({
    ...s,
    idCliente: s.idCliente,
    cliente: nombreCliente.get(s.idCliente) ?? s.nombre,
    tipo: tipoCliente.get(
      datos.clientes.find((c) => c.idCliente === s.idCliente)?.idTipoCliente ?? -1,
    ) ?? 'Sin tipo',
    categoria: s.categoriaComercial,
    potencial: s.indicePotencial,
    gasto: s.gastoTotal,
    ticket: s.ticketPromedio,
    calificacion: s.calificacionPromedio,
  }))

  const seguimientos = datos.seguimientos.map((s) => {
    const interaccion = interaccionPorId.get(s.idInteraccion)
    return {
      ...s,
      estado: estadoSeg.get(s.idEstado)?.codigo ?? '',
      cliente: interaccion ? nombreCliente.get(interaccion.idCliente) ?? `#${interaccion.idCliente}` : '—',
      idCliente: interaccion?.idCliente,
      empleado: etiquetaEmpleado(interaccion?.idEmpleado),
      idEmpleadoInicial: interaccion?.idEmpleado,
      fecha: fechaSantiago(s.fechaProgramada),
      vencimiento: fechaSantiago(s.fechaVencimiento ?? s.fechaProgramada),
    }
  })

  const interacciones = datos.interacciones.map((i) => ({
    ...i,
    canal: canal.get(i.idCanal) ?? '',
    tipo: tipoInt.get(i.idTipo) ?? '',
    estado: estadoInt.get(i.idEstado) ?? '',
    cliente: nombreCliente.get(i.idCliente) ?? `#${i.idCliente}`,
    empleado: etiquetaEmpleado(i.idEmpleado),
    fecha: fechaSantiago(i.fecha),
  }))

  const base = (titulo: string, regla: string, valor: string, columnasUsadas: string[], filas: Fila[], nota?: string): Detalle => ({
    titulo: `${titulo}${sufijo}`,
    regla,
    valor,
    columnas: columnasUsadas,
    filas,
    nota,
  })

  const porCategoria = (cat: string | undefined) =>
    segmentos.filter((s) => !cat || s.categoriaComercial === cat)

  const porTramo = (tramo: string | undefined) =>
    segmentos.filter((s) => !tramo || s.tramo === tramo)

  const compradores = segmentos.filter((s) => s.pedidos > 0)

  const segAbiertos = seguimientos.filter((s) => !estadoSeg.get(s.idEstado)?.esTerminal)
  const segCompletados = seguimientos.filter((s) => s.estado === 'completado')

  const segSla = segCompletados.map((s) => {
    const cierre = fechaSantiago(
      (datos.historiales[s.idSeguimientoCrm] ?? [])
        .filter((h) => h.estadoNuevo === 'completado')
        .map((h) => h.fecha)
        .sort()[0],
    )
    const fechaInteraccion = fechaSantiago(interaccionPorId.get(s.idInteraccion)?.fecha)
    return {
      idSeguimiento: s.idSeguimientoCrm,
      idCliente: s.idCliente,
      cliente: s.cliente,
      vencimiento: s.vencimiento,
      cierre,
      dias: diasEntre(fechaInteraccion, cierre),
      enPlazo: cierre && s.vencimiento ? (cierre <= s.vencimiento ? 'Sí' : 'No') : '—',
    }
  })

  const filasCiclo = datos.clientes.map((c) => ({
    idCliente: c.idCliente,
    cliente: c.nombre,
    estado: datos.estados[c.idCliente]?.estado ?? null,
    fecha: fechaSantiago(datos.estados[c.idCliente]?.fechaCambio),
    ultimaCompra: fechaSantiago(datos.estados[c.idCliente]?.fechaUltimaCompra),
  }))

  const filasPostventa = datos.clientes.map((c) => {
    const ficha = datos.fichas[c.idCliente]
    return {
      idCliente: c.idCliente,
      cliente: c.nombre,
      reclamos: ficha?.reclamos.length ?? 0,
      devoluciones: ficha?.devoluciones.length ?? 0,
      cambios: ficha?.cambios.length ?? 0,
      gasto: segmentos.find((s) => s.idCliente === c.idCliente)?.gastoTotal ?? 0,
    }
  })

  switch (id) {
    case 'seguimientosTotales':
      return base('Seguimientos totales', 'Todos los seguimientos registrados, sin importar su estado.', String(seguimientos.length), ['idSeguimiento', 'cliente', 'estado', 'empleado', 'fecha', 'vencimiento'], seguimientos)
    case 'casosAbiertos':
      return base('Casos abiertos', 'Seguimientos que aún no se han cerrado: pendientes, en proceso, vencidos o escalados.', String(segAbiertos.length), ['idSeguimiento', 'cliente', 'estado', 'empleado', 'vencimiento'], segAbiertos)
    case 'seguimientosCompletados':
      return base('Seguimientos completados', 'Seguimientos cerrados correctamente.', String(segCompletados.length), ['idSeguimiento', 'cliente', 'empleado', 'fecha', 'vencimiento'], segCompletados)
    case 'seguimientosPorEstado':
      return base('Seguimientos por estado', 'Cómo se reparten los seguimientos según su estado.', texto(resumen?.seguimientosPorEstado.find((r) => r.estado === bucket)?.total ?? resumen?.seguimientosPorEstado.reduce((n, r) => n + r.total, 0)), ['idSeguimiento', 'cliente', 'estado', 'empleado', 'vencimiento'], bucket ? seguimientos.filter((s) => s.estado === bucket) : seguimientos)
    case 'tiempoRespuestaPromedioDias':
      return base('Tiempo promedio planificado', 'Promedio de días entre el primer contacto y la fecha en que se planeó cerrar el seguimiento.', resumen?.tiempoRespuestaPromedioDias == null ? '—' : `${resumen.tiempoRespuestaPromedioDias} días`, ['idSeguimiento', 'cliente', 'empleado', 'fecha', 'vencimiento'], segCompletados)
    case 'casosAbiertosPorEmpleado':
      return base('Casos abiertos por empleado', 'Cuántos seguimientos abiertos tiene cada empleado que originó el contacto (no el responsable asignado).', bucket ? String(segAbiertos.filter((s) => String(s.idEmpleadoInicial) === bucket).length) : `${segAbiertos.length} en total`, ['idSeguimiento', 'cliente', 'estado', 'empleado', 'vencimiento'], bucket ? segAbiertos.filter((s) => String(s.idEmpleadoInicial) === bucket) : segAbiertos)
    case 'interaccionesTotales':
      return base('Interacciones totales', 'Todos los contactos registrados con clientes.', String(interacciones.length), ['idInteraccion', 'cliente', 'canal', 'tipo', 'estado', 'empleado', 'fecha'], interacciones)
    case 'interaccionesPorCanal':
      return base('Interacciones por canal', 'Cómo se reparten los contactos según el medio usado.', texto(resumen?.interaccionesPorCanal.find((r) => r.canal === bucket)?.total ?? resumen?.interaccionesPorCanal.reduce((n, r) => n + r.total, 0)), ['idInteraccion', 'cliente', 'canal', 'tipo', 'estado', 'fecha'], bucket ? interacciones.filter((i) => i.canal === bucket) : interacciones)
    case 'seguimientosDentroDePlazo':
      return base('Seguimientos dentro de plazo', 'De los completados, cuántos se cerraron antes de la fecha límite.', pct(kpis?.seguimientosDentroDePlazo.porcentaje), ['idSeguimiento', 'cliente', 'vencimiento', 'cierre', 'dias', 'enPlazo'], segSla, 'El cierre real se obtiene del historial de estados; la fecha límite usa vencimiento o fecha programada.')
    case 'tiempoRealRespuestaDias':
      return base('Tiempo real de respuesta', 'Promedio de días entre el primer contacto y el cierre real del seguimiento.', kpis?.tiempoRealRespuestaDias == null ? '—' : `${kpis.tiempoRealRespuestaDias} días`, ['idSeguimiento', 'cliente', 'vencimiento', 'cierre', 'dias', 'enPlazo'], segSla)
    case 'tasaRespuestaEncuestas':
      return base('Tasa de respuesta de encuestas', 'De las encuestas enviadas, cuántas fueron respondidas.', pct(kpis?.tasaRespuestaEncuestas.porcentaje), [], [], 'Las respuestas individuales viven en crm.encuesta_recepcion y no tienen endpoint de lectura; el CRM solo expone el agregado.')
    case 'csat':
      return base('CSAT', 'De las encuestas respondidas, cuántas confirman que el pedido llegó bien.', pct(kpis?.csat.porcentaje), [], [], 'Las respuestas individuales viven en crm.encuesta_recepcion y no tienen endpoint de lectura; el CRM solo expone el agregado.')
    case 'calificacionPromedio':
      return base('Calificación promedio', 'Promedio de estrellas (0 a 5) que los clientes dieron en sus reseñas.', kpis?.calificacionPromedio == null ? '—' : `★ ${kpis.calificacionPromedio.toFixed(1)}`, ['cliente', 'resenas', 'calificacion', 'categoria'], segmentos.filter((s) => s.resenas > 0), 'Se muestra el aporte por cliente (conteo y promedio); las reseñas individuales no tienen endpoint de lectura.')
    case 'totalResenas':
      return base('Total reseñas', 'Cantidad total de reseñas dejadas por clientes.', String(kpis?.totalResenas ?? 0), ['cliente', 'resenas', 'calificacion'], segmentos.filter((s) => s.resenas > 0), 'Se muestra el aporte por cliente; las reseñas individuales no tienen endpoint de lectura.')
    case 'resenasPositivas':
      return base('Reseñas positivas', 'Porcentaje de reseñas con nota 4 o más.', pct(kpis?.resenasPositivas.porcentaje), ['cliente', 'resenas', 'calificacion'], segmentos.filter((s) => s.resenas > 0), 'Se muestra el aporte por cliente; las reseñas individuales no tienen endpoint de lectura.')
    case 'reclamosCada100Pedidos':
      return base('Reclamos cada 100 pedidos', 'Cuántos reclamos se generan por cada 100 pedidos.', texto(kpis?.reclamosCada100Pedidos), ['cliente', 'reclamos', 'devoluciones', 'cambios'], [...filasPostventa].sort((a, b) => Number(b.reclamos) - Number(a.reclamos)), 'Los reclamos por cliente se leen de la ficha 360°; el denominador de pedidos de E-Commerce solo está disponible en el agregado.')
    case 'tasaDevolucion':
      return base('Tasa de devolución', 'Cuántas devoluciones se generan por cada 100 pedidos.', texto(kpis?.tasaDevolucion), ['cliente', 'devoluciones', 'reclamos', 'cambios'], [...filasPostventa].sort((a, b) => Number(b.devoluciones) - Number(a.devoluciones)), 'Las devoluciones por cliente se leen de la ficha 360°; el denominador de pedidos de E-Commerce solo está disponible en el agregado.')
    case 'tasaCambio':
      return base('Tasa de cambio', 'Cuántos cambios de producto se generan por cada 100 pedidos.', texto(kpis?.tasaCambio), ['cliente', 'cambios', 'reclamos', 'devoluciones'], [...filasPostventa].sort((a, b) => Number(b.cambios) - Number(a.cambios)), 'Los cambios por cliente se leen de la ficha 360°; el denominador de pedidos de E-Commerce solo está disponible en el agregado.')
    case 'clientesPorSegmento':
      return base('Clientes por tramo de potencial', 'Cuántos clientes hay en cada nivel de potencial (alto, medio, bajo).', texto(kpis?.clientesPorSegmento.find((r) => r.tramo === bucket)?.total ?? kpis?.clientesPorSegmento.reduce((n, r) => n + r.total, 0)), ['cliente', 'tramo', 'potencial', 'categoria', 'gasto'], porTramo(bucket))
    case 'clientesPotenciales':
      return base('Clientes potenciales', 'Clientes con buen potencial de compra.', String(kpis?.clientesPotenciales ?? 0), ['cliente', 'tramo', 'potencial', 'categoria', 'gasto'], segmentos.filter((s) => s.esPotencial).sort((a, b) => b.indicePotencial - a.indicePotencial))
    case 'tasaRecompra':
      return base('Tasa de recompra', 'De los clientes que compraron, cuántos volvieron a comprar.', pct(kpis?.tasaRecompra.porcentaje), ['cliente', 'pedidos', 'gasto', 'ticket'], compradores.sort((a, b) => b.pedidos - a.pedidos))
    case 'clientesReactivados':
      return base('Clientes reactivados', 'Clientes que volvieron a comprar después de más de 90 días sin hacerlo, en los últimos 30 días.', String(kpis?.clientesReactivados ?? 0), ['cliente', 'diasRecompra', 'pedidos', 'gasto'], compradores.sort((a, b) => (b.diasRecompra ?? -1) - (a.diasRecompra ?? -1)), 'La membresía exacta se calcula en SQL con la brecha entre compras y la ventana de 30 días; este endpoint no expone esas fechas por cliente, por eso se ordena por días entre compras como referencia.')
    case 'ltvPromedio':
      return base('LTV promedio', 'Gasto total acumulado promedio por cliente que ya compró.', dinero(kpis?.ltvPromedio), ['cliente', 'gasto', 'pedidos'], compradores.sort((a, b) => b.gastoTotal - a.gastoTotal))
    case 'ticketPromedioGlobal':
      return base('Ticket promedio global', 'Valor promedio de un pedido: todo lo vendido dividido por la cantidad de pedidos.', dinero(kpis?.ticketPromedioGlobal), ['cliente', 'ticket', 'pedidos', 'gasto'], compradores.sort((a, b) => b.gastoTotal - a.gastoTotal))
    case 'tasaChurn':
      return base('Tasa de churn', 'De los clientes que ya compraron, cuántos se volvieron inactivos.', pct(kpis?.tasaChurn.porcentaje), ['cliente', 'estado', 'pedidos', 'gasto'], compradores.filter((s) => !bucket || datos.estados[s.idCliente]?.estado === bucket))
    case 'clientesRecuperados':
      return base('Clientes recuperados', 'Clientes inactivos que volvieron a comprar.', String(kpis?.clientesRecuperados ?? 0), ['cliente', 'estado', 'fecha', 'ultimaCompra'], filasCiclo.filter((f) => f.estado === 'recuperado'))
    case 'ventasPorCategoria':
      return base('Ventas por categoría', 'Total vendido en cada categoría de cartera (Premium, Gold, Básico).', dinero(bucket ? kpis?.ventasPorCategoria.find((r) => r.categoria === bucket)?.total : kpis?.ventasPorCategoria.reduce((n, r) => n + r.total, 0)), ['cliente', 'categoria', 'potencial', 'gasto', 'pedidos'], porCategoria(bucket))
    case 'clientesPorCategoria':
      return base('Clientes por categoría', 'Cantidad de clientes en cada categoría de cartera (Premium, Gold, Básico).', texto(kpis?.clientesPorCategoria.find((r) => r.categoria === bucket)?.total ?? kpis?.clientesPorCategoria.reduce((n, r) => n + r.total, 0)), ['cliente', 'categoria', 'potencial', 'tramo', 'gasto'], porCategoria(bucket))
    case 'ventasPorTipoCliente':
      return base('Ventas por tipo de cliente', 'Total vendido separando personas y empresas.', dinero(bucket ? kpis?.ventasPorTipoCliente.find((r) => r.tipo === bucket)?.total : kpis?.ventasPorTipoCliente.reduce((n, r) => n + r.total, 0)), ['cliente', 'tipo', 'gasto', 'pedidos'], bucket ? segmentos.filter((s) => s.tipo === bucket) : segmentos)
    case 'cotizacionesPorEstado':
      return base('Cotizaciones por estado', 'Solicitudes de cotización según la etapa en que se encuentran.', texto(kpis?.cotizacionesPorEstado.find((r) => r.estado === bucket)?.total ?? kpis?.cotizacionesPorEstado.reduce((n, r) => n + r.total, 0)), ['idInteraccion', 'cliente', 'estado', 'empleado', 'fecha'], interacciones.filter((i) => i.tipo === 'solicitud_cotizacion' && (!bucket || i.estado === bucket)))
    case 'clientesPorEstadoCicloVida':
      return base('Clientes por estado del ciclo de vida', 'Cómo se reparten los clientes según su etapa: nuevo, activo, inactivo o recuperado.', texto(kpis?.clientesPorEstadoCicloVida.find((r) => r.estado === bucket)?.total ?? kpis?.clientesPorEstadoCicloVida.reduce((n, r) => n + r.total, 0)), ['cliente', 'estado', 'fecha', 'ultimaCompra'], filasCiclo.filter((f) => !bucket || f.estado === bucket))
    default:
      return base('Detalle', 'Sin detalle disponible para este indicador.', '', [], [])
  }
}

/** Muestra la regla y las filas que participan en un KPI, sin salir de Reportes. */
export function KpiDetalleModal({
  solicitud,
  kpis,
  resumen,
  onClose,
}: {
  solicitud: SolicitudDetalle | null
  kpis: KpisCrm | null
  resumen: ResumenReporte | null
  onClose: () => void
}) {
  const { datos, loading, error, recargar } = useDatosDetalle(solicitud?.id)
  if (!solicitud) return null

  const detalle = construir(solicitud, datos, kpis, resumen)

  return (
    <DetailModal
      open
      title={detalle.titulo}
      size="lg"
      onClose={onClose}
    >
      <p className="text-sm font-semibold text-ink">{detalle.regla}</p>
      <p className="mt-1 text-2xl font-display font-extrabold tabular-nums text-brick-dark">
        {detalle.valor || '—'}
      </p>
      {error ? (
        <div className="mt-4">
          <ErrorState error={error} onRetry={recargar} />
        </div>
      ) : loading ? (
        <div className="mt-4">
          <LoadingState label="Cargando registros participantes…" />
        </div>
      ) : detalle.columnas.length > 0 ? (
        <div className="mt-4">
          <DataTable
            columns={columnas(detalle.columnas)}
            rows={detalle.filas}
            getRowKey={(fila) =>
              String(fila.idSeguimiento ?? fila.idInteraccion ?? fila.idCliente ?? texto(fila.cliente))
            }
            emptyMessage="No hay registros que coincidan con este indicador."
            caption={detalle.titulo}
          />
        </div>
      ) : null}
      {detalle.nota && <p className={`mt-4 text-xs text-muted ${feedback.info}`}>{detalle.nota}</p>}
    </DetailModal>
  )
}
