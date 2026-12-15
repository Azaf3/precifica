import { sugerirPorNcm } from '../classificacao/regrasNcm'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { lerPct, lerReais } from '../core/formatar'
import type { Regime, TributosAtuais } from '../core/tipos'
import { normalizar } from '../xml/agrupar'

/**
 * Entrada sem nota fiscal: produtos digitados na tela ou vindos de uma planilha.
 *
 * Quem não tem XML também não sabe as alíquotas de hoje. Por isso usamos valores
 * típicos do regime (abaixo), mostrados na tela e no relatório como premissa.
 * A pessoa pode informar o ICMS/ISS do produto, se souber.
 */

export type TipoItem = 'produto' | 'servico'

export interface ItemSimples {
  descricao: string
  tipo: TipoItem
  precoVenda: number
  custoCompra: number | null
  quantidadeMes: number
  ncm?: string
  /** ICMS (produto) ou ISS (serviço) em fração. Sem valor, usa o padrão. */
  icmsIss?: number
  /** Fração das vendas para empresas (0 a 1). Sem valor, considera 0. */
  paraEmpresas?: number
}

/** ICMS típico de produto e ISS típico de serviço, usados quando a pessoa não informa. */
export const ICMS_PADRAO = 0.18
export const ISS_PADRAO = 0.05

/** PIS e Cofins de hoje por regime (o Simples recolhe dentro do DAS). */
const PIS_COFINS: Record<Regime, { pis: number; cofins: number }> = {
  simples: { pis: 0, cofins: 0 },
  presumido: { pis: 0.0065, cofins: 0.03 },
  real: { pis: 0.0165, cofins: 0.076 },
}

/** Fornecedor típico: Lucro Presumido (PIS/Cofins cumulativos de 3,65%). */
const PIS_COFINS_FORNECEDOR = { pis: 0.0065, cofins: 0.03 }

export function tributosPadrao(regime: Regime, item: Pick<ItemSimples, 'tipo' | 'icmsIss'>): { venda: TributosAtuais; compra: TributosAtuais } {
  const icms = item.icmsIss ?? (item.tipo === 'produto' ? ICMS_PADRAO : ISS_PADRAO)
  const icmsVenda = regime === 'simples' ? 0 : icms
  return {
    venda: { icms: icmsVenda, ...PIS_COFINS[regime] },
    // serviço normalmente não compra mercadoria com ICMS para revender
    compra: item.tipo === 'produto' ? { icms, ...PIS_COFINS_FORNECEDOR } : { icms: 0, pis: 0, cofins: 0 },
  }
}

/** Código estável a partir do nome, para a mesma descrição virar o mesmo produto. */
export function codigoManual(descricao: string): string {
  return 'MAN-' + normalizar(descricao).replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
}

export class ItemInvalido extends Error {}

export function validarItem(i: ItemSimples): void {
  if (normalizar(i.descricao).length < 2) throw new ItemInvalido('Informe o nome do produto ou serviço')
  if (!(i.precoVenda > 0)) throw new ItemInvalido('O preço de venda precisa ser maior que zero')
  if (i.custoCompra !== null && !(i.custoCompra >= 0)) throw new ItemInvalido('O custo não pode ser negativo')
  if (!(i.quantidadeMes > 0)) throw new ItemInvalido('Informe quantas unidades vende por mês (maior que zero)')
  if (i.icmsIss !== undefined && !(i.icmsIss >= 0 && i.icmsIss < 0.5)) throw new ItemInvalido('ICMS/ISS precisa estar entre 0% e 50%')
}

export function itemParaProduto(i: ItemSimples, empresa: EmpresaRegistro, novoId: () => string): ProdutoRegistro {
  validarItem(i)
  const ncm = (i.ncm ?? '').replace(/\D/g, '')
  const s = ncm ? sugerirPorNcm(ncm) : null
  const t = tributosPadrao(empresa.regime, i)
  return {
    id: novoId(),
    codigo: codigoManual(i.descricao),
    descricao: i.descricao.trim(),
    ncm,
    unidade: 'UN',
    precoVenda: i.precoVenda,
    custoCompra: i.custoCompra,
    quantidadeVendida: i.quantidadeMes,
    tributosVenda: t.venda,
    tributosCompra: t.compra,
    paraEmpresas: Math.min(1, Math.max(0, i.paraEmpresas ?? 0)),
    deFornecedorSimples: 0,
    tratamentoVenda: s?.tratamento ?? (i.tipo === 'servico' ? 'padrao' : 'padrao'),
    tratamentoCompra: s?.tratamento ?? 'padrao',
    confianca: s?.confianca ?? 0,
    justificativa: s?.justificativa ?? 'Sem NCM: use a IA para sugerir pela descrição ou escolha manualmente',
    origem: 'regra',
    revisado: false,
  }
}

// ---------------- Planilha ----------------

