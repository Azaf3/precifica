import { describe, expect, it } from 'vitest'
import { EntradaInvalida } from './calculo'
import { compararSimples, margemSimplesHoje } from './simples'
import type { CenarioSimples } from './tipos'

const base: CenarioSimples = {
  precoVenda: 100,
  custoCompra: 50,
  aliquotaDas: 0.06,
  parcelaPisCofinsNoDas: 0.155,
  pisCofinsFornecedor: 0.0925,
  fornecedorRegular: true,
  vendasParaEmpresas: 1,
  tratamentoVenda: 'padrao',
  tratamentoCompra: 'padrao',
}

describe('Simples: puro x híbrido', () => {
  it('margem de hoje = preço - DAS - custo', () => {
    expect(margemSimplesHoje(base)).toBeCloseTo(44, 10)
  })

  it('calcula o puro mantendo a margem', () => {
    const { puro } = compararSimples(base)
    // compra: 50 x 0,9075 = 45,375 + 10,5% = 50,139375 (sem crédito no puro)
    expect(puro.precoBase).toBeCloseTo((44 + 50.139375) / 0.94, 6)
    expect(puro.creditoTransferido).toBeCloseTo(puro.precoBase * 0.06 * 0.155, 6)
    expect(puro.margem).toBeCloseTo(44, 10)
  })

  it('calcula o híbrido com crédito nas compras e tributo por fora', () => {
    const { hibrido } = compararSimples(base)
    const precoBase = (44 + 45.375) / (1 - 0.06 * 0.845)
    expect(hibrido.precoBase).toBeCloseTo(precoBase, 6)
    expect(hibrido.custoParaConsumidor).toBeCloseTo(precoBase * 1.105, 6)
    expect(hibrido.custoParaEmpresa).toBeCloseTo(precoBase, 6)
  })

  it('quem vende só para empresas deve ir de híbrido', () => {
    expect(compararSimples(base).recomendado).toBe('hibrido')
  })

  it('quem vende só para consumidor final deve ficar no puro', () => {
    expect(compararSimples({ ...base, vendasParaEmpresas: 0 }).recomendado).toBe('puro')
  })

  it('explica a recomendação em português simples', () => {
    expect(compararSimples(base).motivo).toMatch(/híbrido/)
  })

  it('não compara em 2026', () => {
    expect(() => compararSimples(base, 2026)).toThrow(EntradaInvalida)
  })

  it('recusa mix fora de 0 a 100%', () => {
    expect(() => compararSimples({ ...base, vendasParaEmpresas: 1.5 })).toThrow(EntradaInvalida)
  })
})
