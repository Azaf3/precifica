import { describe, expect, it } from 'vitest'
import type { EmpresaRegistro } from '../core/carteira'
import { codigoManual, itemParaProduto, ItemInvalido, lerCsv, lerPlanilha, modeloCsv, tributosPadrao } from './manual'

const empresa: EmpresaRegistro = { id: 'e', nome: 'Teste', cnpj: '11222333000181', regime: 'presumido', aliquotaDas: null }
const id = () => 'x'

describe('tributos padrão', () => {
  it('produto no Presumido: ICMS 18% e PIS/Cofins cumulativos', () => {
    const t = tributosPadrao('presumido', { tipo: 'produto' })
    expect(t.venda).toEqual({ icms: 0.18, pis: 0.0065, cofins: 0.03 })
    expect(t.compra.icms).toBe(0.18)
  })
  it('serviço usa ISS 5% e não tem compra com ICMS', () => {
    const t = tributosPadrao('presumido', { tipo: 'servico' })
    expect(t.venda.icms).toBe(0.05)
    expect(t.compra).toEqual({ icms: 0, pis: 0, cofins: 0 })
  })
  it('Simples não tem tributo por dentro na venda (está no DAS)', () => {
    expect(tributosPadrao('simples', { tipo: 'produto' }).venda).toEqual({ icms: 0, pis: 0, cofins: 0 })
  })
  it('respeita o ICMS informado', () => {
    expect(tributosPadrao('real', { tipo: 'produto', icmsIss: 0.07 }).venda.icms).toBe(0.07)
  })
})

describe('item digitado', () => {
  it('vira produto com código estável e regra de NCM', () => {
    const p = itemParaProduto({ descricao: 'Arroz tipo 1', tipo: 'produto', precoVenda: 28.9, custoCompra: 21.5, quantidadeMes: 100, ncm: '1006.30.21' }, empresa, id)
    expect(p.codigo).toBe(codigoManual('arroz TIPO 1'))
    expect(p.tratamentoVenda).toBe('zero')
    expect(p.quantidadeVendida).toBe(100)
  })
  it('sem NCM fica para a IA', () => {
    const p = itemParaProduto({ descricao: 'Corte de cabelo', tipo: 'servico', precoVenda: 45, custoCompra: 8, quantidadeMes: 160 }, empresa, id)
    expect(p.confianca).toBe(0)
  })
  it('recusa dados sem sentido com mensagem clara', () => {
    expect(() => itemParaProduto({ descricao: 'X', tipo: 'produto', precoVenda: 0, custoCompra: 1, quantidadeMes: 1 }, empresa, id)).toThrow(ItemInvalido)
    expect(() => itemParaProduto({ descricao: 'Bolo', tipo: 'produto', precoVenda: 10, custoCompra: 5, quantidadeMes: 0 }, empresa, id)).toThrow(/por mês/)
  })
})

describe('planilha', () => {
  it('lê CSV com ; e aspas', () => {
    expect(lerCsv('a;b\r\n"x;y";2\n')).toEqual([['a', 'b'], ['x;y', '2']])
  })
  it('lê CSV com vírgula', () => {
    expect(lerCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']])
  })
  it('o modelo para baixar é lido sem erros', () => {
    const r = lerPlanilha(lerCsv(modeloCsv()))
    expect(r.erros).toEqual([])
    expect(r.itens).toHaveLength(3)
    expect(r.itens[2]).toMatchObject({ tipo: 'servico', precoVenda: 45, quantidadeMes: 160, icmsIss: 0.05 })
    expect(r.itens[0].paraEmpresas).toBeCloseTo(0.1, 10)
  })
  it('aceita nomes de coluna diferentes e números do Excel', () => {
    const r = lerPlanilha([['Descrição', 'Preço', 'Qtd', 'Custo'], ['Pão francês', 0.8, 3000, 0.35]])
    expect(r.itens[0]).toMatchObject({ descricao: 'Pão francês', precoVenda: 0.8, quantidadeMes: 3000, custoCompra: 0.35 })
  })
  it('custo em branco fica para preencher depois', () => {
    expect(lerPlanilha([['Produto', 'Preço', 'Quantidade'], ['Bolo', '30', '10']]).itens[0].custoCompra).toBeNull()
  })
  it('aponta coluna obrigatória que falta', () => {
    expect(lerPlanilha([['Produto', 'Custo'], ['A', '1']]).colunasFaltando).toEqual(['preço de venda', 'quantidade por mês'])
  })
  it('aponta a linha com problema sem perder as outras', () => {
    const r = lerPlanilha([['Produto', 'Preço', 'Quantidade'], ['Bom', '10', '5'], ['Ruim', '0', '5']])
    expect(r.itens).toHaveLength(1)
    expect(r.erros).toEqual([{ linha: 3, motivo: 'O preço de venda precisa ser maior que zero' }])
  })
})
