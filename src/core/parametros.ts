import type { ParametrosAno, Tratamento } from './tipos'

/**
 * Tabela de alíquotas da transição, de 2026 a 2033.
 *
 * Os anos marcados com `estimado: true` ainda não têm valor oficial: a tela
 * mostra esses números como projeção e o usuário pode trocar qualquer um deles
 * (ver `comAjustes`). Quando sair a alíquota oficial, basta atualizar esta
 * tabela; o resto do sistema não muda.
 *
 * Fontes e raciocínio de cada número: docs/REGRAS-TRIBUTARIAS.md.
 */

/** Alíquota de referência da CBS em 2027 (Resolução do Senado nº 61/2026). */
export const CBS_REFERENCIA_2027 = 0.105

/** Em 2027 e 2028 a CBS é a referência menos 0,1 ponto percentual (LC 214/2025, art. 347). */
export const REDUCAO_CBS_2027_2028 = 0.001

/** IBS de teste em 2027 e 2028: 0,05% estadual + 0,05% municipal (LC 214/2025, art. 344). */
export const IBS_TESTE = 0.001

/** Estimativa do IBS cheio após a transição (estudo metodológico do Ministério da Fazenda). */
export const IBS_CHEIO_ESTIMADO = 0.187

const CBS_2027 = CBS_REFERENCIA_2027 - REDUCAO_CBS_2027_2028

/** Quanto do IBS cheio entra em cada ano de 2029 a 2032 (o espelho da queda do ICMS/ISS). */
const PARTE_IBS: Record<number, number> = { 2029: 0.1, 2030: 0.2, 2031: 0.3, 2032: 0.4 }

export const PARAMETROS: readonly ParametrosAno[] = [
  {
    ano: 2026,
    cbs: 0.009,
    ibs: 0.001,
    fatorLegado: 1,
    pisCofinsExtinto: false,
    estimado: false,
    fonte: 'LC 214/2025: ano de teste, CBS 0,9% e IBS 0,1% compensáveis com PIS/Cofins',
  },
  {
    ano: 2027,
    cbs: CBS_2027,
    ibs: IBS_TESTE,
    fatorLegado: 1,
    pisCofinsExtinto: true,
    estimado: false,
    fonte: 'Resolução do Senado nº 61/2026 (referência 10,5%) e LC 214/2025, arts. 344 e 347',
  },
  {
    ano: 2028,
    cbs: CBS_2027,
    ibs: IBS_TESTE,
    fatorLegado: 1,
    pisCofinsExtinto: true,
    estimado: true,
    fonte: 'Projeção: repete 2027 até o TCU calcular a referência de 2028',
  },
  ...[2029, 2030, 2031, 2032].map((ano) => ({
    ano,
    cbs: CBS_REFERENCIA_2027,
    ibs: IBS_CHEIO_ESTIMADO * PARTE_IBS[ano],
    fatorLegado: 1 - PARTE_IBS[ano],
    pisCofinsExtinto: true,
    estimado: true,
    fonte: `Projeção: ICMS/ISS a ${Math.round((1 - PARTE_IBS[ano]) * 100)}% e IBS a ${Math.round(PARTE_IBS[ano] * 100)}% do estimado`,
  })),
  {
    ano: 2033,
    cbs: CBS_REFERENCIA_2027,
    ibs: IBS_CHEIO_ESTIMADO,
    fatorLegado: 0,
    pisCofinsExtinto: true,
    estimado: true,
    fonte: 'Projeção: fim da transição, ICMS e ISS extintos',
  },
]

/** Quanto da alíquota cheia cada tratamento paga. */
export const FATOR_TRATAMENTO: Record<Tratamento, number> = {
  padrao: 1,
  reducao60: 0.4,
  reducao30: 0.7,
  zero: 0,
}

export const NOME_TRATAMENTO: Record<Tratamento, string> = {
  padrao: 'Alíquota padrão',
  reducao60: 'Redução de 60%',
  reducao30: 'Redução de 30%',
  zero: 'Alíquota zero',
}

/** Busca os parâmetros de um ano. Lança erro se o ano estiver fora da transição. */
export function parametrosDoAno(ano: number, tabela: readonly ParametrosAno[] = PARAMETROS): ParametrosAno {
  const p = tabela.find((x) => x.ano === ano)
  if (!p) throw new Error(`Ano ${ano} fora da transição (2026 a 2033)`)
  return p
}

/** CBS + IBS que um tratamento paga em um ano. */
export function aliquotaNova(p: ParametrosAno, t: Tratamento): number {
  return (p.cbs + p.ibs) * FATOR_TRATAMENTO[t]
}

/**
 * Devolve uma cópia da tabela com valores trocados pelo usuário.
 * Qualquer ano ajustado passa a ser marcado como estimado (não é mais o oficial).
 */
export function comAjustes(
  ajustes: Partial<Record<number, Partial<Pick<ParametrosAno, 'cbs' | 'ibs' | 'fatorLegado'>>>>,
  tabela: readonly ParametrosAno[] = PARAMETROS,
): ParametrosAno[] {
  return tabela.map((p) => {
    const a = ajustes[p.ano]
    if (!a) return { ...p }
    return { ...p, ...a, estimado: true, fonte: `${p.fonte} (ajustado pelo usuário)` }
  })
}
