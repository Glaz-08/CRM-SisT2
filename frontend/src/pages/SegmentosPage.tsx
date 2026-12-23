import { useEffect, useState } from 'react'
import { endpoints } from '../api/endpoints'
import type {
  ParametrosPotencial,
  PreviewParametros,
  SegmentoCliente,
} from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ApiErrorMessage } from '../components/ui/AsyncState'
import { DataTable, type Column } from '../components/ui/DataTable'
import { DetailModal } from '../components/ui/DetailModal'
import { Field } from '../components/ui/Field'
import { FormulaPotencial } from '../components/ui/FormulaPotencial'
import { PageHeader } from '../components/ui/PageHeader'
import { Panel } from '../components/ui/Panel'
import { SectionNav } from '../components/ui/SectionNav'
import { useApiAction, useApiResource } from '../hooks/useApiResource'
import { useNombres } from '../hooks/useNombres'
import { button, feedback, form as formStyle, stat } from '../styles/ui'
import { cx } from '../styles/cx'

const CATEGORIA_LABEL: Record<string, string> = {
  premium: 'Premium',
  gold: 'Gold',
  basico: 'Básico',
}

const columns: Column<SegmentoCliente>[] = [
  { key: 'id', header: 'ID', sortValue: (row) => row.idCliente, render: (row) => <span className="font-mono text-xs">{row.idCliente}</span> },
  { key: 'nombre', header: 'Cliente', sortValue: (row) => row.nombre, render: (row) => row.nombre || '—' },
  {
    key: 'categoria',
    header: 'Categoría',
    sortValue: (row) => row.categoriaComercial,
    render: (row) => (
      <span className="font-display text-xs font-bold">
        {CATEGORIA_LABEL[row.categoriaComercial] ?? row.categoriaComercial}
      </span>
    ),
  },
  {
    key: 'indice',
    header: 'Potencial',
    sortValue: (row) => row.indicePotencial,
    render: (row) => (
      <span className="font-display font-semibold">
        {row.indicePotencial.toFixed(1)} · {row.tramo}
        {row.esPotencial ? ' ★' : ''}
      </span>
    ),
  },
  { key: 'satisfaccion', header: 'Satisfacción', sortValue: (row) => row.satisfaccion, render: (row) => row.satisfaccion.replaceAll('_', ' ') },
  {
    key: 'resena',
    header: 'Reseña',
    sortValue: (row) => row.calificacionPromedio ?? -1,
    render: (row) =>
      row.calificacionPromedio === null ? (
        <span className="text-muted">—</span>
      ) : (
        <span title={`${row.resenas} reseña(s)`}>
          ★ {row.calificacionPromedio.toFixed(1)} ({row.resenas})
        </span>
      ),
  },
  { key: 'volumen', header: 'Volumen', sortValue: (row) => row.volumen, render: (row) => row.volumen },
  { key: 'frecuencia', header: 'Frecuencia', sortValue: (row) => row.frecuencia, render: (row) => row.frecuencia },
  { key: 'poder', header: 'Poder adq.', sortValue: (row) => row.poderAdquisitivo, render: (row) => row.poderAdquisitivo },
  { key: 'vigencia', header: 'Vigencia', sortValue: (row) => row.vigencia, render: (row) => row.vigencia },
  { key: 'pedidos', header: 'Pedidos', sortValue: (row) => row.pedidos, render: (row) => row.pedidos },
  {
    key: 'ticket',
    header: 'Ticket prom.',
    sortValue: (row) => row.ticketPromedio,
    render: (row) => `$${row.ticketPromedio.toLocaleString('es-CL')}`,
  },
]

const ROLES_MODELO = new Set(['crm_analista', 'crm_admin', 'administrador'])

const pesosDe = (modelo: ParametrosPotencial) =>
  modelo.pesoPoderAdquisitivo +
  modelo.pesoSatisfaccion +
  modelo.pesoFrecuencia +
  modelo.pesoVolumen

