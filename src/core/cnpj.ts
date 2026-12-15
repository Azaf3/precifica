/** Validação e máscara de CNPJ (só numérico, o formato atual). */

export function limparCnpj(v: string): string {
  return v.replace(/\D/g, '').slice(0, 14)
}

export function mascararCnpj(v: string): string {
  const d = limparCnpj(v)
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

/** Confere os dois dígitos verificadores. */
export function cnpjValido(v: string): boolean {
  const d = limparCnpj(v)
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false
  const digito = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    const soma = [...base].reduce((s, c, i) => s + Number(c) * pesos[i], 0)
    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }
  const d1 = digito(d.slice(0, 12))
  const d2 = digito(d.slice(0, 12) + d1)
  return d.endsWith(`${d1}${d2}`)
}
