import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ApiError } from '../api/client'
import { endpoints } from '../api/endpoints'
import { ModuleCard } from '../components/ModuleCard'
import { SearchBar } from '../components/SearchBar'
import { PageHeader } from '../components/ui/PageHeader'
import { mainModules, toolModules } from '../data/modules'
import { useApiResource } from '../hooks/useApiResource'
import type { Counts } from '../hooks/useCrmApi'
import { button, card, text } from '../styles/ui'
import { cx } from '../styles/cx'

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

type StatusItemProps = {
  label: string
  okLabel: string
  loading: boolean
  error: ApiError | null
  ok: boolean
  onRetry: () => void
}

/** Fila compacta de estado: muestra si el servicio responde, sin detalles técnicos. */
function StatusItem({ label, okLabel, loading, error, ok, onRetry }: StatusItemProps) {
  const healthy = !loading && !error && ok
  const tone = loading ? 'bg-panel-strong animate-pulse' : healthy ? 'bg-lego-green' : 'bg-brick'
  const status = loading ? 'Verificando…' : healthy ? okLabel : 'No disponible'

  return (
    <div className="flex flex-1 items-center gap-3 rounded-2xl bg-panel px-4 py-3">
      <span aria-hidden="true" className={cx('size-2.5 shrink-0 rounded-full', tone)} />
      <div className="flex flex-1 flex-col leading-tight">
        <span className="font-display text-xs uppercase tracking-wide text-muted">{label}</span>
        <span className="font-display font-semibold text-ink">{status}</span>
      </div>
      {!loading && !healthy && (
        <button type="button" onClick={onRetry} className={cx(button.secondary, 'flex-none px-3 py-1.5 text-sm')}>
          Reintentar
        </button>
      )}
    </div>
  )
}

/** Panel inicial: salud de la API, base de datos y acceso a cada módulo. */
export function DashboardPage() {
  const { counts } = useOutletContext<{ counts: Counts }>()
  const [query, setQuery] = useState('')
  const health = useApiResource(() => endpoints.health.check(), [])
  const database = useApiResource(() => endpoints.health.db(), [])

  const visibleModules = useMemo(() => {
    const search = normalize(query)
    if (!search) return mainModules
    return mainModules.filter((module) =>
      normalize(`${module.name} ${module.description}`).includes(search),
    )
  }, [query])

  return (
    <>
      <PageHeader
        title="Panel principal"
        description="Gestiona la relación con los clientes de LesGo: registra contactos, programa seguimientos y revisa las métricas del equipo."
      />

      <div className="flex flex-col gap-3 sm:flex-row" aria-live="polite">
        <StatusItem
          label="Servicio CRM"
          okLabel="Operativo"
          loading={health.loading}
          error={health.error}
          ok={health.data?.status === 'ok'}
          onRetry={health.reload}
        />
        <StatusItem
          label="Base de datos"
          okLabel="Conectada"
          loading={database.loading}
          error={database.error}
          ok={database.data?.status === 'ok'}
          onRetry={database.reload}
        />
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl font-semibold text-ink">Módulos</h2>
          <p className={text.lead}>Accede a cada área de trabajo del CRM.</p>
        </div>

        <SearchBar
          value={query}
          onChange={setQuery}
          label="Buscar módulo"
          placeholder="Buscar módulo, p. ej. seguimientos"
        />

        {visibleModules.length > 0 ? (
          <div className={card.grid}>
            {visibleModules.map((module) => (
              <ModuleCard key={module.id} module={module} count={counts[module.id]} />
            ))}
          </div>
        ) : (
          <p className={text.empty}>Ningún módulo coincide con “{query}”. Prueba con clientes, seguimientos o historial.</p>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-panel-strong pt-6">
        <h2 className="font-display text-lg font-semibold text-ink">Herramientas</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {toolModules.map((module) => (
            <li key={module.id}>
              <Link
                to={module.path}
                className="flex h-full flex-col gap-1 rounded-2xl border border-panel-strong bg-white px-4 py-3 outline-none transition-colors hover:border-brick/40 hover:bg-panel/50 focus-visible:ring-2 focus-visible:ring-brick"
              >
                <span className="font-display font-semibold text-ink">{module.name}</span>
                <span className="text-sm text-muted">{module.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
