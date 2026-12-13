import { Link } from 'react-router-dom'
import { crmId, type CrmModule } from '../data/modules'
import { card } from '../styles/ui'
import { Brick } from './Brick'

type ModuleCardProps = {
  module: CrmModule
  count: number | null | 'error' | undefined
}

function countLabel(module: CrmModule, count: ModuleCardProps['count']): string {
  if (!module.countable) return ''
  if (count === null || count === undefined) return 'Contando…'
  if (count === 'error') return 'Sin datos'
  return count === 1 ? '1 registro' : `${count} registros`
}

/** Tarjeta del dashboard; todo el bloque es un `Link` para navegar con teclado o clic. */
export function ModuleCard({ module, count }: ModuleCardProps) {
  return (
    <Link
      to={module.path}
      className="group block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-brick focus-visible:ring-offset-2"
    >
      <article id={crmId(module.id)} className={card.base}>
        <div className={card.head}>
          <div className={card.media}>
            <Brick color={module.color} />
          </div>
          <h2 className={card.title}>{module.name}</h2>
        </div>
        <p className={card.text}>{module.description}</p>
        <div className={card.footer}>
          <span className={card.count}>{countLabel(module, count)}</span>
          <span aria-hidden="true" className={card.cta}>
            Abrir
          </span>
        </div>
      </article>
    </Link>
  )
}
