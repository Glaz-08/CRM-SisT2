import { useEffect, useMemo, useState } from 'react'
import type { ApiError } from '../../api/client'
import { button, form } from '../../styles/ui'
import { cx } from '../../styles/cx'
import { ApiErrorMessage, LoadingState } from './AsyncState'
import { DetailModal } from './DetailModal'
import { Field } from './Field'

export type PickerOpcion = {
  id: number
  label: string
  detail?: string
}

type EntityPickerProps = {
  id: string
  label: string
  value: number | null
  onChange: (value: number | null, opcion?: PickerOpcion) => void
  fetchOptions: () => Promise<PickerOpcion[]>
  placeholder?: string
  hint?: string
  searchPlaceholder?: string
  allowClear?: boolean
  fieldError?: string
}

/**
 * Selector de IDs con búsqueda y lista paginada en un modal.
 * Evita tener que memorizar IDs de clientes, interacciones o empleados.
 */
export function EntityPicker({
  id,
  label,
  value,
  onChange,
  fetchOptions,
  placeholder = 'Selecciona un registro',
  hint,
  searchPlaceholder = 'Buscar por nombre, RUT o ID…',
  allowClear = true,
  fieldError,
}: EntityPickerProps) {
  const [abierto, setAbierto] = useState(false)
  const [opciones, setOpciones] = useState<PickerOpcion[]>([])
  const [seleccion, setSeleccion] = useState<PickerOpcion | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [query, setQuery] = useState('')
  const [pagina, setPagina] = useState(0)
  const porPagina = 8

  useEffect(() => {
    if (value == null) setSeleccion(null)
  }, [value])

  const abrir = async () => {
    setAbierto(true)
    setQuery('')
    setPagina(0)
    setCargando(true)
    setError(null)
    try {
      setOpciones(await fetchOptions())
    } catch (fallo) {
      setError(fallo as ApiError)
    } finally {
      setCargando(false)
    }
  }

  const filtradas = useMemo(() => {
    const texto = query.trim().toLowerCase()
    if (!texto) return opciones
    return opciones.filter((opcion) =>
      `${opcion.id} ${opcion.label} ${opcion.detail ?? ''}`
        .toLowerCase()
        .includes(texto),
    )
  }, [opciones, query])

  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina))
  const actual = Math.min(pagina, paginas - 1)
  const visibles = filtradas.slice(
    actual * porPagina,
    (actual + 1) * porPagina,
  )

  const textoValor =
    seleccion?.label ??
    (value != null ? `#${value}` : '')

  const elegir = (opcion: PickerOpcion) => {
    setSeleccion(opcion)
    onChange(opcion.id, opcion)
    setAbierto(false)
  }

  return (
    <>
      <Field label={label} htmlFor={id} hint={hint} error={fieldError}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              id={id}
              readOnly
              value={textoValor}
              placeholder={placeholder}
              className={cx(form.input, 'pr-9')}
              onClick={() => void abrir()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void abrir()
                }
              }}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </div>
          {/* <button
            type="button"
            onClick={() => void abrir()}
            className={cx(button.secondary, 'flex-none px-3')}
          >
            Buscar
          </button> */}
          {allowClear && value != null && (
            <button
              type="button"
              onClick={() => {
                setSeleccion(null)
                onChange(null)
              }}
              aria-label={`Limpiar ${label}`}
              className={cx(button.secondary, 'flex-none px-3')}
            >
              ×
            </button>
          )}
        </div>
      </Field>

      <DetailModal open={abierto} title={label} onClose={() => setAbierto(false)}>
        <div className="flex flex-col gap-3">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPagina(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault()
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className={form.input}
          />

          {cargando ? (
            <LoadingState label="Cargando opciones…" />
          ) : error ? (
            <ApiErrorMessage error={error} />
          ) : visibles.length === 0 ? (
            <p className="text-sm text-muted">Sin coincidencias.</p>
          ) : (
            <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
              {visibles.map((opcion) => (
                <li key={opcion.id}>
                  <button
                    type="button"
                    onClick={() => elegir(opcion)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-panel"
                  >
                    <span className="font-medium">{opcion.label}</span>
                    <span className="text-xs text-muted">
                      {opcion.detail ?? `#${opcion.id}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {paginas > 1 && (
            <div className="flex items-center justify-between text-xs text-muted">
              <button
                type="button"
                disabled={actual === 0}
                onClick={() => setPagina((p) => Math.max(0, p - 1))}
                className={button.small}
              >
                Anterior
              </button>
              <span>
                Página {actual + 1} de {paginas}
              </span>
              <button
                type="button"
                disabled={actual >= paginas - 1}
                onClick={() => setPagina((p) => Math.min(paginas - 1, p + 1))}
                className={button.small}
              >
                Siguiente
              </button>
            </div>
          )}
        </div>
      </DetailModal>
    </>
  )
}
