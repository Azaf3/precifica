import type { Tratamento } from '../core/tipos'

/**
 * Primeira camada da classificação: regras por início do NCM, sem IA.
 *
 * Cobrem os casos mais comuns de alimentos da cesta básica (Anexo I da
 * LC 214/2025) e de hortícolas, frutas e ovos (Anexo XV). Cada regra devolve
 * uma SUGESTÃO com confiança menor que 1, porque os anexos às vezes pegam só
 * parte de um código (ex.: só um tipo de queijo). O usuário confirma na tela.
 *
 * O que não bater aqui vai para a IA (supabase/functions/classificar).
 */

export interface Sugestao {
  tratamento: Tratamento
  /** 0 a 1. Regras ficam entre 0.6 e 0.85; só a revisão humana chega a 1. */
  confianca: number
  justificativa: string
  origem: 'regra' | 'ia' | 'manual'
}

interface Regra {
  prefixos: string[]
  tratamento: Tratamento
  confianca: number
  justificativa: string
}

const REGRAS: Regra[] = [
  { prefixos: ['1006'], tratamento: 'zero', confianca: 0.85, justificativa: 'Arroz: cesta básica nacional (Anexo I)' },
  { prefixos: ['071333', '071331', '071332', '071335', '071339'], tratamento: 'zero', confianca: 0.85, justificativa: 'Feijões: cesta básica nacional (Anexo I)' },
  { prefixos: ['0901', '210111'], tratamento: 'zero', confianca: 0.8, justificativa: 'Café torrado/moído e extratos de café: cesta básica (Anexo I)' },
  { prefixos: ['0401', '0402'], tratamento: 'zero', confianca: 0.75, justificativa: 'Leite e leite em pó: cesta básica (Anexo I), confira o tipo' },
  { prefixos: ['0201', '0202', '0203', '0204', '0207'], tratamento: 'zero', confianca: 0.8, justificativa: 'Carnes bovina, suína, ovina e de aves: cesta básica (Anexo I)' },
  { prefixos: ['1101', '110620', '1102'], tratamento: 'zero', confianca: 0.8, justificativa: 'Farinhas de trigo, mandioca e milho: cesta básica (Anexo I)' },
  { prefixos: ['1701'], tratamento: 'zero', confianca: 0.75, justificativa: 'Açúcar: cesta básica (Anexo I), confira o tipo' },
  { prefixos: ['190211', '190219'], tratamento: 'zero', confianca: 0.75, justificativa: 'Massas alimentícias não recheadas: cesta básica (Anexo I)' },
  { prefixos: ['0405'], tratamento: 'zero', confianca: 0.7, justificativa: 'Manteiga: cesta básica (Anexo I), confira o tipo' },
  { prefixos: ['0407'], tratamento: 'zero', confianca: 0.8, justificativa: 'Ovos: alíquota zero (Anexo XV)' },
  { prefixos: ['0701', '0702', '0703', '0704', '0705', '0706', '0707', '0708', '0709'], tratamento: 'zero', confianca: 0.75, justificativa: 'Hortícolas frescos: alíquota zero (Anexo XV)' },
  { prefixos: ['0803', '0804', '0805', '0806', '0807', '0808', '0809', '0810'], tratamento: 'zero', confianca: 0.7, justificativa: 'Frutas frescas: alíquota zero (Anexo XV)' },
  { prefixos: ['190531', '190532'], tratamento: 'padrao', confianca: 0.85, justificativa: 'Biscoitos, bolachas e waffles: fora dos anexos de redução, alíquota padrão' },
  { prefixos: ['040320', '040390'], tratamento: 'reducao60', confianca: 0.8, justificativa: 'Iogurte e leite fermentado: redução de 60% (Anexo VII, item 2)' },
  { prefixos: ['22029900'], tratamento: 'reducao60', confianca: 0.55, justificativa: 'Bebida láctea pode ter redução de 60% (Anexo VII); refrigerante e suco ficam na padrão. Confira' },
  { prefixos: ['3004'], tratamento: 'reducao60', confianca: 0.6, justificativa: 'Medicamentos: redução de 60% ou zero conforme a lista; confira' },
  { prefixos: ['2202', '2203', '2204', '2208', '2402', '2403'], tratamento: 'padrao', confianca: 0.7, justificativa: 'Bebidas e fumo: alíquota padrão (podem ter Imposto Seletivo)' },
  { prefixos: ['3401', '3402', '3305', '3306'], tratamento: 'padrao', confianca: 0.65, justificativa: 'Limpeza e higiene: alíquota padrão, salvo itens da lista de higiene; confira' },
]

/** Sugere o tratamento pelo NCM. Devolve null quando nenhuma regra se aplica. */
export function sugerirPorNcm(ncm: string): Sugestao | null {
  const limpo = ncm.replace(/\D/g, '')
  // A regra com o prefixo mais longo ganha (a mais específica).
  let melhor: { regra: Regra; tamanho: number } | null = null
  for (const regra of REGRAS) {
    for (const p of regra.prefixos) {
      if (limpo.startsWith(p) && (!melhor || p.length > melhor.tamanho)) melhor = { regra, tamanho: p.length }
    }
  }
  if (!melhor) return null
  const { tratamento, confianca, justificativa } = melhor.regra
  return { tratamento, confianca, justificativa, origem: 'regra' }
}

/** Abaixo disso a tela destaca o produto para revisão. */
export const CONFIANCA_MINIMA = 0.8

/**
 * Um produto precisa de revisão humana quando ainda não foi marcado como revisado e:
 * - a sugestão veio da IA (sempre, qualquer que seja a confiança), ou
 * - a regra por NCM tem confiança baixa, ou
 * - falta o custo de compra.
 */
export function precisaRevisar(p: { revisado: boolean; origem: Sugestao['origem']; confianca: number; custoCompra: number | null }): boolean {
  if (p.revisado) return false
  return p.origem === 'ia' || p.confianca < CONFIANCA_MINIMA || p.custoCompra === null
}