function NumeroField({
  label,
  valor,
  onChange,
  step = '1',
  min = 0,
  max,
  hint,
}: {
  label: string
  valor: number
  onChange: (valor: number) => void
  step?: string
  min?: number
  max?: number
  hint?: string
}) {
  // El texto local permite escribir "0." y decimales sin que el formateo del
  // número borre el punto en cada pulsación.
  const [texto, setTexto] = useState(() => String(valor))
  useEffect(() => {
    if (texto.trim() === '') return
    const actual = Number(texto)
    if (!Number.isFinite(actual) || actual !== valor) setTexto(String(valor))
  }, [valor, texto])

  return (
    <Field label={label} hint={hint}>
      <input
        type="number"
        value={texto}
        step={step}
        min={min}
        max={max}
        onChange={(event) => {
          const siguiente = event.target.value
          setTexto(siguiente)
          const numero = Number(siguiente)
          if (siguiente.trim() !== '' && Number.isFinite(numero)) {
            onChange(numero)
          }
        }}
        onBlur={() => {
          const numero = Number(texto)
          setTexto(texto.trim() === '' || !Number.isFinite(numero) ? String(valor) : String(numero))
        }}
        className={formStyle.input}
      />
    </Field>
  )
}

/** Cliente promedio, segmentos, índice de potencial y modelo editable (3B.1/3B.2). */
export function SegmentosPage() {
  const { user, canWrite } = useAuth()
  const nombres = useNombres()
  const segmentos = useApiResource(() => endpoints.segmentacion.clientes(), [])
  const promedio = useApiResource(() => endpoints.segmentacion.clientePromedio(), [])
  const parametros = useApiResource(() => endpoints.segmentacion.parametros(), [])
  const recalcular = useApiAction(() => endpoints.segmentacion.recalcular())
  const previsualizar = useApiAction((modelo: ParametrosPotencial) =>
    endpoints.segmentacion.previsualizarParametros(modelo),
  )
  const guardar = useApiAction((modelo: ParametrosPotencial) =>
    endpoints.segmentacion.actualizarParametros(modelo),
  )
  const [soloPotenciales, setSoloPotenciales] = useState(false)
  const [soloConCompras, setSoloConCompras] = useState(true)
  const [productosModalAbierto, setProductosModalAbierto] = useState(false)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [modelo, setModelo] = useState<ParametrosPotencial | null>(null)
  const [preview, setPreview] = useState<PreviewParametros | null>(null)

  const puedeEditar = [user?.role, ...(user?.roles ?? [])].some(
    (rol) => rol && ROLES_MODELO.has(rol.trim().toLowerCase()),
  )
  const sumaPesos = modelo ? pesosDe(modelo) : 0
  const sumaOk = Math.abs(sumaPesos - 1) <= 0.001
  const responsableVisible = (valor?: string | null) => {
    if (!valor) return '—'
    const match = valor.match(/#(\d+)/)
    return match ? nombres.empleado(Number(match[1])) : valor
  }

  const filas = (segmentos.data ?? []).filter(
    (segmento) =>
      (!soloConCompras || segmento.pedidos > 0) &&
      (!soloPotenciales || segmento.esPotencial),
  )
  const productosMasComprados = promedio.data?.productosMasComprados ?? []

  const recalcularAhora = async () => {
    setMensaje(null)
    const resultado = await recalcular.run()
    if (resultado) {
      setMensaje(`Segmentos recalculados para ${resultado.clientes} clientes (${resultado.fecha}).`)
      segmentos.reload()
      promedio.reload()
    }
  }

  const abrirModelo = () => {
    if (!parametros.data) return
    setModelo({ ...parametros.data.parametros })
    setPreview(null)
    previsualizar.reset()
    guardar.reset()
  }

  const cambiar = <K extends keyof ParametrosPotencial>(
    campo: K,
    valor: ParametrosPotencial[K],
  ) => {
    setModelo((actual) => (actual ? { ...actual, [campo]: valor } : actual))
    setPreview(null)
  }

  const previsualizarCambios = async () => {
    if (!modelo) return
    const resultado = await previsualizar.run(modelo)
    if (resultado) setPreview(resultado)
  }

  const guardarModelo = async () => {
    if (!modelo) return
    setMensaje(null)
    const resultado = await guardar.run(modelo)
    if (resultado) {
      setMensaje(
        `Modelo actualizado por ${responsableVisible(resultado.ultimaActualizacion?.responsable)}: ` +
          `${resultado.cambios} parámetro(s) y ${resultado.clientes} clientes recalculados (${resultado.fecha}).`,
      )
      setModelo(null)
      setPreview(null)
      parametros.reload()
      segmentos.reload()
      promedio.reload()
    }
  }

  const ultima = parametros.data?.ultimaActualizacion

  return (
    <>
      <PageHeader
        title="Segmentos y potencial"
        description="Clasificación por satisfacción, volumen, frecuencia, poder adquisitivo y vigencia."
      />

      <SectionNav
        items={[
          { id: 'segmentos-resumen', label: 'Resumen' },
          { id: 'segmentos-clientes', label: 'Clientes y modelo' },
        ]}
      />

      <div id="segmentos-resumen" className={`${stat.grid} scroll-mt-40`}>
        <div className={stat.card}>
          <p className="text-xs font-semibold text-muted">Tipo de cliente más común</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.tipoCliente ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs font-semibold text-muted">Pedidos (mediana)</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.pedidos ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs font-semibold text-muted">Unidades por pedido (mediana)</p>
          <p className="font-display text-2xl font-semibold">{promedio.data?.unidadesPorPedido ?? '—'}</p>
        </div>
        <div className={stat.card}>
          <p className="text-xs font-semibold text-muted">Ticket promedio (mediana)</p>
          <p className="font-display text-2xl font-semibold">
            {promedio.data ? `$${promedio.data.ticketPromedio.toLocaleString('es-CL')}` : '—'}
          </p>
        </div>
        <div className={stat.card}>
          <p className="text-xs font-semibold text-muted">Gasto total (mediana)</p>
          <p className="font-display text-2xl font-semibold">
            {promedio.data ? `$${promedio.data.gastoTotal.toLocaleString('es-CL')}` : '—'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setProductosModalAbierto(true)}
          className={cx(
            stat.card,
            'text-left transition-colors hover:border-brick/30 focus-visible:ring-2 focus-visible:ring-brick/20',
          )}
        >
          <p className="text-xs font-semibold text-muted">Productos más comprados</p>
          <p className="font-display text-xl font-semibold">
            {productosMasComprados.length} producto(s)
          </p>
          <p className="text-sm text-brick-dark">Ver detalle →</p>
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">Cliente promedio calculado solo sobre clientes con compras completadas.</p>

      <DetailModal
        open={productosModalAbierto}
        title="Productos más comprados"
        onClose={() => setProductosModalAbierto(false)}
      >
        {productosMasComprados.length === 0 ? (
          <p className={feedback.info}>Sin productos registrados.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 pr-3">Producto</th>
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 text-right">Unidades</th>
              </tr>
            </thead>
            <tbody>
              {productosMasComprados.map((producto) => (
                <tr key={producto.idProducto} className="border-t border-line/60">
                  <td className="py-2 pr-3 font-semibold">
                    {producto.nombreProducto ?? `Producto #${producto.idProducto}`}
                  </td>
                  <td className="py-2 pr-3 font-mono text-xs text-muted">
                    {producto.sku ?? '—'}
                  </td>
                  <td className="py-2 text-right tabular-nums">{producto.unidades}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DetailModal>

      <Panel
        title="Clientes por segmento"
        id="segmentos-clientes"
        description={
          segmentos.data
            ? `${segmentos.data.length} cliente(s)` +
              (ultima ? ` · Modelo actualizado por ${responsableVisible(ultima.responsable)} el ${new Date(ultima.fecha).toLocaleString('es-CL')}` : '')
            : undefined
        }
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
            {puedeEditar && (
              <button
                type="button"
                onClick={abrirModelo}
                disabled={!parametros.data}
                className={cx(button.secondary, 'flex-none')}
              >
                Editar modelo
              </button>
            )}
            {canWrite && (
              <button
                type="button"
                onClick={() => void recalcularAhora()}
                disabled={recalcular.pending}
                className={cx(button.secondary, 'flex-none')}
              >
                {recalcular.pending ? 'Recalculando…' : 'Recalcular'}
              </button>
            )}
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

      <DetailModal
        open={modelo !== null}
        title="Modelo de potencial"
        onClose={() => {
          setModelo(null)
          setPreview(null)
        }}
      >
        {modelo && (
          <div className="flex flex-col gap-5">
            <FormulaPotencial parametros={modelo} />

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Pesos aditivos</h3>
              <div className={formStyle.grid}>
                <NumeroField
                  label="Poder adquisitivo (P)"
                  valor={modelo.pesoPoderAdquisitivo}
                  step="0.01"
                  max={1}
                  onChange={(valor) => cambiar('pesoPoderAdquisitivo', valor)}
                />
                <NumeroField
                  label="Satisfacción (S)"
                  valor={modelo.pesoSatisfaccion}
                  step="0.01"
                  max={1}
                  onChange={(valor) => cambiar('pesoSatisfaccion', valor)}
                />
                <NumeroField
                  label="Frecuencia (F)"
                  valor={modelo.pesoFrecuencia}
                  step="0.01"
                  max={1}
                  onChange={(valor) => cambiar('pesoFrecuencia', valor)}
                />
                <NumeroField
                  label="Volumen (V)"
                  valor={modelo.pesoVolumen}
                  step="0.01"
                  max={1}
                  onChange={(valor) => cambiar('pesoVolumen', valor)}
                />
              </div>
              <p className={sumaOk ? feedback.success : formStyle.error}>
                Suma: {(sumaPesos * 100).toFixed(1)}% {sumaOk ? '· válida' : '· debe ser 100%'}
              </p>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Multiplicadores de vigencia (W_vig)</h3>
              <div className={formStyle.grid}>
                <NumeroField label="Activo" valor={modelo.vigenciaActivo} step="0.01" max={1} onChange={(valor) => cambiar('vigenciaActivo', valor)} />
                <NumeroField label="Nuevo" valor={modelo.vigenciaNuevo} step="0.01" max={1} onChange={(valor) => cambiar('vigenciaNuevo', valor)} />
                <NumeroField label="Inactivo" valor={modelo.vigenciaInactivo} step="0.01" max={1} onChange={(valor) => cambiar('vigenciaInactivo', valor)} />
                <NumeroField label="Sin compras" valor={modelo.vigenciaSinCompras} step="0.01" max={1} onChange={(valor) => cambiar('vigenciaSinCompras', valor)} />
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Ventanas y mínimos</h3>
              <div className={formStyle.grid}>
                <NumeroField label="Días cliente nuevo" valor={modelo.diasClienteNuevo} min={1} onChange={(valor) => cambiar('diasClienteNuevo', valor)} />
                <NumeroField label="Días umbral de inactividad" valor={modelo.diasUmbralInactividad} min={1} onChange={(valor) => cambiar('diasUmbralInactividad', valor)} />
                <NumeroField label="Mínimo de órdenes recurrentes" valor={modelo.minOrdenesRecurrente} min={1} onChange={(valor) => cambiar('minOrdenesRecurrente', valor)} />
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Umbrales por métrica</h3>
              {([
                ['Ticket', 'umbralTicketBajo', 'umbralTicketAlto', 'modoUmbralTicket'],
                ['Volumen (unidades/pedido)', 'umbralVolumenBajo', 'umbralVolumenAlto', 'modoUmbralVolumen'],
                ['Frecuencia (pedidos/mes)', 'umbralFrecuenciaBaja', 'umbralFrecuenciaAlta', 'modoUmbralFrecuencia'],
              ] as const).map(([etiqueta, bajo, alto, modo]) => (
                <div key={etiqueta} className="grid grid-cols-1 items-end gap-3 rounded-lg border border-line p-3 sm:grid-cols-4">
                  <p className="font-display text-sm font-semibold text-ink sm:col-span-4">{etiqueta}</p>
                  <NumeroField label="Umbral bajo" valor={modelo[bajo]} onChange={(valor) => cambiar(bajo, valor)} />
                  <NumeroField label="Umbral alto" valor={modelo[alto]} onChange={(valor) => cambiar(alto, valor)} />
                  <Field label="Modo">
                    <select
                      value={modelo[modo]}
                      onChange={(event) => cambiar(modo, event.target.value as ParametrosPotencial[typeof modo])}
                      className={formStyle.input}
                    >
                      <option value="PERCENTIL">PERCENTIL (P33/P66)</option>
                      <option value="FIJO">FIJO</option>
                    </select>
                  </Field>
                </div>
              ))}
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Satisfacción</h3>
              <div className={formStyle.grid}>
                <NumeroField label="Máx. reclamos (muy satisfecho)" valor={modelo.maxReclamosMuySatisfecho} onChange={(valor) => cambiar('maxReclamosMuySatisfecho', valor)} />
                <NumeroField label="Máx. horas de resolución" valor={modelo.maxHorasResolucionSatisfecho} onChange={(valor) => cambiar('maxHorasResolucionSatisfecho', valor)} />
                <NumeroField label="Máx. tasa de atraso" valor={modelo.maxTasaAtrasoSatisfecho} step="0.01" max={1} onChange={(valor) => cambiar('maxTasaAtrasoSatisfecho', valor)} />
                <NumeroField
                  label="Peso reseñas (w_R)"
                  hint="Mezcla la calificación del cliente con las métricas operativas de satisfacción."
                  valor={modelo.pesoCalificacionSatisfaccion}
                  step="0.01"
                  max={1}
                  onChange={(valor) => cambiar('pesoCalificacionSatisfaccion', valor)}
                />
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className="font-display text-sm font-extrabold text-ink">Salida del modelo</h3>
              <div className={formStyle.grid}>
                <NumeroField label="Umbral potencial medio" valor={modelo.umbralPotencialMedio} step="0.01" max={100} onChange={(valor) => cambiar('umbralPotencialMedio', valor)} />
                <NumeroField label="Umbral potencial alto" valor={modelo.umbralPotencialAlto} step="0.01" max={100} onChange={(valor) => cambiar('umbralPotencialAlto', valor)} />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  checked={modelo.bloqueoInsatisfecho}
                  onChange={(event) => cambiar('bloqueoInsatisfecho', event.target.checked)}
                />
                Bloquear como potencial a un cliente insatisfecho
              </label>
            </section>

            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => {
                  cambiar('pesoPoderAdquisitivo', 0.35)
                  cambiar('pesoSatisfaccion', 0.3)
                  cambiar('pesoFrecuencia', 0.2)
                  cambiar('pesoVolumen', 0.15)
                  cambiar('pesoCalificacionSatisfaccion', 0.5)
                }}
                className={button.small}
              >
                Restaurar valores por defecto
              </button>
              <button
                type="button"
                onClick={() => void previsualizarCambios()}
                disabled={!sumaOk || previsualizar.pending}
                className={button.secondary}
              >
                {previsualizar.pending ? 'Calculando…' : 'Vista previa'}
              </button>
              <button
                type="button"
                onClick={() => void guardarModelo()}
                disabled={!sumaOk || guardar.pending}
                className={button.primary}
              >
                {guardar.pending ? 'Guardando…' : 'Guardar y recalcular'}
              </button>
            </div>

            <ApiErrorMessage error={previsualizar.error ?? guardar.error} />

            {preview && (
              <section className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <h3 className="font-display text-sm font-extrabold text-ink">Vista previa del cambio</h3>
                <p className="text-sm text-muted">
                  {preview.cambios} parámetro(s) modificados · {preview.suben} clientes suben ·{' '}
                  {preview.bajan} bajan · {preview.iguales} sin cambio
                </p>
                <p className="text-sm text-muted">
                  Potenciales: {preview.nuevosPotenciales} nuevos · {preview.pierdenPotencial} salen
                </p>
                {preview.clientes.every(
                  (cliente) =>
                    cliente.indiceActual === cliente.indiceNuevo &&
                    cliente.esPotencialActual === cliente.esPotencialNuevo &&
                    cliente.tramoActual === cliente.tramoNuevo,
                ) ? (
                  <p className={feedback.success}>El índice no cambia para ningún cliente.</p>
                ) : (
                  <div className="max-h-64 overflow-y-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="text-xs text-muted">
                        <tr>
                          <th className="py-1 pr-3">Cliente</th>
                          <th className="py-1 pr-3">Antes</th>
                          <th className="py-1 pr-3">Después</th>
                          <th className="py-1">Potencial</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.clientes
                          .filter(
                            (cliente) =>
                              cliente.indiceActual !== cliente.indiceNuevo ||
                              cliente.esPotencialActual !== cliente.esPotencialNuevo ||
                              cliente.tramoActual !== cliente.tramoNuevo,
                          )
                          .map((cliente) => (
                            <tr key={cliente.idCliente} className="border-t border-line/60">
                              <td className="py-1 pr-3">{cliente.nombre || `#${cliente.idCliente}`}</td>
                              <td className="py-1 pr-3 tabular-nums">
                                {cliente.indiceActual.toFixed(1)} · {cliente.tramoActual}
                              </td>
                              <td className="py-1 pr-3 tabular-nums">
                                {cliente.indiceNuevo.toFixed(1)} · {cliente.tramoNuevo}
                              </td>
                              <td className="py-1">
                                {cliente.esPotencialNuevo ? '★' : '—'}
                                {cliente.esPotencialActual !== cliente.esPotencialNuevo &&
                                  (cliente.esPotencialNuevo ? ' (nuevo)' : ' (sale)')}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="text-xs text-muted">
                  Nada se guarda hasta pulsar «Guardar y recalcular». La vista previa no escribe auditoría.
                </p>
              </section>
            )}
          </div>
        )}
      </DetailModal>
    </>
  )
}
