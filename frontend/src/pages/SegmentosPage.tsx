import { useState } from 'react'
import { endpoints } from '../api/endpoints'
import type { SegmentoCliente } from '../api/types'
import { ApiErrorMessage } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { button, feedback, stat } from '../styles/ui'
import { cx } from '../styles/cx'

const columns: Column<SegmentoCliente>[] = [
  { key: 'id', header: 'ID', render: (row) => <span className="font-mono text-xs">{row.idCliente}</span> },
  { key: 'nombre', header: 'Cliente', render: (row) => row.nombre || '—' },
  {
    key: 'indice',
    header: 'Potencial',
    render: (row) => (
      <span className="font-display font-semibold">
        {row.indicePotencial.toFixed(1)} · {row.tramo}
        {row.esPotencial ? ' ★' : ''}
      </span>
    ),
  },
  { key: 'satisfaccion', header: 'Satisfacción', render: (row) => row.satisfaccion },
  { key: 'volumen', header: 'Volumen', render: (row) => row.volumen },
  { key: 'frecuencia', header: 'Frecuencia', render: (row) => row.frecuencia },
  { key: 'poder', header: 'Poder adq.', render: (row) => row.poderAdquisitivo },
  { key: 'vigencia', header: 'Vigencia', render: (row) => row.vigencia },
  { key: 'pedidos', header: 'Pedidos', render: (row) => row.pedidos },
  {
    key: 'ticket',
    header: 'Ticket prom.',
    render: (row) => `$${row.ticketPromedio.toLocaleString('es-CL')}`,
  },
]

/** Cliente promedio, segmentos e índice de potencial (3B.1/3B.2). */
export function SegmentosPage() {
  const segmentos = useApiResource(() => endpoints.segmentacion.clientes(), [])
  const promedio = useApiResource(() => endpoints.segmentacion.clientePromedio(), [])
  const recalcular = useApiAction(() => endpoints.segmentacion.recalcular())
  const [soloPotenciales, setSoloPotenciales] = useState(false)
  const [soloConCompras, setSoloConCompras] = useState(true)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const filas = (segmentos.data ?? []).filter(
    (segmento) =>
      (!soloConCompras || segmento.pedidos > 0) &&
      (!soloPotenciales || segmento.esPotencial),
  )

  const recalcularAhora = async () => {
    setMensaje(null)
    const resultado = await recalcular.run()
    if (resultado) {
      setMensaje(`Segmentos recalculados para ${resultado.clientes} clientes (${resultado.fecha}).`)
      segmentos.reload()
      promedio.reload()
    }
  }

  return (
    <>
      <PageHeader
        title="Segmentos y potencial"
        description="Clasificación por satisfacción, volumen, frecuencia, poder adquisitivo y vigencia."
      />

      <div className={stat.grid}>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Tipo de cliente más común</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.tipoCliente ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Pedidos (mediana)</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.pedidos ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Unidades por pedido (mediana)</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.unidadesPorPedido ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Ticket promedio (mediana)</p>
          <p className="font-display text-2xl font-semibold">
            {promedio.data ? `$${promedio.data.ticketPromedio.toLocaleString('es-CL')}` : '—'}
          </p>
        </div>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Gasto total (mediana)</p>
          <p className="font-display text-2xl font-semibold">
            {promedio.data ? `$${promedio.data.gastoTotal.toLocaleString('es-CL')}` : '—'}
          </p>
        </div>
        <div className={stat.card}>
          <p className="text-xs uppercase tracking-wide text-muted">Productos más comprados</p>
          <p className="text-sm">
            {(promedio.data?.productosMasComprados ?? [])
              .map((producto) => `#${producto.idProducto} (${producto.unidades})`)
              .join(', ') || '—'}
          </p>
        </div>
      </div>

      <Panel
        title="Clientes por segmento"
        description={segmentos.data ? `${segmentos.data.length} cliente(s)` : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-muted">
              <input
                type="checkbox"
                checked={soloConCompras}
                onChange={(event) => setSoloConCompras(event.target.checked)}
              />
              Solo con compras
            </label>
            <label className="flex items-center gap-1 text-xs text-muted">
              <input
                type="checkbox"
                checked={soloPotenciales}
                onChange={(event) => setSoloPotenciales(event.target.checked)}
              />
              Solo potenciales
            </label>
            <button
              type="button"
              onClick={() => void recalcularAhora()}
              disabled={recalcular.pending}
              className={cx(button.secondary, 'flex-none')}
            >
              {recalcular.pending ? 'Recalculando…' : 'Recalcular'}
            </button>
          </div>
        }
      >
        <ApiErrorMessage error={recalcular.error} />
        {mensaje && <p className={feedback.success}>{mensaje}</p>}
        <DataTable
          columns={columns}
          rows={filas}
          getRowKey={(row) => row.idCliente}
          loading={segmentos.loading}
          error={segmentos.error}
          onRetry={segmentos.reload}
          emptyMessage="Sin segmentos calculados. Usa «Recalcular»."
          caption="Segmentos por cliente"
        />
      </Panel>
    </>
  )
}
