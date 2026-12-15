import { describe, expect, it } from 'vitest'
import { sugerirPorNcm } from './regrasNcm'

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
