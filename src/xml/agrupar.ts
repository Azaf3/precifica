import type { TributosAtuais } from '../core/tipos'
import { direcao, type ItemNota, type NotaFiscal } from './lerNfe'

/**
 * Junta os itens de várias notas em um resumo por produto: preço médio de
 * venda, custo médio de compra e tributos médios de hoje. É esse resumo que
 * alimenta o motor de cálculo.
 *
 * Vínculo venda → compra: o código do produto do fornecedor é diferente do
 * código da empresa, então o vínculo é feito pelo NCM. Quando há mais de um
 * produto vendido com o mesmo NCM, o vínculo fica "ambíguo" e a tela pede
 * para o usuário confirmar o custo.
 */

export interface Movimento {
  quantidade: number
  valor: number
  unidade: string
  /** Preço ou custo médio por unidade. */
  medio: number
  /** Tributos médios ponderados pelo valor. */
  tributos: TributosAtuais
}

export interface ProdutoResumo {
  id: string
  codigo: string
  descricao: string
  ncm: string
  vendas: Movimento & {
    /** Fração do valor vendido para pessoa jurídica. */
    paraEmpresas: number
  }
  compras?: Movimento & {
    /** Fração do valor comprado de fornecedores do Simples. */
    deFornecedorSimples: number
  }
  vinculoCompra: 'ncm-unico' | 'ambiguo' | 'sem-compra'
  avisos: string[]
}

interface Acumulador {
  quantidade: number
  valor: number
  unidade: string
  icms: number
  pis: number
  cofins: number
  /** Valor marcado (PJ na venda, Simples na compra). */
  marcado: number
}

function novo(unidade: string): Acumulador {
  return { quantidade: 0, valor: 0, unidade, icms: 0, pis: 0, cofins: 0, marcado: 0 }
}

function somar(a: Acumulador, it: ItemNota, marcado: boolean) {
  a.quantidade += it.quantidade
  a.valor += it.valorTotal
  a.icms += it.icms.valor
  a.pis += it.pis.valor
  a.cofins += it.cofins.valor
  if (marcado) a.marcado += it.valorTotal
}

function fechar(a: Acumulador): Movimento {
  const v = a.valor || 1
  return {
    quantidade: a.quantidade,
    valor: a.valor,
    unidade: a.unidade,
    medio: a.quantidade > 0 ? a.valor / a.quantidade : 0,
    tributos: { icms: a.icms / v, pis: a.pis / v, cofins: a.cofins / v },
  }
}

/** Normaliza descrição para comparar: maiúsculas, sem acento, espaços simples. */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim()
}

export function agruparProdutos(notas: NotaFiscal[], cnpjEmpresa: string): ProdutoResumo[] {
  const vendas = new Map<string, { item: ItemNota; acc: Acumulador }>()
  const comprasPorNcm = new Map<string, Acumulador>()
  const vistas = new Set<string>()

  for (const nota of notas) {
    if (nota.chave && vistas.has(nota.chave)) continue // mesma nota enviada duas vezes
    if (nota.chave) vistas.add(nota.chave)
    const dir = direcao(nota, cnpjEmpresa)
    for (const it of nota.itens) {
      if (dir === 'venda') {
        const id = it.codigo || `${it.ncm}:${normalizar(it.descricao)}`
        const atual = vendas.get(id) ?? { item: it, acc: novo(it.unidade) }
        somar(atual.acc, it, nota.destinatario.tipo === 'PJ')
        vendas.set(id, atual)
      } else if (dir === 'compra') {
        const acc = comprasPorNcm.get(it.ncm) ?? novo(it.unidade)
        somar(acc, it, nota.emitente.simples)
        comprasPorNcm.set(it.ncm, acc)
      }
    }
  }

  const vendidosPorNcm = new Map<string, number>()
  for (const { item } of vendas.values()) {
    vendidosPorNcm.set(item.ncm, (vendidosPorNcm.get(item.ncm) ?? 0) + 1)
  }

  return [...vendas.entries()].map(([id, { item, acc }]) => {
    const avisos: string[] = []
    const compra = comprasPorNcm.get(item.ncm)
    const vinculoCompra = !compra ? 'sem-compra' : vendidosPorNcm.get(item.ncm) === 1 ? 'ncm-unico' : 'ambiguo'
    if (compra && compra.unidade !== acc.unidade) {
      avisos.push(`Compra em ${compra.unidade || '?'} e venda em ${acc.unidade || '?'}: confira o custo por unidade`)
    }
    if (vinculoCompra === 'ambiguo') avisos.push('Mais de um produto com este NCM: confirme o custo de compra')
    if (vinculoCompra === 'sem-compra') avisos.push('Nenhuma nota de compra com este NCM: informe o custo')
    return {
      id,
      codigo: item.codigo,
      descricao: item.descricao,
      ncm: item.ncm,
      vendas: { ...fechar(acc), paraEmpresas: acc.valor > 0 ? acc.marcado / acc.valor : 0 },
      compras: compra
        ? { ...fechar(compra), deFornecedorSimples: compra.valor > 0 ? compra.marcado / compra.valor : 0 }
        : undefined,
      vinculoCompra,
      avisos,
    }
  })
}
