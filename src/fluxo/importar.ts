import { sugerirPorNcm } from '../classificacao/regrasNcm'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { agruparProdutos, type ProdutoResumo } from '../xml/agrupar'
import { direcao, ErroLeituraNfe, lerNfe, type NotaFiscal } from '../xml/lerNfe'

/**
 * Fluxo de importação de XMLs, do arquivo até o produto pronto para simular.
 * Não fala com banco nem com a tela: recebe dados e devolve dados, por isso
 * é testável e funciona igual no modo demonstração e no modo logado.
 */

export interface ArquivoXml {
  nome: string
  texto: string
}

export interface NotaResumo {
  chave: string
  numero: string
  emissao: string
  direcao: 'venda' | 'compra'
  valorTotal: number
}

export interface ResultadoLeitura {
  notas: NotaFiscal[]
  resumos: NotaResumo[]
  /** Arquivo → motivo, para os que não puderam ser lidos ou não são da empresa. */
  recusados: { nome: string; motivo: string }[]
  avisos: string[]
}

/** Lê vários XMLs e separa o que é da empresa do que não é. */
export function lerArquivos(arquivos: ArquivoXml[], empresa: EmpresaRegistro): ResultadoLeitura {
  const notas: NotaFiscal[] = []
  const resumos: NotaResumo[] = []
  const recusados: ResultadoLeitura['recusados'] = []
  const avisos: string[] = []
  for (const a of arquivos) {
    try {
      const { nota, avisos: av } = lerNfe(a.texto)
      const dir = direcao(nota, empresa.cnpj)
      if (dir === 'outra') {
        recusados.push({ nome: a.nome, motivo: 'A nota não tem o CNPJ da empresa como emitente nem como destinatária' })
        continue
      }
      notas.push(nota)
      resumos.push({ chave: nota.chave, numero: nota.numero, emissao: nota.emissao, direcao: dir, valorTotal: nota.valorTotal })
      avisos.push(...av.map((x) => `${a.nome}: ${x}`))
    } catch (e) {
      recusados.push({ nome: a.nome, motivo: e instanceof ErroLeituraNfe ? e.message : 'Erro inesperado ao ler o arquivo' })
    }
  }
  return { notas, resumos, recusados, avisos }
}

const SEM_TRIBUTO = { icms: 0, pis: 0, cofins: 0 }

/** Converte o resumo vindo dos XMLs em produto, já com a classificação sugerida pelas regras. */
export function resumoParaProduto(r: ProdutoResumo, novoId: () => string): ProdutoRegistro {
  const s = sugerirPorNcm(r.ncm)
  return {
    id: novoId(),
    codigo: r.id,
    descricao: r.descricao,
    ncm: r.ncm,
    unidade: r.vendas.unidade,
    precoVenda: r.vendas.medio,
    custoCompra: r.compras ? r.compras.medio : null,
    quantidadeVendida: r.vendas.quantidade,
    tributosVenda: r.vendas.tributos,
    tributosCompra: r.compras?.tributos ?? SEM_TRIBUTO,
    paraEmpresas: r.vendas.paraEmpresas,
    deFornecedorSimples: r.compras?.deFornecedorSimples ?? 0,
    tratamentoVenda: s?.tratamento ?? 'padrao',
    tratamentoCompra: s?.tratamento ?? 'padrao',
    confianca: s?.confianca ?? 0,
    justificativa: s?.justificativa ?? 'Sem regra para este NCM: use a IA ou classifique manualmente',
    origem: 'regra',
    revisado: false,
  }
}

function media(a: number, pa: number, b: number, pb: number): number {
  const total = pa + pb
  return total > 0 ? (a * pa + b * pb) / total : b
}

/**
 * Junta o produto que acabou de chegar com o que a empresa já tinha.
 * - preço, volume e tributos: média ponderada pelo volume
 * - classificação: a antiga vence se foi revisada ou veio da IA/manual
 * - custo: o novo vence; se não veio custo novo, mantém o antigo
 */
export function mesclar(antigo: ProdutoRegistro, novo: ProdutoRegistro): ProdutoRegistro {
  const qa = antigo.quantidadeVendida
  const qn = novo.quantidadeVendida
  const manterClassificacao = antigo.revisado || antigo.origem !== 'regra'
  const tributos = (k: 'tributosVenda' | 'tributosCompra') => ({
    icms: media(antigo[k].icms, qa, novo[k].icms, qn),
    pis: media(antigo[k].pis, qa, novo[k].pis, qn),
    cofins: media(antigo[k].cofins, qa, novo[k].cofins, qn),
  })
  return {
    ...(manterClassificacao ? antigo : novo),
    id: antigo.id,
    descricao: novo.descricao || antigo.descricao,
    precoVenda: media(antigo.precoVenda, qa, novo.precoVenda, qn),
    quantidadeVendida: qa + qn,
    custoCompra: novo.custoCompra ?? antigo.custoCompra,
    tributosVenda: tributos('tributosVenda'),
    tributosCompra: novo.custoCompra === null ? antigo.tributosCompra : tributos('tributosCompra'),
    paraEmpresas: media(antigo.paraEmpresas, qa, novo.paraEmpresas, qn),
    deFornecedorSimples: novo.custoCompra === null ? antigo.deFornecedorSimples : novo.deFornecedorSimples,
  }
}

export interface ResultadoImportacao {
  produtos: ProdutoRegistro[]
  novos: number
  atualizados: number
  /** Avisos por produto (custo ambíguo, unidade diferente...). */
  avisos: { codigo: string; descricao: string; texto: string }[]
}

/**
 * Do conjunto de notas novas até a lista final de produtos da empresa.
 * `chavesJaImportadas` evita somar de novo uma nota que já entrou antes.
 */
export function importar(
  leitura: ResultadoLeitura,
  existentes: ProdutoRegistro[],
  empresa: EmpresaRegistro,
  chavesJaImportadas: Set<string>,
  novoId: () => string = () => crypto.randomUUID(),
): ResultadoImportacao {
  const notasNovas = leitura.notas.filter((n) => !chavesJaImportadas.has(n.chave))
  const resumos = agruparProdutos(notasNovas, empresa.cnpj)
  const porCodigo = new Map(existentes.map((p) => [p.codigo, p]))
  const avisos: ResultadoImportacao['avisos'] = []
  let novos = 0
  let atualizados = 0
  for (const r of resumos) {
    const chegou = resumoParaProduto(r, novoId)
    const antigo = porCodigo.get(chegou.codigo)
    if (antigo) {
      porCodigo.set(chegou.codigo, mesclar(antigo, chegou))
      atualizados++
    } else {
      porCodigo.set(chegou.codigo, chegou)
      novos++
    }
    for (const texto of r.avisos) avisos.push({ codigo: r.id, descricao: r.descricao, texto })
  }
  return { produtos: [...porCodigo.values()], novos, atualizados, avisos }
}
