import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import type { Regime, Tratamento } from '../core/tipos'
import type { ItemLido } from '../fluxo/foto'
import type { NotaResumo } from '../fluxo/importar'

/**
 * Contrato único de acesso a dados. A tela só conversa com esta interface;
 * por baixo pode estar o Supabase (modo logado) ou a memória do navegador
 * (modo demonstração). Assim a mesma tela serve aos dois.
 */
export interface Repositorio {
  readonly modo: 'demo' | 'nuvem'
  listarEmpresas(): Promise<EmpresaRegistro[]>
  criarEmpresa(dados: Omit<EmpresaRegistro, 'id'>): Promise<EmpresaRegistro>
  atualizarEmpresa(empresa: EmpresaRegistro): Promise<void>
  listarProdutos(empresaId: string): Promise<ProdutoRegistro[]>
  salvarProdutos(empresaId: string, produtos: ProdutoRegistro[]): Promise<void>
  chavesImportadas(empresaId: string): Promise<Set<string>>
  registrarNotas(empresaId: string, notas: NotaResumo[]): Promise<void>
  classificarComIa(produtos: Pick<ProdutoRegistro, 'id' | 'ncm' | 'descricao'>[]): Promise<SugestaoIa[]>
  /** Lê os itens de uma foto ou PDF de nota com IA. O arquivo não é guardado. */
  lerNotaPorImagem(arquivo: File): Promise<{ itens: ItemLido[]; problema: string | null }>
}

export interface SugestaoIa {
  id: string
  tratamento: Tratamento
  confianca: number
  justificativa: string
}

/** Erro com mensagem pronta para mostrar ao usuário. */
export class ErroDados extends Error {}

// ---------- conversão linha do banco <-> objeto do app ----------

export interface LinhaProduto {
  id: string
  empresa_id: string
  codigo: string
  descricao: string
  ncm: string
  unidade: string
  preco_venda: number
  custo_compra: number | null
  quantidade_vendida: number
  tributos_venda: ProdutoRegistro['tributosVenda']
  tributos_compra: ProdutoRegistro['tributosCompra']
  para_empresas: number
  de_fornecedor_simples: number
  tratamento_venda: Tratamento
  tratamento_compra: Tratamento
  confianca: number
  justificativa: string | null
  origem: ProdutoRegistro['origem']
  revisado: boolean
}

export function linhaParaProduto(l: LinhaProduto): ProdutoRegistro {
  return {
    id: l.id,
    codigo: l.codigo,
    descricao: l.descricao,
    ncm: l.ncm,
    unidade: l.unidade,
    precoVenda: Number(l.preco_venda),
    custoCompra: l.custo_compra === null ? null : Number(l.custo_compra),
    quantidadeVendida: Number(l.quantidade_vendida),
    tributosVenda: l.tributos_venda,
    tributosCompra: l.tributos_compra,
    paraEmpresas: Number(l.para_empresas),
    deFornecedorSimples: Number(l.de_fornecedor_simples),
    tratamentoVenda: l.tratamento_venda,
    tratamentoCompra: l.tratamento_compra,
    confianca: Number(l.confianca),
    justificativa: l.justificativa ?? '',
    origem: l.origem,
    revisado: l.revisado,
  }
}

const arred = (v: number, casas: number) => Math.round(v * 10 ** casas) / 10 ** casas

export function produtoParaLinha(empresaId: string, p: ProdutoRegistro): LinhaProduto {
  return {
    id: p.id,
    empresa_id: empresaId,
    codigo: p.codigo,
    descricao: p.descricao,
    ncm: p.ncm,
    unidade: p.unidade,
    preco_venda: arred(p.precoVenda, 4),
    custo_compra: p.custoCompra === null ? null : arred(p.custoCompra, 4),
    quantidade_vendida: arred(p.quantidadeVendida, 4),
    tributos_venda: p.tributosVenda,
    tributos_compra: p.tributosCompra,
    para_empresas: arred(p.paraEmpresas, 4),
    de_fornecedor_simples: arred(p.deFornecedorSimples, 4),
    tratamento_venda: p.tratamentoVenda,
    tratamento_compra: p.tratamentoCompra,
    confianca: arred(p.confianca, 2),
    justificativa: p.justificativa || null,
    origem: p.origem,
    revisado: p.revisado,
  }
}

export interface LinhaEmpresa {
  id: string
  nome: string
  cnpj: string
  regime: Regime
  aliquota_das: number | null
}

export function linhaParaEmpresa(l: LinhaEmpresa): EmpresaRegistro {
  return {
    id: l.id,
    nome: l.nome,
    cnpj: l.cnpj,
    regime: l.regime,
    aliquotaDas: l.aliquota_das === null ? null : Number(l.aliquota_das),
  }
}
