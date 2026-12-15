import { describe, expect, it } from 'vitest'
import { resumirRegular, resumirSimples, type EmpresaRegistro, type ProdutoRegistro } from './carteira'

const empresa: EmpresaRegistro = { id: 'e1', nome: 'Teste', cnpj: '11222333000181', regime: 'presumido', aliquotaDas: null }

function produto(extra: Partial<ProdutoRegistro>): ProdutoRegistro {
  return {
    id: 'p',
    codigo: 'P',
    descricao: 'Produto',
    ncm: '22021000',
    unidade: 'UN',
    precoVenda: 10,
    custoCompra: 6,
    quantidadeVendida: 100,
    tributosVenda: { icms: 0.18, pis: 0.0065, cofins: 0.03 },
    tributosCompra: { icms: 0.18, pis: 0.0065, cofins: 0.03 },
    paraEmpresas: 0,
    deFornecedorSimples: 0,
    tratamentoVenda: 'padrao',
    tratamentoCompra: 'padrao',
    confianca: 0.9,
    justificativa: '',
    origem: 'regra',
    revisado: true,
    ...extra,
  }
}

describe('carteira', () => {
  it('soma o faturamento pelo volume vendido', () => {
    const r = resumirRegular([produto({ id: 'a' }), produto({ id: 'b', precoVenda: 20, quantidadeVendida: 50 })], empresa)
    expect(r.anos[0].faturamentoHoje).toBe(10 * 100 + 20 * 50)
  })

  it('2026 não muda o faturamento', () => {
    const r = resumirRegular([produto({})], empresa)
    expect(r.anos[0].variacao).toBe(0)
  })

  it('deixa de fora quem não tem custo ou volume', () => {
    const r = resumirRegular([produto({ id: 'a' }), produto({ id: 'b', custoCompra: null }), produto({ id: 'c', quantidadeVendida: 0 })], empresa)
    expect(r.produtos).toHaveLength(1)
    expect(r.foraDaSimulacao.map((p) => p.id)).toEqual(['b', 'c'])
  })

  it('no Simples, carteira que vende para empresas puxa para o híbrido', () => {
    const simples = { ...empresa, regime: 'simples' as const, aliquotaDas: 0.06 }
    const b2b = resumirSimples([produto({ paraEmpresas: 1, tributosCompra: { icms: 0.18, pis: 0.0165, cofins: 0.076 } })], simples)
    expect(b2b.recomendado).toBe('hibrido')
    const b2c = resumirSimples([produto({ paraEmpresas: 0 })], simples)
    expect(b2c.recomendado).toBe('puro')
  })
})
