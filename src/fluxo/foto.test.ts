import { describe, expect, it } from 'vitest'
import type { ProdutoRegistro } from '../core/carteira'
import { aplicarCustos, lidosParaVenda, semelhanca } from './foto'

const base = (descricao: string, ncm = ''): ProdutoRegistro => ({
  id: descricao, codigo: descricao, descricao, ncm, unidade: 'UN', precoVenda: 10, custoCompra: null, quantidadeVendida: 1,
  tributosVenda: { icms: 0, pis: 0, cofins: 0 }, tributosCompra: { icms: 0, pis: 0, cofins: 0 }, paraEmpresas: 0, deFornecedorSimples: 0,
  tratamentoVenda: 'padrao', tratamentoCompra: 'padrao', confianca: 0, justificativa: '', origem: 'regra', revisado: false,
})

describe('foto de nota', () => {
  it('nota de venda vira produtos com preço e quantidade', () => {
    const r = lidosParaVenda([{ descricao: 'Pão de queijo', ncm: null, quantidade: 40, valorUnitario: 1.5 }])
    expect(r[0]).toMatchObject({ descricao: 'Pão de queijo', precoVenda: 1.5, quantidadeMes: 40, custoCompra: null })
  })

  it('compara nomes ignorando acento, maiúscula e unidade', () => {
    expect(semelhanca('FEIJAO CARIOCA 1KG', 'Feijão carioca tipo 1')).toBe(1)
    expect(semelhanca('Arroz branco', 'Sabão em pó')).toBe(0)
  })

  it('nota de compra preenche o custo pelo nome ou pelo NCM', () => {
    const produtos = [base('Feijão carioca 1kg'), base('Refrigerante cola 2L', '22021000')]
    const r = aplicarCustos(
      [
        { descricao: 'FEIJAO CARIOCA', ncm: null, quantidade: 60, valorUnitario: 6.1 },
        { descricao: 'REFRI 2 LITROS', ncm: '22021000', quantidade: 48, valorUnitario: 6.4 },
        { descricao: 'Detergente neutro', ncm: null, quantidade: 12, valorUnitario: 2.1 },
      ],
      produtos,
    )
    expect(r.alterados.map((p) => [p.descricao, p.custoCompra])).toEqual([
      ['Feijão carioca 1kg', 6.1],
      ['Refrigerante cola 2L', 6.4],
    ])
    expect(r.semPar.map((i) => i.descricao)).toEqual(['Detergente neutro'])
  })
})
