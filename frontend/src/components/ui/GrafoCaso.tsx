import { useState } from 'react'
import type { GrafoCaso as Grafo, GrafoNodo } from '../../api/types'
import { button } from '../../styles/ui'
import { cx } from '../../styles/cx'

const nivelDe = (nodo: GrafoNodo): number => {
  if (nodo.tipo === 'interaccion') return 0
  if (nodo.tipo === 'seguimiento') return 1
  return 2
}

const colores: Record<GrafoNodo['tipo'], string> = {
  interaccion: 'border-brick/50 bg-brick/10',
  seguimiento: 'border-lego-blue/40 bg-lego-blue/10',
  cambio_estado: 'border-lego-green/40 bg-lego-green/10',
}

const ANCHO = 190
const ALTO = 72

/**
 * Vista de solo lectura del caso (3A.2/3A.3): grafo horizontal y lista.
 * Sin dependencias externas: posiciones por nivel y líneas SVG.
 */
export function GrafoCaso({ grafo }: { grafo: Grafo }) {
  const [vista, setVista] = useState<'grafo' | 'lista'>('grafo')

  const niveles = new Map<number, GrafoNodo[]>()
  for (const nodo of grafo.nodos) {
    const nivel = nivelDe(nodo)
    niveles.set(nivel, [...(niveles.get(nivel) ?? []), nodo])
  }

  const posiciones = new Map<string, { x: number; y: number }>()
  for (const [nivel, nodos] of niveles) {
    nodos.forEach((nodo, indice) => {
      posiciones.set(nodo.id, { x: nivel * 230 + 12, y: indice * 100 + 12 })
    })
  }

  const filas = Math.max(...[...niveles.values()].map((nodos) => nodos.length), 1)
  const columnas = Math.max(...niveles.keys(), 0) + 1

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
        <div
          className="relative overflow-auto rounded-2xl bg-panel/60 p-2"
          style={{ width: '100%', minHeight: filas * 100 + 24 }}
        >
          <div
            className="relative"
            style={{ width: columnas * 230 + 12, height: filas * 100 + 12 }}
          >
            <svg
              className="absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {grafo.aristas.map((arista) => {
                const origen = posiciones.get(arista.origen)
                const destino = posiciones.get(arista.destino)
                if (!origen || !destino) return null
                const x1 = origen.x + ANCHO
                const y1 = origen.y + ALTO / 2
                const x2 = destino.x
                const y2 = destino.y + ALTO / 2
                return (
                  <line
                    key={arista.id}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="currentColor"
                    className="text-panel-strong"
                    strokeWidth={2}
                  />
                )
              })}
            </svg>
            {grafo.nodos.map((nodo) => {
              const posicion = posiciones.get(nodo.id)
              if (!posicion) return null
              return (
                <article
                  key={nodo.id}
                  title={`${nodo.etiqueta}${nodo.fecha ? ` · ${nodo.fecha}` : ''}${
                    nodo.responsable ? ` · responsable ${nodo.responsable}` : ''
                  }`}
                  className={cx(
                    'absolute rounded-xl border p-2 text-xs shadow-sm',
                    colores[nodo.tipo],
                  )}
                  style={{ left: posicion.x, top: posicion.y, width: ANCHO, minHeight: ALTO }}
                >
                  <p className="font-display font-semibold text-ink">{nodo.etiqueta}</p>
                  {nodo.detalle && <p className="mt-1 line-clamp-2 text-muted">{nodo.detalle}</p>}
                  <p className="mt-1 text-[10px] text-muted">
                    {nodo.fecha ?? '—'}
                    {nodo.responsable ? ` · ${nodo.responsable}` : ''}
                  </p>
                </article>
              )
            })}
          </div>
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
