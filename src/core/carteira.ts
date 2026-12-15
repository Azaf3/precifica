import { projetar } from './calculo'
import { PARAMETROS } from './parametros'
import { compararSimples, PARCELA_PIS_COFINS_PADRAO } from './simples'
import type {
  CenarioSimples,
  ComparacaoSimples,
  ParametrosAno,
  ProdutoRegular,
  Regime,
  ResultadoAno,
  Tratamento,
  TributosAtuais,
} from './tipos'

/**
 * Visão da empresa inteira: junta a simulação de cada produto, pesando pelo
 * quanto ele vende. É o que alimenta o painel e o relatório.
 */

/** Produto como o app guarda (espelho da tabela precifica_produtos). */
export interface ProdutoRegistro {
  id: string
  codigo: string
  descricao: string
  ncm: string
  unidade: string
  precoVenda: number
  /** null quando ainda não se sabe o custo (o produto fica fora da simulação). */
  custoCompra: number | null
  quantidadeVendida: number
  tributosVenda: TributosAtuais
  tributosCompra: TributosAtuais
  paraEmpresas: number
  deFornecedorSimples: number
  tratamentoVenda: Tratamento
  tratamentoCompra: Tratamento
  confianca: number
  justificativa: string
  origem: 'regra' | 'ia' | 'manual'
  revisado: boolean
}

export interface EmpresaRegistro {
  id: string
  nome: string
  cnpj: string
  regime: Regime
  /** Só para o Simples. */
  aliquotaDas: number | null
}

/** Alíquota do DAS usada quando a empresa do Simples não informou a dela. */
export const DAS_PADRAO = 0.06

export function paraRegular(p: ProdutoRegistro, e: EmpresaRegistro): ProdutoRegular {
  return {
    precoVenda: p.precoVenda,
    custoCompra: p.custoCompra ?? 0,
    venda: p.tributosVenda,
    compra: p.tributosCompra,
    creditaPisCofinsHoje: e.regime === 'real',
    creditaIcms: true,
    tratamentoVenda: p.tratamentoVenda,
    tratamentoCompra: p.tratamentoCompra,
  }
}

export function paraSimples(p: ProdutoRegistro, e: EmpresaRegistro): CenarioSimples {
  return {
    precoVenda: p.precoVenda,
    custoCompra: p.custoCompra ?? 0,
    aliquotaDas: e.aliquotaDas ?? DAS_PADRAO,
    parcelaPisCofinsNoDas: PARCELA_PIS_COFINS_PADRAO,
    pisCofinsFornecedor: p.tributosCompra.pis + p.tributosCompra.cofins,
    fornecedorRegular: p.deFornecedorSimples < 0.5,
    vendasParaEmpresas: p.paraEmpresas,
    tratamentoVenda: p.tratamentoVenda,
    tratamentoCompra: p.tratamentoCompra,
  }
}

/** Produtos que dá para simular (têm preço, custo e volume). */
export function simulaveis(produtos: ProdutoRegistro[]): ProdutoRegistro[] {
  return produtos.filter((p) => p.custoCompra !== null && p.precoVenda > 0 && p.quantidadeVendida > 0)
}

export interface AnoCarteira {
  ano: number
  faturamentoHoje: number
  faturamentoNecessario: number
  variacao: number
  estimado: boolean
}

export interface ProdutoSimulado {
  produto: ProdutoRegistro
  anos: ResultadoAno[]
}

export interface ResumoRegular {
  anos: AnoCarteira[]
  produtos: ProdutoSimulado[]
  foraDaSimulacao: ProdutoRegistro[]
}

/** Empresa do regime regular: quanto o faturamento precisa mudar em cada ano para manter o lucro. */
export function resumirRegular(
  produtos: ProdutoRegistro[],
  empresa: EmpresaRegistro,
  tabela: readonly ParametrosAno[] = PARAMETROS,
): ResumoRegular {
  const ok = simulaveis(produtos)
  const simulados = ok.map((produto) => ({ produto, anos: projetar(paraRegular(produto, empresa), tabela) }))
  const anos = tabela.map((t, i) => {
    let hoje = 0
    let novo = 0
    for (const s of simulados) {
      hoje += s.produto.precoVenda * s.produto.quantidadeVendida
      novo += s.anos[i].precoFinal * s.produto.quantidadeVendida
    }
    return {
      ano: t.ano,
      faturamentoHoje: hoje,
      faturamentoNecessario: novo,
      variacao: hoje > 0 ? novo / hoje - 1 : 0,
      estimado: t.estimado,
    }
  })
  return { anos, produtos: simulados, foraDaSimulacao: produtos.filter((p) => !ok.includes(p)) }
}

export interface ResumoSimples {
  ano: number
  /** Custo médio para os clientes, somado pelo volume, em cada modelo. */
  totalPuro: number
  totalHibrido: number
  recomendado: 'puro' | 'hibrido'
  vantagem: number
  /** Fração das vendas (em valor) feitas para empresas. */
  vendasParaEmpresas: number
  produtos: { produto: ProdutoRegistro; comparacao: ComparacaoSimples }[]
  foraDaSimulacao: ProdutoRegistro[]
}

/** Empresa do Simples: qual modelo deixa a carteira inteira mais competitiva. */
export function resumirSimples(
  produtos: ProdutoRegistro[],
  empresa: EmpresaRegistro,
  ano = 2027,
  tabela?: readonly ParametrosAno[],
): ResumoSimples {
  const ok = simulaveis(produtos)
  const lista = ok.map((produto) => ({ produto, comparacao: compararSimples(paraSimples(produto, empresa), ano, tabela) }))
  let puro = 0
  let hibrido = 0
  let valor = 0
  let valorEmpresas = 0
  for (const { produto, comparacao } of lista) {
    puro += comparacao.puro.custoMedioCliente * produto.quantidadeVendida
    hibrido += comparacao.hibrido.custoMedioCliente * produto.quantidadeVendida
    const v = produto.precoVenda * produto.quantidadeVendida
    valor += v
    valorEmpresas += v * produto.paraEmpresas
  }
  const maior = Math.max(puro, hibrido)
  return {
    ano,
    totalPuro: puro,
    totalHibrido: hibrido,
    recomendado: hibrido < puro ? 'hibrido' : 'puro',
    vantagem: maior > 0 ? Math.abs(puro - hibrido) / maior : 0,
    vendasParaEmpresas: valor > 0 ? valorEmpresas / valor : 0,
    produtos: lista,
    foraDaSimulacao: produtos.filter((p) => !ok.includes(p)),
  }
}
