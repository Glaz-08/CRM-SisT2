import { useMemo, useState, type ReactNode } from 'react'
import type { ApiError } from '../../api/client'
import { button, form, table } from '../../styles/ui'
import { cx } from '../../styles/cx'
import { EmptyState, ErrorState, LoadingState } from './AsyncState'

/** Columna declarativa: `render` define el contenido y `className` ajusta ancho/estilo. */
export type Column<T> = {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  className?: string
}

type DataTableProps<T> = {
  columns: Column<T>[]
  rows: T[]
  getRowKey: (row: T) => string | number
  loading?: boolean
  error?: ApiError | null
  onRetry?: () => void
  emptyMessage?: string
  caption?: string
  /** Barra de búsqueda y paginación local. */
  searchable?: boolean
  pageSize?: number
  searchPlaceholder?: string
}

/**
 * Tabla compacta con búsqueda y paginación local, además de los estados de
 * carga, error y vacío.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  loading = false,
  error = null,
  onRetry,
  emptyMessage = 'No hay registros para mostrar.',
  caption,
  searchable = true,
  pageSize = 8,
  searchPlaceholder = 'Buscar…',
}: DataTableProps<T>) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [porPagina, setPorPagina] = useState(pageSize)

  const filtradas = useMemo(() => {
    const texto = query.trim().toLowerCase()
    if (!searchable || !texto) return rows
    return rows.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(texto),
    )
  }, [rows, query, searchable])

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina))
  const pagina = Math.min(page, totalPaginas - 1)
  const visibles = filtradas.slice(
    pagina * porPagina,
    (pagina + 1) * porPagina,
  )

  if (loading) return <LoadingState />
  if (error) return <ErrorState error={error} onRetry={onRetry} />

  return (
    <div className="flex flex-col gap-2">
      {searchable && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(0)
            }}
            placeholder={searchPlaceholder}
            aria-label="Buscar en la tabla"
            className={cx(form.input, 'max-w-xs py-1.5 text-sm')}
          />
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-xs text-muted">
              Filas
              <select
                value={porPagina}
                onChange={(event) => {
                  setPorPagina(Number(event.target.value))
                  setPage(0)
                }}
                className={cx(form.input, 'w-auto px-2 py-1 text-xs')}
                aria-label="Filas por página"
              >
                {[...new Set([pageSize, 8, 25, 50])]
                  .sort((a, b) => a - b)
                  .map((cantidad) => (
                    <option key={cantidad} value={cantidad}>
                      {cantidad}
                    </option>
                  ))}
              </select>
            </label>
            <span className="text-xs text-muted">
              {filtradas.length} registro(s)
            </span>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState message={emptyMessage} />
      ) : filtradas.length === 0 ? (
        <EmptyState message="Sin coincidencias para esa búsqueda." />
      ) : (
        <div className={table.wrapper}>
          <table className={table.root}>
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead className={table.head}>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cx(table.th, column.className)}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={table.body}>
              {visibles.map((row) => (
                <tr key={getRowKey(row)} className={table.tr}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cx(table.td, column.className)}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPaginas > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <button
            type="button"
            disabled={pagina === 0}
            onClick={() => setPage((actual) => Math.max(0, actual - 1))}
            className={button.small}
          >
            Anterior
          </button>
          <span>
            Página {pagina + 1} de {totalPaginas}
          </span>
          <button
            type="button"
            disabled={pagina >= totalPaginas - 1}
            onClick={() =>
              setPage((actual) => Math.min(totalPaginas - 1, actual + 1))
            }
            className={button.small}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  )
}