/** Separa um CSV em linhas e colunas. Aceita ; ou , como separador e campos entre aspas. */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, '')
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? ''
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let campo = '', linha: string[] = [], aspas = false
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i]
    if (aspas) {
      if (c === '"' && limpo[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') aspas = false
      else campo += c
    } else if (c === '"') aspas = true
    else if (c === sep) { linha.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpo[i + 1] === '\n') i++
      linha.push(campo); linhas.push(linha); linha = []; campo = ''
    } else campo += c
  }
  if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha) }
  return linhas.filter((l) => l.some((c) => c.trim() !== ''))
}

/** Nomes de coluna aceitos (sem acento e sem diferença de maiúsculas). */
const COLUNAS: Record<keyof Omit<ItemSimples, 'paraEmpresas'> | 'paraEmpresas', string[]> = {
  descricao: ['produto', 'produto ou servico', 'descricao', 'nome', 'item', 'servico'],
  tipo: ['tipo'],
  precoVenda: ['preco de venda', 'preco', 'preco venda', 'valor de venda', 'valor'],
  custoCompra: ['custo', 'custo de compra', 'custo unitario', 'preco de compra'],
  quantidadeMes: ['quantidade por mes', 'vendas por mes', 'quantidade', 'qtd', 'qtde', 'quantidade mes'],
  ncm: ['ncm'],
  icmsIss: ['icms ou iss', 'icms', 'iss', 'aliquota', 'icms/iss'],
  paraEmpresas: ['vendas para empresas', 'para empresas', 'b2b'],
}

function chaveColuna(nome: string): keyof typeof COLUNAS | null {
  const n = normalizar(nome).toLowerCase().replace(/[%()_]/g, ' ').replace(/\s+/g, ' ').trim()
  for (const [chave, apelidos] of Object.entries(COLUNAS)) {
    if (apelidos.includes(n)) return chave as keyof typeof COLUNAS
  }
  return null
}

function numero(v: unknown): number {
  if (typeof v === 'number') return v
  return lerReais(String(v ?? '').trim())
}
function percentual(v: unknown): number | undefined {
  if (v === null || v === undefined || String(v).trim() === '') return undefined
  if (typeof v === 'number') return v > 1 ? v / 100 : v
  return lerPct(String(v))
}

export interface ResultadoPlanilha {
  itens: ItemSimples[]
  erros: { linha: number; motivo: string }[]
  colunasFaltando: string[]
}

/** Converte as linhas de uma planilha (a primeira é o cabeçalho) em itens. */
export function lerPlanilha(linhas: unknown[][]): ResultadoPlanilha {
  if (linhas.length === 0) return { itens: [], erros: [], colunasFaltando: ['produto', 'preço de venda', 'quantidade por mês'] }
  const mapa = new Map<keyof typeof COLUNAS, number>()
  linhas[0].forEach((nome, i) => {
    const k = chaveColuna(String(nome ?? ''))
    if (k && !mapa.has(k)) mapa.set(k, i)
  })
  const obrigatorias: [keyof typeof COLUNAS, string][] = [['descricao', 'produto'], ['precoVenda', 'preço de venda'], ['quantidadeMes', 'quantidade por mês']]
  const colunasFaltando = obrigatorias.filter(([k]) => !mapa.has(k)).map(([, n]) => n)
  if (colunasFaltando.length) return { itens: [], erros: [], colunasFaltando }

  const itens: ItemSimples[] = []
  const erros: ResultadoPlanilha['erros'] = []
  linhas.slice(1).forEach((l, idx) => {
    const val = (k: keyof typeof COLUNAS) => (mapa.has(k) ? l[mapa.get(k)!] : undefined)
    const tipoTxt = normalizar(String(val('tipo') ?? 'produto')).toLowerCase()
    const custo = val('custoCompra')
    const item: ItemSimples = {
      descricao: String(val('descricao') ?? '').trim(),
      tipo: tipoTxt.startsWith('serv') ? 'servico' : 'produto',
      precoVenda: numero(val('precoVenda')),
      custoCompra: custo === undefined || String(custo).trim() === '' ? null : numero(custo),
      quantidadeMes: numero(val('quantidadeMes')),
      ncm: val('ncm') ? String(val('ncm')) : undefined,
      icmsIss: percentual(val('icmsIss')),
      paraEmpresas: percentual(val('paraEmpresas')),
    }
    try {
      validarItem(item)
      itens.push(item)
    } catch (e) {
      erros.push({ linha: idx + 2, motivo: e instanceof ItemInvalido ? e.message : 'Linha inválida' })
    }
  })
  return { itens, erros, colunasFaltando: [] }
}

/** Modelo de planilha para baixar, com exemplos. Separador ";" (abre direto no Excel em português). */
export function modeloCsv(): string {
  return [
    'Produto;Tipo;Preço de venda;Custo;Quantidade por mês;NCM;ICMS ou ISS (%);Vendas para empresas (%)',
    'Arroz tipo 1 5kg;produto;28,90;21,50;120;10063021;7;10',
    'Refrigerante 2L;produto;9,99;6,40;300;22021000;20;0',
    'Corte de cabelo;serviço;45,00;8,00;160;;5;0',
  ].join('\r\n')
}
