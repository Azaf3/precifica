/** Formatação para exibir números no padrão brasileiro. Nunca usar nos cálculos. */

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 1234.5 → "R$ 1.234,50" */
export function reais(v: number): string {
  return moeda.format(v)
}

/** 0.104 → "10,4%"; com sinal: 0.05 → "+5,0%" */
export function pct(v: number, casas = 1, sinal = false): string {
  const txt = (v * 100).toFixed(casas).replace('.', ',')
  return sinal && v > 0 ? `+${txt}%` : `${txt}%`
}

/** "10,4" ou "10.4" → 0.104. Devolve NaN se não for número. */
export function lerPct(txt: string): number {
  const n = Number(txt.replace('%', '').replace(/\./g, '').replace(',', '.').trim())
  return n / 100
}

/** "1.234,56" ou "1234.56" → 1234.56. Devolve NaN se não for número. */
export function lerReais(txt: string): number {
  const limpo = txt.replace(/[R$\s]/g, '')
  if (limpo.includes(',')) return Number(limpo.replace(/\./g, '').replace(',', '.'))
  return Number(limpo)
}
