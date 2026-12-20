import katex from 'katex'
import 'katex/dist/katex.min.css'
import { useMemo } from 'react'
import type { ParametrosPotencial } from '../../api/types'

const fmt = (valor: number): string =>
  Number.isFinite(valor) ? valor.toFixed(2) : '—'

/**
 * Fórmula del índice con los pesos vigentes del formulario.
 * KaTeX se renderiza desde una cadena construida solo con números del estado.
 */
export function FormulaPotencial({
  parametros,
}: {
  parametros: Pick<
    ParametrosPotencial,
    | 'pesoPoderAdquisitivo'
    | 'pesoSatisfaccion'
    | 'pesoFrecuencia'
    | 'pesoVolumen'
    | 'pesoCalificacionSatisfaccion'
    | 'vigenciaActivo'
    | 'vigenciaNuevo'
    | 'vigenciaInactivo'
    | 'vigenciaSinCompras'
  >
}) {
  const html = useMemo(() => {
    const formula = [
      '\\text{Score} = W_{\\text{vig}} \\times \\big(',
      `\\textcolor{#a63a31}{${fmt(parametros.pesoPoderAdquisitivo)}} \\cdot P + `,
      `\\textcolor{#3f7f5f}{${fmt(parametros.pesoSatisfaccion)}} \\cdot S + `,
      `\\textcolor{#345b8c}{${fmt(parametros.pesoFrecuencia)}} \\cdot F + `,
      `\\textcolor{#7a4b8f}{${fmt(parametros.pesoVolumen)}} \\cdot V`,
      '\\big)',
    ].join('')
    return katex.renderToString(formula, {
      throwOnError: false,
      displayMode: true,
    })
  }, [parametros])

  return (
    <div className="rounded-xl border border-line bg-panel/60 px-4 py-3">
      <div
        className="overflow-x-auto text-center text-ink"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-[11px] text-muted">
        <span className="rounded bg-[#a63a31]/10 px-2 py-0.5 font-semibold text-[#a63a31]">
          P · Poder adquisitivo
        </span>
        <span className="rounded bg-[#3f7f5f]/10 px-2 py-0.5 font-semibold text-[#3f7f5f]">
          S · Satisfacción (mezcla métricas operativas y reseñas con w_R ={' '}
          {fmt(parametros.pesoCalificacionSatisfaccion)})
        </span>
        <span className="rounded bg-[#345b8c]/10 px-2 py-0.5 font-semibold text-[#345b8c]">
          F · Frecuencia
        </span>
        <span className="rounded bg-[#7a4b8f]/10 px-2 py-0.5 font-semibold text-[#7a4b8f]">
          V · Volumen
        </span>
        <span className="rounded bg-white px-2 py-0.5 font-semibold text-ink">
          W_vig: {fmt(parametros.vigenciaActivo)} · {fmt(parametros.vigenciaNuevo)} ·{' '}
          {fmt(parametros.vigenciaInactivo)} · {fmt(parametros.vigenciaSinCompras)}
        </span>
      </div>
    </div>
  )
}
