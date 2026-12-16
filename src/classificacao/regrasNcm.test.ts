import { describe, expect, it } from 'vitest'
import { precisaRevisar, sugerirPorNcm } from './regrasNcm'

describe('sugerirPorNcm', () => {
  it('arroz e feijão vão para alíquota zero', () => {
    expect(sugerirPorNcm('10063021')?.tratamento).toBe('zero')
    expect(sugerirPorNcm('0713.33.19')?.tratamento).toBe('zero')
  })

  it('refrigerante fica na alíquota padrão', () => {
    expect(sugerirPorNcm('22021000')?.tratamento).toBe('padrao')
  })

  it('o que não tem regra volta null (vai para a IA)', () => {
    expect(sugerirPorNcm('19053100')).toBeNull()
  })

  it('regra nunca chega a confiança total', () => {
    expect(sugerirPorNcm('10063021')!.confianca).toBeLessThan(1)
  })
})

describe('precisaRevisar', () => {
  const base = { revisado: false, origem: 'regra' as const, confianca: 0.85, custoCompra: 10 }
  it('sugestão da IA sempre vai para revisão, mesmo com confiança alta', () => {
    expect(precisaRevisar({ ...base, origem: 'ia', confianca: 0.95 })).toBe(true)
  })
  it('regra confiável com custo não precisa', () => {
    expect(precisaRevisar(base)).toBe(false)
  })
  it('custo em branco precisa', () => {
    expect(precisaRevisar({ ...base, custoCompra: null })).toBe(true)
  })
  it('marcado como revisado sai da fila', () => {
    expect(precisaRevisar({ ...base, origem: 'ia', revisado: true })).toBe(false)
  })

  it('iogurte tem redução de 60% e refrigerante continua na padrão', () => {
    expect(sugerirPorNcm('04039000')?.tratamento).toBe('reducao60')
    expect(sugerirPorNcm('04032000')?.tratamento).toBe('reducao60')
    expect(sugerirPorNcm('22021000')?.tratamento).toBe('padrao')
    expect(sugerirPorNcm('22029900')?.tratamento).toBe('reducao60')
    expect(sugerirPorNcm('19053100')?.tratamento).toBe('padrao')
  })
})
