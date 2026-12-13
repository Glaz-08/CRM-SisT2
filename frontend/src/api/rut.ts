/** Deja el RUT como 12345678-5: sin puntos ni espacios, K mayúscula. */
export function normalizarRut(valor: string): string {
  return valor.replace(/\./g, '').replace(/\s/g, '').toUpperCase()
}

/** Dígito verificador (0-9 o K) para el cuerpo de un RUT. */
export function digitoVerificador(cuerpo: string): string {
  let suma = 0
  Array.from(cuerpo)
    .reverse()
    .forEach((digito, indice) => {
      suma += Number(digito) * (2 + (indice % 6))
    })
  const resto = 11 - (suma % 11)
  return resto === 11 ? '0' : resto === 10 ? 'K' : String(resto)
}

/** Valida formato y dígito verificador del RUT chileno. */
export function rutValido(valor: string): boolean {
  const rut = normalizarRut(valor)
  if (!/^\d{7,8}-[0-9K]$/.test(rut)) return false
  const [cuerpo, verificador] = rut.split('-')
  return verificador === digitoVerificador(cuerpo)
}

/** Mensaje que sugiere el RUT corregido cuando el cuerpo es reconocible. */
export function mensajeRutInvalido(valor: string): string {
  const rut = normalizarRut(valor)
  const partes = /^(\d{7,8})-([0-9K])$/.exec(rut)
  if (partes) {
    const correcto = `${partes[1]}-${digitoVerificador(partes[1])}`
    return `RUT inválido: para ${partes[1]} el dígito verificador es ${digitoVerificador(partes[1])}. Prueba ${correcto}.`
  }
  return 'RUT inválido: usa el formato 12345678-5 (sin puntos, con guión y dígito verificador correcto).'
}
