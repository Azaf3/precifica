import { aliquotaNova, parametrosDoAno } from './parametros'
import { EntradaInvalida } from './calculo'
import type {
  CenarioSimples,
  ComparacaoSimples,
  ParametrosAno,
  ResultadoModeloSimples,
} from './tipos'

/**
 * Comparador do Simples Nacional: modelo "puro" x "híbrido".
 *
 * - Puro: CBS/IBS continuam dentro do DAS. O preço não ganha tributo por fora,
 *   mas o cliente empresa só aproveita como crédito a parte de CBS/IBS que
 *   está dentro do DAS, e a empresa não toma crédito nas compras.
 * - Híbrido: CBS/IBS saem do DAS e são pagos por fora, no regime regular.
 *   O cliente empresa aproveita o crédito inteiro e a empresa passa a tomar
 *   crédito nas compras; em troca, o consumidor final vê o tributo somado ao preço.
 *
 * Os dois modelos são calculados mantendo o mesmo lucro por unidade de hoje,
 * e a recomendação sai do custo médio para o cliente, ponderado pelo mix de
 * vendas para pessoa física e para empresas. Detalhes: docs/MOTOR-DE-CALCULO.md.
 */

export const PARCELA_PIS_COFINS_PADRAO = 0.155

function validar(c: CenarioSimples) {
  const fracoes: [string, number][] = [
    ['Alíquota do DAS', c.aliquotaDas],
    ['Parcela de PIS/Cofins no DAS', c.parcelaPisCofinsNoDas],
    ['PIS/Cofins do fornecedor', c.pisCofinsFornecedor],
  ]
  for (const [nome, v] of fracoes) {
    if (!Number.isFinite(v) || v < 0 || v >= 1) {
      throw new EntradaInvalida(`${nome} precisa estar entre 0% e 99,99% (recebido: ${v})`)
    }
  }
  if (!(c.vendasParaEmpresas >= 0 && c.vendasParaEmpresas <= 1)) {
    throw new EntradaInvalida('Vendas para empresas precisa estar entre 0% e 100%')
  }
  if (!(c.precoVenda > 0)) throw new EntradaInvalida('Preço de venda precisa ser maior que zero')
  if (!(c.custoCompra >= 0)) throw new EntradaInvalida('Custo de compra não pode ser negativo')
}

/** Lucro por unidade hoje no Simples: preço menos DAS menos custo. */
export function margemSimplesHoje(c: CenarioSimples): number {
  return c.precoVenda * (1 - c.aliquotaDas) - c.custoCompra
}

/**
 * O que a compra custa no ano, separado em "valor pago" e "crédito possível".
 * Premissa neutra: fornecedor regular tira o PIS/Cofins do preço e destaca CBS/IBS por fora.
 */
function compraNoAno(c: CenarioSimples, ano: ParametrosAno) {
  if (!c.fornecedorRegular) return { pago: c.custoCompra, credito: 0 }
  const base = c.custoCompra * (1 - c.pisCofinsFornecedor)
  const credito = base * aliquotaNova(ano, c.tratamentoCompra)
  return { pago: base + credito, credito }
}

function fecharModelo(
  modelo: 'puro' | 'hibrido',
  precoBase: number,
  tributoPorFora: number,
  creditoTransferido: number,
  margem: number,
  mixEmpresas: number,
): ResultadoModeloSimples {
  const custoParaConsumidor = precoBase + tributoPorFora
  const custoParaEmpresa = custoParaConsumidor - creditoTransferido
  return {
    modelo,
    precoBase,
    custoParaConsumidor,
    custoParaEmpresa,
    creditoTransferido,
    custoMedioCliente: mixEmpresas * custoParaEmpresa + (1 - mixEmpresas) * custoParaConsumidor,
    margem,
  }
}

/** Calcula o modelo puro em um ano. */
export function modeloPuro(c: CenarioSimples, ano: ParametrosAno): ResultadoModeloSimples {
  const margem = margemSimplesHoje(c)
  const { pago } = compraNoAno(c, ano) // no puro não há crédito nas compras
  const preco = (margem + pago) / (1 - c.aliquotaDas)
  const credito = preco * c.aliquotaDas * c.parcelaPisCofinsNoDas
  return fecharModelo('puro', preco, 0, credito, margem, c.vendasParaEmpresas)
}

/** Calcula o modelo híbrido em um ano. */
export function modeloHibrido(c: CenarioSimples, ano: ParametrosAno): ResultadoModeloSimples {
  const margem = margemSimplesHoje(c)
  const { pago, credito } = compraNoAno(c, ano)
  const custo = pago - credito
  const dasSemPisCofins = c.aliquotaDas * (1 - c.parcelaPisCofinsNoDas)
  const precoBase = (margem + custo) / (1 - dasSemPisCofins)
  const tributo = precoBase * aliquotaNova(ano, c.tratamentoVenda)
  return fecharModelo('hibrido', precoBase, tributo, tributo, margem, c.vendasParaEmpresas)
}

/** Compara os dois modelos em um ano (2027 por padrão, o primeiro com CBS cheia). */
export function compararSimples(c: CenarioSimples, anoNumero = 2027, tabela?: readonly ParametrosAno[]): ComparacaoSimples {
  validar(c)
  const ano = parametrosDoAno(anoNumero, tabela)
  if (!ano.pisCofinsExtinto) {
    throw new EntradaInvalida('A comparação vale a partir de 2027, quando a CBS substitui PIS e Cofins')
  }
  const puro = modeloPuro(c, ano)
  const hibrido = modeloHibrido(c, ano)
  const recomendado = hibrido.custoMedioCliente < puro.custoMedioCliente ? 'hibrido' : 'puro'
  const maior = Math.max(puro.custoMedioCliente, hibrido.custoMedioCliente)
  const menor = Math.min(puro.custoMedioCliente, hibrido.custoMedioCliente)
  const vantagem = maior > 0 ? (maior - menor) / maior : 0
  return { ano: ano.ano, puro, hibrido, recomendado, vantagem, motivo: explicar(c, recomendado, vantagem) }
}

function explicar(c: CenarioSimples, rec: 'puro' | 'hibrido', vantagem: number): string {
  const pct = (vantagem * 100).toFixed(1).replace('.', ',')
  const mix = Math.round(c.vendasParaEmpresas * 100)
  if (vantagem < 0.005) {
    return `Os dois modelos dão praticamente o mesmo resultado com ${mix}% das vendas para empresas. Na dúvida, o puro é mais simples de operar.`
  }
  if (rec === 'hibrido') {
    return `Com ${mix}% das vendas para empresas, o híbrido deixa seu produto ${pct}% mais barato para o cliente, porque ele aproveita o crédito inteiro e você passa a tomar crédito nas compras.`
  }
  return `Com ${mix}% das vendas para consumidor final, o puro deixa seu produto ${pct}% mais barato para o cliente, porque não soma tributo por fora no preço.`
}
