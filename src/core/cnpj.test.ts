import { describe, expect, it } from 'vitest'
import { cnpjValido, mascararCnpj } from './cnpj'
import { lerPct, lerReais, pct, reais } from './formatar'

describe('cnpj', () => {
  it('aceita CNPJ com dígitos certos, com ou sem máscara', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true)
    expect(cnpjValido('11222333000181')).toBe(true)
  })
  it('recusa dígito errado e sequência repetida', () => {
    expect(cnpjValido('11222333000182')).toBe(false)
    expect(cnpjValido('11111111111111')).toBe(false)
  })
  it('aplica a máscara enquanto digita', () => {
    expect(mascararCnpj('11222333000181')).toBe('11.222.333/0001-81')
    expect(mascararCnpj('11222')).toBe('11.222')
  })
})

describe('formatar', () => {
  it('mostra moeda e percentual no padrão brasileiro', () => {
    expect(reais(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50')
    expect(pct(0.104)).toBe('10,4%')
    expect(pct(0.05, 1, true)).toBe('+5,0%')
  })
  it('lê o que o usuário digita', () => {
    expect(lerPct('10,4')).toBeCloseTo(0.104, 10)
    expect(lerReais('1.234,56')).toBe(1234.56)
    expect(lerReais('12.5')).toBe(12.5)
  })
})
