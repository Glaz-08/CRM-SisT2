/** Deja el RUT como 12345678-5: sin puntos ni espacios, K mayúscula. */
export function normalizarRut(valor: string): string {
  return valor.replace(/\./g, '').replace(/\s/g, '').toUpperCase()
}

/** Valida formato y dígito verificador del RUT chileno. */
export function rutValido(valor: string): boolean {
  const rut = normalizarRut(valor)
  if (!/^\d{7,8}-[0-9K]$/.test(rut)) return false

  const [cuerpo, verificador] = rut.split('-')
  let suma = 0
  Array.from(cuerpo)
    .reverse()
    .forEach((digito, indice) => {
      suma += Number(digito) * (2 + (indice % 6))
    })

  const resto = 11 - (suma % 11)
  const esperado =
    resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)

  return verificador === esperado
}
