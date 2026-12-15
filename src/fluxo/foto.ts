import type { ProdutoRegistro } from '../core/carteira'
import { normalizar } from '../xml/agrupar'
import type { ItemSimples } from './manual'

/**
 * O que fazer com os itens que a IA leu de uma foto/PDF de nota.
 * - Nota de venda: vira lista de produtos (preço e quantidade), para a pessoa revisar.
 * - Nota de compra: preenche o custo dos produtos que já existem, achando pelo nome.
 */

export interface ItemLido {
  descricao: string
  ncm: string | null
  quantidade: number
  valorUnitario: number
}

export function lidosParaVenda(itens: ItemLido[]): ItemSimples[] {
  return itens.map((i) => ({
    descricao: i.descricao,
    tipo: 'produto',
    precoVenda: i.valorUnitario,
    custoCompra: null,
    quantidadeMes: i.quantidade,
    ncm: i.ncm ?? undefined,
  }))
}

const PALAVRAS_VAZIAS = new Set(['COM', 'SEM', 'PARA', 'TIPO', 'UND', 'UNID', 'PCT', 'CX', 'KG', 'UN'])

function palavras(texto: string): Set<string> {
  return new Set(
    normalizar(texto)
      .replace(/[^A-Z0-9 ]/g, ' ')
      .split(' ')
      .filter((p) => p.length >= 3 && !PALAVRAS_VAZIAS.has(p)),
  )
}

/** Semelhança entre duas descrições: parte das palavras do nome menor que aparece no outro (0 a 1). */
export function semelhanca(a: string, b: string): number {
  const pa = palavras(a), pb = palavras(b)
  if (pa.size === 0 || pb.size === 0) return 0
  let comum = 0
  for (const p of pa) if (pb.has(p)) comum++
  return comum / Math.min(pa.size, pb.size)
}

export const SEMELHANCA_MINIMA = 0.6

export interface ResultadoCompra {
  alterados: ProdutoRegistro[]
  semPar: ItemLido[]
}

/** Usa uma nota de compra para preencher o custo dos produtos que já existem. */
export function aplicarCustos(itens: ItemLido[], produtos: ProdutoRegistro[]): ResultadoCompra {
  const alterados = new Map<string, ProdutoRegistro>()
  const semPar: ItemLido[] = []
  for (const item of itens) {
    let melhor: { p: ProdutoRegistro; nota: number } | null = null
    for (const p of produtos) {
      const nota = item.ncm && p.ncm === item.ncm ? 1 : semelhanca(item.descricao, p.descricao)
      if (nota >= SEMELHANCA_MINIMA && (!melhor || nota > melhor.nota)) melhor = { p, nota }
    }
    if (melhor) {
      const base = alterados.get(melhor.p.codigo) ?? melhor.p
      alterados.set(melhor.p.codigo, { ...base, custoCompra: item.valorUnitario })
    } else {
      semPar.push(item)
    }
  }
  return { alterados: [...alterados.values()], semPar }
}
