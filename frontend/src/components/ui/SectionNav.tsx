import { button } from '../../styles/ui'
import { cx } from '../../styles/cx'

export type SectionNavItem = {
  id: string
  label: string
}

/**
 * Accesos directos a los paneles de la página. Evita bajar hasta el final para
 * encontrar el formulario o la tabla que se necesita.
 */
export function SectionNav({
  items,
  label = 'En esta página',
}: {
  items: SectionNavItem[]
  label?: string
}) {
  return (
    <nav
      aria-label="Secciones de la página"
      className="z-30 flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white/95 px-2.5 py-2 shadow-sm backdrop-blur lg:sticky lg:top-20"
    >
      <span className="px-1 font-display text-xs font-semibold text-muted">{label}</span>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() =>
            document
              .getElementById(item.id)
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
          className={cx(button.small, 'flex-none')}
        >
          {item.label}
        </button>
      ))}
    </nav>
  )
}
