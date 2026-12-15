/**
 * Tipos centrais do Precifica.
 *
 * Convenção do projeto: toda alíquota é guardada como fração decimal
 * (10,4% = 0.104). Valores em dinheiro são números em reais, sem arredondar;
 * o arredondamento acontece só na hora de exibir (ver formatar.ts).
 */

/**
 * Como a Reforma trata cada produto ou serviço (LC 214/2025).
 * - padrao: alíquota cheia
 * - reducao60: paga 40% da alíquota (ex.: saúde, educação, alimentos fora da cesta)
 * - reducao30: paga 70% da alíquota (18 profissões regulamentadas)
 * - zero: não paga CBS nem IBS (cesta básica nacional, Anexo I)
 */
export type Tratamento = 'padrao' | 'reducao60' | 'reducao30' | 'zero'

/** Regime tributário da empresa hoje. */
export type Regime = 'simples' | 'presumido' | 'real'

/** Parâmetros de um ano da transição (2026 a 2033). */
export interface ParametrosAno {
  ano: number
  /** Alíquota de CBS aplicada na operação (já com ajustes do ano). */
  cbs: number
  /** Alíquota de IBS (estadual + municipal somados). */
  ibs: number
  /** Fração do ICMS/ISS que ainda existe no ano (1 = inteiro, 0 = extinto). */
  fatorLegado: number
  /** true a partir de 2027, quando PIS e Cofins deixam de existir. */
  pisCofinsExtinto: boolean
  /** true quando o número é projeção, e não valor oficial publicado. */
  estimado: boolean
  /** De onde veio o número (lei, resolução ou estudo). */
  fonte: string
}

/** Tributos de hoje embutidos no preço, como fração do preço. */
export interface TributosAtuais {
  icms: number
  pis: number
  cofins: number
}

/** Dados de um produto para simular regime regular (Presumido ou Real). */
export interface ProdutoRegular {
  /** Preço de venda praticado hoje, por unidade (tributos atuais embutidos). */
  precoVenda: number
  /** Quanto se paga hoje ao fornecedor, por unidade. */
  custoCompra: number
  /** Tributos embutidos na venda hoje. */
  venda: TributosAtuais
  /** Tributos embutidos na compra hoje (o que o fornecedor destacou). */
  compra: TributosAtuais
  /** Se hoje a empresa toma crédito de PIS/Cofins nas compras (Lucro Real). */
  creditaPisCofinsHoje: boolean
  /** Se a empresa toma crédito de ICMS nas compras. */
  creditaIcms: boolean
  /** Tratamento da venda na Reforma. */
  tratamentoVenda: Tratamento
  /** Tratamento do item comprado na Reforma (define o crédito). */
  tratamentoCompra: Tratamento
}

/** Resultado da simulação de um produto em um ano. */
export interface ResultadoAno {
  ano: number
  /** Preço "base" (sem CBS/IBS por fora) que mantém a margem de hoje. */
  precoBase: number
  /** CBS + IBS destacados na nota, cobrados por fora do preço base. */
  tributoNovo: number
  /** Total que o cliente paga (base + tributo novo). */
  precoFinal: number
  /** Variação do total pago pelo cliente em relação a hoje. */
  variacao: number
  /** Lucro bruto por unidade (igual ao de hoje, por construção). */
  margem: number
  /** Custo líquido da compra no ano (o que sobra depois dos créditos). */
  custoLiquido: number
  estimado: boolean
}

/** Dados para comparar Simples puro x híbrido. */
export interface CenarioSimples {
  /** Preço de venda praticado hoje, por unidade. */
  precoVenda: number
  /** Quanto se paga hoje ao fornecedor, por unidade. */
  custoCompra: number
  /** Alíquota efetiva do DAS hoje (ex.: 0.06 para 6%). */
  aliquotaDas: number
  /**
   * Parte do DAS que corresponde a PIS + Cofins (vira CBS/IBS).
   * Padrão ~15,5% nos Anexos I e III. Ver docs/REGRAS-TRIBUTARIAS.md.
   */
  parcelaPisCofinsNoDas: number
  /** PIS + Cofins embutidos no preço do fornecedor hoje (fração). */
  pisCofinsFornecedor: number
  /** Se o fornecedor destaca CBS/IBS cheios (regime regular) em 2027. */
  fornecedorRegular: boolean
  /** Fração das vendas para empresas que aproveitam crédito (0 a 1). */
  vendasParaEmpresas: number
  tratamentoVenda: Tratamento
  tratamentoCompra: Tratamento
}

/** Resultado de um modelo do Simples (puro ou híbrido). */
export interface ResultadoModeloSimples {
  modelo: 'puro' | 'hibrido'
  /** Preço base cobrado (sem tributo por fora). */
  precoBase: number
  /** Total pago por um consumidor final (pessoa física). */
  custoParaConsumidor: number
  /** Custo real para um cliente empresa, depois do crédito que ele toma. */
  custoParaEmpresa: number
  /** Crédito de CBS/IBS que o cliente empresa recebe. */
  creditoTransferido: number
  /** Custo médio para o cliente, ponderado pelo mix PF/PJ. */
  custoMedioCliente: number
  margem: number
}

export interface ComparacaoSimples {
  ano: number
  puro: ResultadoModeloSimples
  hibrido: ResultadoModeloSimples
  recomendado: 'puro' | 'hibrido'
  /** Diferença do custo médio do cliente entre os modelos, em fração. */
  vantagem: number
  motivo: string
}
