import { NavLink } from 'react-router-dom'
import type { Counts } from '../hooks/useCrmApi'
import { mainModules, toolModules, type CrmModule } from '../data/modules'
import { dotColor, panel, sidebar } from '../styles/ui'
import { cx } from '../styles/cx'

function SidebarGroup({ title, modules, counts }: { title: string; modules: CrmModule[]; counts: Counts }) {
  return (
    <div className="flex flex-col gap-2">
      <p className={sidebar.heading}>{title}</p>
      <ul className={sidebar.list}>
        {modules.map((module) => {
          const count = counts[module.id]
          return (
            <li key={module.id}>
              <NavLink
                to={module.path}
                className={({ isActive }) => cx(sidebar.item, isActive && sidebar.itemActive)}
              >
                <span aria-hidden="true" className={cx(sidebar.dot, dotColor[module.color])} />
                <span className={sidebar.label}>{module.name}</span>
                {typeof count === 'number' && <span className={sidebar.count}>{count}</span>}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Navegación principal con el conteo de registros calculado por `useCrmApi`. */
export function Sidebar({ counts }: { counts: Counts }) {
  return (
    <aside className={cx(panel.base, sidebar.root)}>
      <nav aria-label="Navegación principal" className="flex flex-col gap-6">
        <SidebarGroup title="Gestión" modules={mainModules} counts={counts} />
        <SidebarGroup title="Herramientas" modules={toolModules} counts={counts} />
      </nav>
    </aside>
  )
}
