import { useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import '@xyflow/react/dist/style.css'
import { formatDate, formatDateTime } from '../../api/date'
import type { GrafoCaso as Grafo, GrafoNodo } from '../../api/types'
import { button } from '../../styles/ui'
import { cx } from '../../styles/cx'

const colores: Record<GrafoNodo['tipo'], string> = {
  interaccion: '#fbeceb',
  seguimiento: '#eef3fa',
  cambio_estado: '#ecf5ef',
}

const elk = new ELK()

const ANCHO = 250
const ALTO = 104

/** Posición lineal de respaldo si ELK no devuelve todos los nodos. */
function lineaSimple(nodos: GrafoNodo[]): Map<string, { x: number; y: number }> {
  return new Map(
    nodos.map((nodo, indice) => [
      nodo.id,
      { x: indice * (ANCHO + 60), y: 0 },
    ]),
  )
}

/** Códigos del backend (`pago_pendiente`, `en_proceso`) a texto legible. */
function humanizar(texto: string): string {
  return texto
    .replaceAll('_', ' ')
    .split(' · ')
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join(' · ')
}

function fechaNodo(nodo: GrafoNodo): string {
  if (!nodo.fecha) return '—'
  return nodo.tipo === 'cambio_estado'
    ? formatDateTime(nodo.fecha)
    : formatDate(nodo.fecha)
}

function responsableNodo(nodo: GrafoNodo): string {
  if (!nodo.responsable) return '—'
  return /^\d+$/.test(nodo.responsable)
    ? `#${nodo.responsable}`
    : nodo.responsable
}

async function ubicar(
  nodos: GrafoNodo[],
  aristas: Grafo['aristas'],
): Promise<Map<string, { x: number; y: number }>> {
  const layout = await elk.layout({
    id: 'raiz',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '32',
      'elk.layered.spacing.nodeNodeBetweenLayers': '72',
    },
    children: nodos.map((nodo) => ({
      id: nodo.id,
      width: ANCHO,
      height: ALTO,
    })),
    edges: aristas.map((arista) => ({
      id: arista.id,
      sources: [arista.origen],
      targets: [arista.destino],
    })),
  });

  return new Map(
    (layout.children ?? []).map((hijo) => [
      hijo.id,
      { x: hijo.x ?? 0, y: hijo.y ?? 0 },
    ]),
  )
}

/**
 * Vista de solo lectura del caso (3A.2/3A.3): flujo horizontal con React Flow
 * y layout ELK, más una vista de lista/línea de tiempo.
 */
export function GrafoCaso({ grafo }: { grafo: Grafo }) {
  const [vista, setVista] = useState<'grafo' | 'lista'>('grafo')
  const [posiciones, setPosiciones] = useState<
    Map<string, { x: number; y: number }>
  >(new Map())

  useEffect(() => {
    let vigente = true
    setPosiciones(new Map())
    void ubicar(grafo.nodos, grafo.aristas)
      .then((mapa) => {
        if (!vigente) return
        setPosiciones(
          mapa.size === grafo.nodos.length ? mapa : lineaSimple(grafo.nodos),
        )
      })
      .catch(() => {
        // Si ELK falla (por ejemplo, un ciclo), se usa una línea simple.
        if (vigente) setPosiciones(lineaSimple(grafo.nodos))
      })
    return () => {
      vigente = false
    }
  }, [grafo])

  const nodos = useMemo<Node[]>(
    () =>
      grafo.nodos.map((nodo) => ({
        id: nodo.id,
        position: posiciones.get(nodo.id) ?? { x: 0, y: 0 },
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        data: {
          label: (
            <div className="text-left">
              <p className="font-display text-xs font-semibold text-ink">
                {humanizar(nodo.etiqueta)}
              </p>
              {nodo.detalle && (
                <p className="mt-1 line-clamp-2 text-[10px] text-muted">
                  {humanizar(nodo.detalle)}
                </p>
              )}
              <p className="mt-1 text-[10px] text-muted">
                {fechaNodo(nodo)} · {responsableNodo(nodo)}
              </p>
            </div>
          ),
        },
        style: {
          width: ANCHO,
          minHeight: ALTO,
          background: colores[nodo.tipo],
          border: '1px solid #e3e6ea',
          borderRadius: 12,
          padding: 10,
        },
      })),
    [grafo, posiciones],
  )

  const aristas = useMemo<Edge[]>(
    () =>
      grafo.aristas.map((arista) => ({
        id: arista.id,
        source: arista.origen,
        target: arista.destino,
        type: 'smoothstep',
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#7d8792',
          width: 18,
          height: 18,
        },
        style: { stroke: '#9aa5b1', strokeWidth: 1.6 },
      })),
    [grafo],
  )

  const listo = posiciones.size === grafo.nodos.length

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setVista('grafo')}
          className={cx(button.secondary, 'px-3 py-1.5 text-sm', vista === 'grafo' && 'bg-panel-strong')}
        >
          Flujo de interacción
        </button>
        <button
          type="button"
          onClick={() => setVista('lista')}
          className={cx(button.secondary, 'px-3 py-1.5 text-sm', vista === 'lista' && 'bg-panel-strong')}
        >
          Lista / línea de tiempo
        </button>
      </div>

      {vista === 'grafo' ? (
        <div className="crm-flow h-[430px] overflow-hidden rounded-2xl border border-panel-strong bg-white">
          {grafo.nodos.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-muted">
              Sin flujo registrado para este caso.
            </p>
          ) : listo ? (
            <ReactFlow
              key={grafo.idInteraccion}
              nodes={nodos}
              edges={aristas}
              fitView
              fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              aria-label="Flujo de interacción del caso"
            >
              <Background gap={20} size={1} />
              <Controls showInteractive={false} />
            </ReactFlow>
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-muted">
              Ordenando el flujo…
            </p>
          )}
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {grafo.nodos.map((nodo) => (
            <li key={nodo.id} className="rounded-xl border border-panel-strong bg-white p-3 text-sm">
              <p className="font-display font-semibold">
                {nodo.tipo === 'cambio_estado'
                  ? 'Cambio de estado'
                  : humanizar(nodo.tipo)}{' '}
                · {humanizar(nodo.etiqueta)}
              </p>
              <p className="text-xs text-muted">
                {fechaNodo(nodo)} · responsable {responsableNodo(nodo)}
              </p>
              {nodo.detalle && <p className="mt-1">{humanizar(nodo.detalle)}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
