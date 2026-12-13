import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatDate, formatDateTime } from '../api/date'
import { endpoints } from '../api/endpoints'
import {
  ApiErrorMessage,
  ErrorState,
  LoadingState,
} from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { FlujoCasoModal } from '../components/ui/FlujoCasoModal'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useApiResource } from '../hooks/useApiResource'
import { button, feedback, stat, table } from '../styles/ui'
import type {
  CasoCliente,
  CobroEcommerce,
  PostventaCambio,
  PostventaDevolucion,
  PostventaReclamo,
  PostventaReembolso,
} from '../api/types'

const reclamoColumns: Column<PostventaReclamo>[] = [
  { key: 'id', header: 'Reclamo', render: (row) => <span className={table.mono}>#{row.idReclamo}</span> },
  { key: 'venta', header: 'Venta', render: (row) => <span className={table.mono}>#{row.idVenta}</span> },
  { key: 'motivo', header: 'Motivo', render: (row) => row.motivo },
  { key: 'estado', header: 'Estado', render: (row) => row.estado },
]

const reembolsoColumns: Column<PostventaReembolso>[] = [
  { key: 'id', header: 'Reembolso', render: (row) => <span className={table.mono}>#{row.idReembolso}</span> },
  { key: 'reclamo', header: 'Reclamo', render: (row) => <span className={table.mono}>#{row.idReclamo}</span> },
  {
    key: 'monto',
    header: 'Monto',
    render: (row) => `$${row.montoReembolsado.toLocaleString('es-CL')}`,
  },
  { key: 'estado', header: 'Estado', render: (row) => row.estado },
  { key: 'fecha', header: 'Solicitado', className: 'whitespace-nowrap', render: (row) => formatDateTime(row.fechaSolicitud) },
]

const cobroColumns: Column<CobroEcommerce>[] = [
  { key: 'id', header: 'Cobro', render: (row) => <span className={table.mono}>#{row.idCobro}</span> },
  { key: 'pedido', header: 'Pedido', render: (row) => <span className={table.mono}>#{row.idPedido}</span> },
  { key: 'metodo', header: 'Método', render: (row) => row.metodoPago },
  { key: 'referencia', header: 'Referencia', render: (row) => row.referenciaTransaccion },
  { key: 'fecha', header: 'Confirmado', className: 'whitespace-nowrap', render: (row) => formatDateTime(row.fechaConfirmacion) },
]

const devolucionColumns: Column<PostventaDevolucion>[] = [
  { key: 'id', header: 'Devolución', render: (row) => <span className={table.mono}>#{row.idDevolucion}</span> },
  { key: 'producto', header: 'Producto', render: (row) => <span className={table.mono}>#{row.idProducto}</span> },
  { key: 'cantidad', header: 'Cantidad', render: (row) => row.cantidad },
  { key: 'motivo', header: 'Motivo', render: (row) => row.motivo },
  { key: 'estado', header: 'Estado', render: (row) => row.estadoReclamo },
  { key: 'fecha', header: 'Fecha', className: 'whitespace-nowrap', render: (row) => formatDate(row.fechaDevolucion) },
]

const cambioColumns: Column<PostventaCambio>[] = [
  { key: 'id', header: 'Cambio', render: (row) => <span className={table.mono}>#{row.idCambio}</span> },
  { key: 'producto', header: 'Producto nuevo', render: (row) => <span className={table.mono}>#{row.idProductoNuevo}</span> },
  { key: 'justificacion', header: 'Justificación', render: (row) => row.justificacion },
  { key: 'estado', header: 'Estado', render: (row) => row.estadoReclamo },
]

const ORIGEN_LABEL: Record<string, string> = {
  'E-Commerce': 'E-Commerce',
  Postventa: 'Postventa',
  Logística: 'Logística',
  Finanzas: 'Finanzas',
  CRM: 'CRM',
}

const CATEGORIA_LABEL: Record<string, string> = {
  premium: 'Premium',
  gold: 'Gold',
  basico: 'Básico',
}

const casoColumns = (
  onGrafo: (caso: CasoCliente) => void,
): Column<CasoCliente>[] => [
  { key: 'id', header: 'Caso', sortValue: (row) => row.idInteraccion, render: (row) => <span className={table.mono}>#{row.idInteraccion}</span> },
  { key: 'fecha', header: 'Fecha', className: 'whitespace-nowrap', sortValue: (row) => row.fecha, render: (row) => formatDate(row.fecha) },
  { key: 'proceso', header: 'Proceso', sortValue: (row) => row.tipoNombre, render: (row) => `${row.tipoNombre} (${row.familia})` },
  { key: 'estado', header: 'Estado', sortValue: (row) => row.estado, render: (row) => (row.estado ? row.estado.replaceAll('_', ' ') : '—') },
  {
    key: 'actions',
    header: '',
    render: (row) => (
      <button type="button" onClick={() => onGrafo(row)} className={button.small}>
        Flujo de interacción
      </button>
    ),
  },
]

/** Ficha 360° del cliente: compras, envíos, reclamos, reembolsos y cobros (2C.3). */
export function FichaPage() {
  const { id } = useParams()
  const idCliente = Number(id)
  const ficha = useApiResource(
    () => (Number.isInteger(idCliente) && idCliente > 0
      ? endpoints.clientes.ficha(idCliente)
      : Promise.reject(new Error('ID de cliente inválido'))),
    [idCliente],
  )
  const segmentos = useApiResource(() => endpoints.segmentacion.clientes(), [])
  const segmento = segmentos.data?.find((item) => item.idCliente === idCliente)
  const casos = useApiResource(
    () =>
      Number.isInteger(idCliente) && idCliente > 0
        ? endpoints.casos.byCliente(idCliente, {})
        : Promise.resolve([]),
    [idCliente],
  )
  const estado = useApiResource(
    () =>
      Number.isInteger(idCliente) && idCliente > 0
        ? endpoints.clientes.estado(idCliente)
        : Promise.resolve(null),
    [idCliente],
  )
  const [casoGrafo, setCasoGrafo] = useState<CasoCliente | null>(null)

  const abrirGrafo = (caso: CasoCliente) => {
    setCasoGrafo(caso)
  }

  if (ficha.loading) {
    return (
      <>
        <PageHeader title="Ficha 360°" description="Cargando la vista del cliente…" />
        <LoadingState label="Cargando ficha…" />
      </>
    )
  }

  if (ficha.error) {
    return (
      <>
        <PageHeader title="Ficha 360°" />
        <ErrorState error={ficha.error} onRetry={ficha.reload} />
      </>
    )
  }

  const data = ficha.data
  if (!data) {
    return (
      <>
        <PageHeader title="Ficha 360°" />
        <p className={feedback.info}>No hay datos del cliente.</p>
      </>
    )
  }

  const pedidosSinGuia = data.pedidos.filter(
    (grupo) => grupo.guias.length === 0,
  ).length

  return (
    <>
      <PageHeader
        title={`${data.cliente.nombre || 'Cliente'} · Ficha 360°`}
        description={`RUT ${data.cliente.rut || '—'}, alta ${formatDate(data.cliente.fechaRegistro ?? '')}`}
        actions={
          <Link to="/clientes" className={button.secondary}>
            Volver a clientes
          </Link>
        }
      />

      <SectionNav
        items={[
          { id: 'ficha-historial', label: 'Historial' },
          { id: 'ficha-compras', label: 'Compras y envíos' },
          { id: 'ficha-casos', label: 'Casos' },
          { id: 'ficha-reclamos', label: 'Reclamos' },
          { id: 'ficha-reembolsos', label: 'Reembolsos' },
          { id: 'ficha-devoluciones', label: 'Devoluciones' },
          { id: 'ficha-cambios', label: 'Cambios' },
          { id: 'ficha-cobros', label: 'Cobros' },
          { id: 'ficha-carritos', label: 'Carritos' },
        ]}
      />

      <div className={stat.grid}>
        <div className={stat.card}>
          <span className={stat.label}>Pedidos</span>
          <span className={stat.value}>{data.resumen.totalPedidos}</span>
          <span className={stat.detail}>${data.resumen.totalGastado.toLocaleString('es-CL')} en total</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Reclamos abiertos</span>
          <span className={stat.value}>{data.resumen.reclamosAbiertos}</span>
          <span className={stat.detail}>{data.reclamos.length} reclamo(s) en total</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Reembolsos</span>
          <span className={stat.value}>{data.reembolsos.length}</span>
          <span className={stat.detail}>${data.resumen.totalReembolsado.toLocaleString('es-CL')}</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Cobros</span>
          <span className={stat.value}>{data.resumen.cobrosRegistrados}</span>
          <span className={stat.detail}>Pagos confirmados por Finanzas</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Carritos con líneas</span>
          <span className={stat.value}>{data.resumen.carritosAbiertos}</span>
          <span className={stat.detail}>Últimos carritos del cliente</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Potencial</span>
          <span className={stat.value}>
            {segmento ? `${segmento.indicePotencial.toFixed(1)} · ${segmento.tramo}` : '—'}
          </span>
          <span className={stat.detail}>
            {segmento
              ? `Satisfacción ${segmento.satisfaccion.replaceAll('_', ' ')}, vigencia ${segmento.vigencia}`
              : 'Sin segmento calculado'}
          </span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Categoría</span>
          <span className={stat.value}>
            {segmento
              ? (CATEGORIA_LABEL[segmento.categoriaComercial] ?? segmento.categoriaComercial)
              : '—'}
          </span>
          <span className={stat.detail}>Premium/Gold/Básico por potencial</span>
        </div>
        <div className={stat.card}>
          <span className={stat.label}>Estado del cliente</span>
          <span className={stat.value}>
            {estado.data?.estado ? <StatusBadge estado={estado.data.estado} /> : '—'}
          </span>
          <span className={stat.detail}>Ciclo de vida Nuevo → Activo → Inactivo → Recuperado</span>
        </div>
      </div>

      <Panel
        title="Historial consolidado"
        id="ficha-historial"
        description="Línea de tiempo única: compras, envíos, reclamos, cambios, devoluciones, cobros, interacciones y seguimientos."
      >
        {data.historial.length === 0 ? (
          <p className={feedback.info}>Sin eventos para este cliente.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.historial.map((evento, index) => (
              <li
                key={`${evento.idOrigen}-${evento.tipo}-${index}`}
                className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 text-sm"
              >
                <span className="font-mono text-xs text-muted">
                  {evento.fecha ? formatDate(evento.fecha) : '—'}
                </span>
                <span className="font-display text-xs font-bold uppercase">
                  {evento.tipo}
                </span>
                <span className="text-xs text-muted">
                  {ORIGEN_LABEL[evento.origen] ?? evento.origen}
                </span>
                <span className="flex-1">{evento.detalle}</span>
                {evento.estado && <StatusBadge estado={evento.estado} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Casos y flujos"
        id="ficha-casos"
        description="Cada interacción con su seguimiento; abre el flujo para ver el detalle."
      >
        {casos.error ? (
          <ApiErrorMessage error={casos.error} />
        ) : (
          <DataTable
            columns={casoColumns(abrirGrafo)}
            rows={casos.data ?? []}
            getRowKey={(row) => row.idInteraccion}
            loading={casos.loading}
            pageSize={5}
            emptyMessage="Este cliente no tiene casos registrados."
            caption="Casos del cliente"
          />
        )}
      </Panel>

      <Panel title="Compras y envíos" id="ficha-compras" description="Pedidos de E-Commerce agrupados con sus guías de Logística.">
        {data.pedidos.length === 0 ? (
          <p className={feedback.info}>El cliente no tiene pedidos.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.pedidos.map((grupo) => (
              <li key={grupo.idPedido} className="rounded-2xl border border-panel-strong bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display font-semibold">Pedido #{grupo.idPedido}</p>
                  <p className="text-sm text-muted">
                    {grupo.pedido
                      ? `${formatDate(grupo.pedido.fechaPedido)}, $${grupo.pedido.montoTotal.toLocaleString('es-CL')}, ${grupo.pedido.estadoNormalizado}`
                      : 'Pedido no presente en E-Commerce'}
                  </p>
                </div>
                {grupo.pedido?.direccionEntrega && (
                  <p className="mt-1 text-xs text-muted">
                    Entrega: {grupo.pedido.direccionEntrega}
                    {grupo.pedido.comunaEntrega ? `, ${grupo.pedido.comunaEntrega}` : ''}
                  </p>
                )}
                {grupo.guias.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 text-xs">
                    {grupo.guias.map((guia) => (
                      <li key={guia.idGuia} className="rounded-lg bg-panel px-2 py-1">
                        Guía {guia.numSeguimiento ?? guia.idGuia}, {guia.estadoActual}
                        {guia.fechaEmision ? `, ${formatDate(guia.fechaEmision)}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
        {pedidosSinGuia > 0 && (
          <p className={feedback.info}>
            {pedidosSinGuia} de {data.pedidos.length} pedido(s) sin guía de despacho.
          </p>
        )}
        {data.guiasSinPedido.length > 0 && (
          <p className={feedback.info}>
            {data.guiasSinPedido.length} guía(s) de Logística sin pedido asociado.
          </p>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel title="Reclamos" id="ficha-reclamos">
          <DataTable
            columns={reclamoColumns}
            rows={data.reclamos}
            getRowKey={(row) => row.idReclamo}
            loading={false}
            emptyMessage="Sin reclamos."
            caption="Reclamos del cliente"
          />
        </Panel>
        <Panel title="Reembolsos" id="ficha-reembolsos">
          <DataTable
            columns={reembolsoColumns}
            rows={data.reembolsos}
            getRowKey={(row) => row.idReembolso}
            loading={false}
            emptyMessage="Sin reembolsos."
            caption="Reembolsos del cliente"
          />
        </Panel>
        <Panel title="Devoluciones" id="ficha-devoluciones">
          <DataTable
            columns={devolucionColumns}
            rows={data.devoluciones}
            getRowKey={(row) => row.idDevolucion}
            loading={false}
            emptyMessage="Sin devoluciones."
            caption="Devoluciones del cliente"
          />
        </Panel>
        <Panel title="Cambios" id="ficha-cambios">
          <DataTable
            columns={cambioColumns}
            rows={data.cambios}
            getRowKey={(row) => row.idCambio}
            loading={false}
            emptyMessage="Sin cambios."
            caption="Cambios del cliente"
          />
        </Panel>
        <Panel title="Cobros" id="ficha-cobros">
          <DataTable
            columns={cobroColumns}
            rows={data.cobros}
            getRowKey={(row) => row.idCobro}
            loading={false}
            emptyMessage="Sin cobros."
            caption="Cobros del cliente"
          />
        </Panel>
        <Panel title="Carritos" id="ficha-carritos">
          {data.carritos.length === 0 ? (
            <p className={feedback.info}>Sin carritos.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {data.carritos.map((carrito) => (
                <li key={carrito.idCarrito} className="rounded-xl bg-panel p-3">
                  Carrito #{carrito.idCarrito} · {carrito.lineas} línea(s) ·{' '}
                  {carrito.unidades} unidad(es) · {formatDateTime(carrito.fechaCreacion)}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <FlujoCasoModal
        open={casoGrafo !== null}
        idCliente={idCliente}
        idCaso={casoGrafo?.idInteraccion}
        title={
          casoGrafo
            ? `Flujo de interacción · Caso #${casoGrafo.idInteraccion}: ${casoGrafo.tipoNombre}`
            : 'Flujo de interacción'
        }
        onClose={() => setCasoGrafo(null)}
      />
    </>
  )
}
