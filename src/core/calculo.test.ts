import { describe, expect, it } from 'vitest'
import { EntradaInvalida, margemHoje, projetar, simularPorAno } from './calculo'
import { comAjustes, parametrosDoAno } from './parametros'
import type { ProdutoRegular } from './tipos'

/** Revenda no Lucro Real: ICMS 18%, PIS 1,65% e Cofins 7,6% na compra e na venda. */
const revendaReal: ProdutoRegular = {
  precoVenda: 100,
  custoCompra: 60,
  venda: { icms: 0.18, pis: 0.0165, cofins: 0.076 },
  compra: { icms: 0.18, pis: 0.0165, cofins: 0.076 },
  creditaPisCofinsHoje: true,
  creditaIcms: true,
  tratamentoVenda: 'padrao',
  tratamentoCompra: 'padrao',
}

/** Serviço no Lucro Presumido: ISS 5% (no campo icms), PIS 0,65% e Cofins 3% cumulativos. */
const servicoPresumido: ProdutoRegular = {
  precoVenda: 100,
  custoCompra: 50,
  venda: { icms: 0.05, pis: 0.0065, cofins: 0.03 },
  compra: { icms: 0, pis: 0, cofins: 0 },
  creditaPisCofinsHoje: false,
  creditaIcms: false,
  tratamentoVenda: 'padrao',
  tratamentoCompra: 'padrao',
}

describe('parâmetros', () => {
  it('2027 usa a referência de 10,5% menos 0,1 ponto e IBS de 0,1%', () => {
    const p = parametrosDoAno(2027)
    expect(p.cbs).toBeCloseTo(0.104, 10)
    expect(p.ibs).toBeCloseTo(0.001, 10)
    expect(p.estimado).toBe(false)
  })

  it('ICMS/ISS caem 10% ao ano de 2029 a 2032 e somem em 2033', () => {
    expect([2029, 2030, 2031, 2032, 2033].map((a) => parametrosDoAno(a).fatorLegado))
      .toEqual([0.9, 0.8, 0.7, 0.6, 0])
  })

  it('recusa ano fora da transição', () => {
    expect(() => parametrosDoAno(2040)).toThrow()
  })

  it('ajuste do usuário vira estimado', () => {
    const t = comAjustes({ 2027: { cbs: 0.11 } })
    expect(parametrosDoAno(2027, t).cbs).toBe(0.11)
    expect(parametrosDoAno(2027, t).estimado).toBe(true)
  })
})

describe('regime regular', () => {
  it('margem de hoje desconta tributos e créditos', () => {
    // 100 x (1 - 27,25%) - 60 x (1 - 27,25%) = 72,75 - 43,65
    expect(margemHoje(revendaReal)).toBeCloseTo(29.1, 6)
  })

  it('2026 não mexe no preço (teste compensado)', () => {
    const r = simularPorAno(revendaReal, 2026)
    expect(r.precoFinal).toBe(100)
    expect(r.variacao).toBe(0)
  })

  it('revenda no Real em 2027: mantém a margem e o total cai um pouco', () => {
    const r = simularPorAno(revendaReal, 2027)
    expect(r.custoLiquido).toBeCloseTo(43.65, 6)
    expect(r.precoBase).toBeCloseTo(72.75 / 0.82, 6)
    expect(r.tributoNovo).toBeCloseTo(72.75 * 0.105, 6)
    expect(r.precoFinal).toBeCloseTo(72.75 / 0.82 + 72.75 * 0.105, 6) // ≈ 96,36
    expect(r.margem).toBeCloseTo(29.1, 6)
  })

  it('serviço no Presumido em 2027 sobe cerca de 5,7%', () => {
    const r = simularPorAno(servicoPresumido, 2027)
    expect(r.precoBase).toBeCloseTo(91.35 / 0.95, 6)
    expect(r.tributoNovo).toBeCloseTo(91.35 * 0.105, 6)
    expect(r.variacao).toBeCloseTo(0.057496, 5)
  })

  it('redução de 30% paga 70% da alíquota', () => {
    const r = simularPorAno({ ...servicoPresumido, tratamentoVenda: 'reducao30' }, 2027)
    expect(r.tributoNovo).toBeCloseTo(91.35 * 0.105 * 0.7, 6)
  })

  it('alíquota zero não soma tributo novo', () => {
    const r = simularPorAno({ ...revendaReal, tratamentoVenda: 'zero' }, 2027)
    expect(r.tributoNovo).toBe(0)
    expect(r.precoFinal).toBe(r.precoBase)
  })

  it('a margem fica igual em todos os anos', () => {
    for (const r of projetar(revendaReal)) expect(r.margem).toBeCloseTo(29.1, 6)
  })

  it('em 2033 não sobra ICMS: preço base = margem + custo', () => {
    const r = simularPorAno(revendaReal, 2033)
    expect(r.precoBase).toBeCloseTo(r.margem + r.custoLiquido, 6)
  })

  it('recusa dados inválidos com mensagem clara', () => {
    expect(() => simularPorAno({ ...revendaReal, precoVenda: 0 }, 2027)).toThrow(EntradaInvalida)
    expect(() =>
      simularPorAno({ ...revendaReal, venda: { icms: 0.6, pis: 0.3, cofins: 0.2 } }, 2027),
    ).toThrow(/Soma dos tributos/)
  })
})
