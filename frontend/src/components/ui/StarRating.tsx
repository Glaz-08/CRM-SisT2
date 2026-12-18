import type { KeyboardEvent, MouseEvent } from 'react'

type StarRatingProps = {
  value: number
  onChange: (value: number) => void
  label?: string
}

/** Media estrella por posición: la mitad izquierda de la estrella N vale N-0,5. */
function notaPorPosicion(clientX: number, ancho: number, izquierda: number): number {
  const posicion = ((clientX - izquierda) / ancho) * 5
  return Math.min(5, Math.max(0.5, Math.ceil(posicion * 2) / 2))
}

/** Calificación con estrellas y media estrella; el clic usa la posición real. */
export function StarRating({ value, onChange, label = 'Calificación' }: StarRatingProps) {
  const alHacerClick = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    onChange(notaPorPosicion(event.clientX, rect.width, rect.left))
  }

  const alPresionarTecla = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      onChange(Math.min(5, value + 0.5))
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      onChange(Math.max(0.5, value - 0.5))
    }
  }

  return (
    <div
      role="slider"
      aria-label={label}
      aria-valuemin={0.5}
      aria-valuemax={5}
      aria-valuenow={value}
      aria-valuetext={`${value} de 5 estrellas`}
      tabIndex={0}
      onClick={alHacerClick}
      onKeyDown={alPresionarTecla}
      className="relative inline-flex h-8 cursor-pointer select-none items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-brick"
    >
      <span aria-hidden="true" className="text-[30px] leading-none text-panel-strong">★★★★★</span>
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 overflow-hidden whitespace-nowrap text-[30px] leading-none text-lego-yellow"
        style={{ width: `${(value / 5) * 100}%` }}
      >
        ★★★★★
      </span>
    </div>
  )
}
