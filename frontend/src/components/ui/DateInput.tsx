import type { InputHTMLAttributes } from 'react'
import { formatDate } from '../../api/date'
import { form } from '../../styles/ui'
import { cx } from '../../styles/cx'

type DateInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange'
> & {
  value: string
  onChange: (value: string) => void
}

/**
 * Fecha con el formato visible chileno (dd-mm-aaaa). El control nativo conserva
 * el calendario y el valor ISO; el texto nativo se oculta bajo la etiqueta.
 */
export function DateInput({ value, onChange, className, ...props }: DateInputProps) {
  return (
    <div className="relative">
      <input
        {...props}
        type="date"
        lang="es-CL"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cx(form.input, 'date-input', className)}
      />
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink">
        {value ? formatDate(value) : 'dd-mm-aaaa'}
      </span>
    </div>
  )
}
