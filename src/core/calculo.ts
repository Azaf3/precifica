import { aliquotaNova, PARAMETROS, parametrosDoAno } from './parametros'
import type { ParametrosAno, ProdutoRegular, ResultadoAno, TributosAtuais } from './tipos'

/**
 * Motor de cálculo para empresas do regime regular (Lucro Presumido ou Real).
 *
 * Pergunta que ele responde: "quanto preciso cobrar em cada ano da transição
 * para continuar ganhando o mesmo lucro por unidade que ganho hoje?"
 *
 * Fórmulas e premissas explicadas passo a passo em docs/MOTOR-DE-CALCULO.md.
 */

/** Erro de dado de entrada inválido, com mensagem pronta para a tela. */
export class EntradaInvalida extends Error {}

function exigirFracao(nome: string, v: number) {
  if (!Number.isFinite(v) || v < 0 || v >= 1) {
    throw new EntradaInvalida(`${nome} precisa estar entre 0% e 99,99% (recebido: ${v})`)
  }
}

function exigirValor(nome: string, v: number) {
  if (!Number.isFinite(v) || v < 0) {
    throw new EntradaInvalida(`${nome} precisa ser um valor positivo (recebido: ${v})`)
  }
}

function validarTributos(rotulo: string, t: TributosAtuais) {
  exigirFracao(`ICMS ${rotulo}`, t.icms)
  exigirFracao(`PIS ${rotulo}`, t.pis)
  exigirFracao(`Cofins ${rotulo}`, t.cofins)
  exigirFracao(`Soma dos tributos ${rotulo}`, t.icms + t.pis + t.cofins)
}

export function validarProduto(p: ProdutoRegular) {
  exigirValor('Preço de venda', p.precoVenda)
  exigirValor('Custo de compra', p.custoCompra)
  if (p.precoVenda === 0) throw new EntradaInvalida('Preço de venda não pode ser zero')
  validarTributos('da venda', p.venda)
  validarTributos('da compra', p.compra)
}

/** Lucro bruto por unidade hoje: receita sem tributos menos custo depois dos créditos. */
export function margemHoje(p: ProdutoRegular): number {
  const { icms, pis, cofins } = p.venda
  const receitaLiquida = p.precoVenda * (1 - icms - pis - cofins)
  return receitaLiquida - custoLiquidoHoje(p)
}

/** Custo da compra hoje, descontando os créditos que a empresa já toma. */
export function custoLiquidoHoje(p: ProdutoRegular): number {
  const c = p.compra
  const credito =
    (p.creditaIcms ? c.icms : 0) + (p.creditaPisCofinsHoje ? c.pis + c.cofins : 0)
  return p.custoCompra * (1 - credito)
}

/**
 * Custo líquido da compra em um ano da transição.
 *
 * Premissa neutra: o fornecedor tira PIS/Cofins do preço quando eles somem e
 * reduz o ICMS embutido conforme a transição. O CBS/IBS que ele destaca por
 * fora vira crédito integral para quem compra, então não entra no custo.
 */
export function custoLiquidoNoAno(p: ProdutoRegular, ano: ParametrosAno): number {
  if (!ano.pisCofinsExtinto) return custoLiquidoHoje(p)
  const c = p.compra
  const icmsQueSobra = c.icms * ano.fatorLegado
  const precoFornecedor = p.custoCompra * (1 - c.pis - c.cofins - (c.icms - icmsQueSobra))
  const creditoIcms = p.creditaIcms ? p.custoCompra * icmsQueSobra : 0
  return precoFornecedor - creditoIcms
}

/** Simula um produto em um ano. */
export function simularAno(p: ProdutoRegular, ano: ParametrosAno): ResultadoAno {
  validarProduto(p)
  const margem = margemHoje(p)

  // 2026 é ano de teste: CBS/IBS são compensados com PIS/Cofins, preço não muda.
  if (!ano.pisCofinsExtinto) {
    return {
      ano: ano.ano,
      precoBase: p.precoVenda,
      tributoNovo: 0,
      precoFinal: p.precoVenda,
      variacao: 0,
      margem,
      custoLiquido: custoLiquidoHoje(p),
      estimado: ano.estimado,
    }
  }

  const custoLiquido = custoLiquidoNoAno(p, ano)
  const icmsVenda = p.venda.icms * ano.fatorLegado

  // Receita depois do ICMS que sobra precisa cobrir custo + margem de hoje.
  const precoBase = (margem + custoLiquido) / (1 - icmsVenda)

  // CBS/IBS são calculados por fora, sobre o valor sem o ICMS.
  const baseCalculo = precoBase * (1 - icmsVenda)
  const tributoNovo = baseCalculo * aliquotaNova(ano, p.tratamentoVenda)
  const precoFinal = precoBase + tributoNovo

  return {
    ano: ano.ano,
    precoBase,
    tributoNovo,
    precoFinal,
    variacao: precoFinal / p.precoVenda - 1,
    margem,
    custoLiquido,
    estimado: ano.estimado,
  }
}

/** Simula todos os anos da tabela (2026 a 2033 por padrão). */
export function projetar(p: ProdutoRegular, tabela: readonly ParametrosAno[] = PARAMETROS): ResultadoAno[] {
  return tabela.map((ano) => simularAno(p, ano))
}

/** Atalho: simula um ano pelo número. */
export function simularPorAno(p: ProdutoRegular, ano: number, tabela?: readonly ParametrosAno[]): ResultadoAno {
  return simularAno(p, parametrosDoAno(ano, tabela))
}
