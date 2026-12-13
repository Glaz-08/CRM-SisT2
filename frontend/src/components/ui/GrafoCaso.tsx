import { useEffect, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import '@xyflow/react/dist/style.css'
import type { GrafoCaso as Grafo, GrafoNodo } from '../../api/types'
import { formatDateTime } from '../../api/date'
import { button } from '../../styles/ui'
import { cx } from '../../styles/cx'

const colores: Record<GrafoNodo['tipo'], string> = {
  interaccion: '#fde8e4',
  seguimiento: '#e3eefc',
  cambio_estado: '#e5f6ea',
}

const elk = new ELK()

const ANCHO = 210
const ALTO = 84

async function ubicar(
  nodos: GrafoNodo[],
  aristas: Grafo['aristas'],
): Promise<Map<string, { x: number; y: number }>> {
  const layout = await elk.layout({
    id: 'raiz',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '40',
      'elk.layered.spacing.nodeNodeBetweenLayers': '90',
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
 * Vista de solo lectura del caso (3A.2/3A.3): grafo horizontal con React Flow
 * y layout ELK, más una vista de lista/línea de tiempo.
 */
export function GrafoCaso({ grafo }: { grafo: Grafo }) {
  const [vista, setVista] = useState<'grafo' | 'lista'>('grafo')
  const [posiciones, setPosiciones] = useState<
    Map<string, { x: number; y: number }>
  >(new Map())

  useEffect(() => {
    let vigente = true
    void ubicar(grafo.nodos, grafo.aristas).then((mapa) => {
      if (vigente) setPosiciones(mapa);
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
        data: {
          label: (
            <div className="text-left">
              <p className="font-display text-xs font-semibold text-ink">
                {nodo.etiqueta}
              </p>
              {nodo.detalle && (
                <p className="mt-1 line-clamp-2 text-[10px] text-muted">
                  {nodo.detalle}
                </p>
              )}
              <p className="mt-1 text-[10px] text-muted">
                {nodo.fecha ?? '—'}
                {nodo.responsable ? ` · ${nodo.responsable}` : ''}
              </p>
            </div>
          ),
        },
        style: {
          width: ANCHO,
          minHeight: ALTO,
          background: colores[nodo.tipo],
          border: '1px solid #d8d4cc',
          borderRadius: 12,
          padding: 8,
        },
      })),
    [grafo, posiciones],
  )

  const aristas = useMemo<Edge[]>(
    () =>
      grafo.aristas.map((arista) => {
        const destino = grafo.nodos.find((nodo) => nodo.id === arista.destino)
        const etiqueta = destino
          ? `${destino.fecha ? formatDateTime(destino.fecha) : ''}${
              destino.responsable ? ` · ${destino.responsable}` : ''
            }`
          : ''
        return {
          id: arista.id,
          source: arista.origen,
          target: arista.destino,
          label: etiqueta || undefined,
          labelStyle: { fontSize: 10 },
          labelBgStyle: { fill: '#f7f5f0' },
          style: { stroke: '#c9c2b5', strokeWidth: 1.5 },
        }
      }),
    [grafo],
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setVista('grafo')}
          className={cx(button.secondary, 'px-3 py-1.5 text-sm', vista === 'grafo' && 'bg-panel-strong')}
        >
          Grafo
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
        <div className="h-[430px] overflow-hidden rounded-2xl border border-panel-strong bg-white">
          <ReactFlow nodes={nodos} edges={aristas} fitView nodesDraggable={false}>
            <Background />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {grafo.nodos.map((nodo) => (
            <li key={nodo.id} className="rounded-xl border border-panel-strong bg-white p-3 text-sm">
              <p className="font-display font-semibold">
                {nodo.tipo === 'cambio_estado' ? 'Cambio de estado' : nodo.tipo} · {nodo.etiqueta}
              </p>
              <p className="text-xs text-muted">
                {nodo.fecha ?? '—'} · responsable {nodo.responsable ?? '—'}
              </p>
              {nodo.detalle && <p className="mt-1">{nodo.detalle}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
