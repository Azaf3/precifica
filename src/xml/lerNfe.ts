import { XMLParser } from 'fast-xml-parser'

/**
 * Leitor de NF-e (modelo 55) e NFC-e (modelo 65) em XML.
 *
 * Roda inteiro no navegador: o arquivo nunca é enviado a um servidor. Só os
 * dados que o usuário confirmar (descrição, NCM e valores dos produtos) vão
 * para o banco e para a classificação por IA.
 *
 * Layout de referência: Manual de Orientação do Contribuinte da NF-e (MOC).
 */

export interface ValorTributo {
  /** Alíquota em fração (18% = 0.18). 0 quando não há o tributo. */
  aliquota: number
  /** Valor do tributo no item, em reais. */
  valor: number
}

export interface ItemNota {
  numero: number
  codigo: string
  descricao: string
  ncm: string
  cfop: string
  unidade: string
  quantidade: number
  valorUnitario: number
  valorTotal: number
  icms: ValorTributo
  pis: ValorTributo
  cofins: ValorTributo
  /** Código de situação do Simples (CSOSN), quando o emitente é do Simples. */
  csosn?: string
}

export interface Pessoa {
  documento: string
  nome: string
  tipo: 'PJ' | 'PF' | 'desconhecido'
}

export interface NotaFiscal {
  chave: string
  numero: string
  modelo: string
  emissao: string
  /** tpNF do XML: como o emitente registrou a nota. */
  tipoEmitente: 'entrada' | 'saida'
  emitente: Pessoa & { simples: boolean }
  destinatario: Pessoa
  itens: ItemNota[]
  valorTotal: number
}

export interface LeituraNfe {
  nota: NotaFiscal
  /** Problemas que não impedem a leitura, para mostrar na revisão. */
  avisos: string[]
}

/** Erro de arquivo que não pôde ser lido, com mensagem pronta para a tela. */
export class ErroLeituraNfe extends Error {}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  parseTagValue: false, // mantém zeros à esquerda (NCM, CFOP, CNPJ)
  isArray: (nome) => nome === 'det',
})

type No = Record<string, unknown>

function txt(no: unknown, campo: string): string {
  if (!no || typeof no !== 'object') return ''
  const v = (no as No)[campo]
  return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
}

function num(no: unknown, campo: string): number {
  const v = txt(no, campo)
  if (!v) return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** Os grupos de imposto têm um filho variável (ICMS00, ICMS20, ICMSSN102...). Pega o primeiro. */
function filhoUnico(no: unknown): No | undefined {
  if (!no || typeof no !== 'object') return undefined
  const v = Object.values(no as No)[0]
  return v && typeof v === 'object' ? (v as No) : undefined
}

function tributo(grupo: unknown, campoP: string, campoV: string, valorItem: number): ValorTributo {
  const g = filhoUnico(grupo)
  if (!g) return { aliquota: 0, valor: 0 }
  const valor = num(g, campoV)
  const pct = num(g, campoP)
  const aliquota = pct > 0 ? pct / 100 : valorItem > 0 ? valor / valorItem : 0
  return { aliquota, valor }
}

function pessoa(no: unknown): Pessoa {
  const cnpj = txt(no, 'CNPJ')
  const cpf = txt(no, 'CPF')
  return {
    documento: cnpj || cpf,
    nome: txt(no, 'xNome'),
    tipo: cnpj ? 'PJ' : cpf ? 'PF' : 'desconhecido',
  }
}

/** Lê o texto de um XML de NF-e e devolve a nota estruturada. */
export function lerNfe(xml: string): LeituraNfe {
  if (!xml.trim().startsWith('<')) throw new ErroLeituraNfe('O arquivo não parece ser um XML')

  let doc: No
  try {
    doc = parser.parse(xml) as No
  } catch {
    throw new ErroLeituraNfe('XML com erro de formatação, não foi possível ler')
  }

  const nfe = ((doc.nfeProc as No | undefined)?.NFe ?? doc.NFe) as No | undefined
  const inf = nfe?.infNFe as No | undefined
  if (!inf) throw new ErroLeituraNfe('O XML não é de uma NF-e ou NFC-e (falta o grupo infNFe)')

  const avisos: string[] = []
  const ide = inf.ide as No
  const emit = inf.emit as No
  const dets = (inf.det as No[] | undefined) ?? []
  if (dets.length === 0) throw new ErroLeituraNfe('A nota não tem nenhum item')

  const itens: ItemNota[] = dets.map((det, i) => {
    const prod = det.prod as No
    const imp = (det.imposto ?? {}) as No
    const valorTotal = num(prod, 'vProd')
    const icmsNo = filhoUnico(imp.ICMS)
    const numero = Number(det['@nItem'] ?? i + 1)
    const ncm = txt(prod, 'NCM')
    if (!/^\d{8}$/.test(ncm)) avisos.push(`Item ${numero}: NCM "${ncm || 'vazio'}" fora do padrão de 8 dígitos`)
    return {
      numero,
      codigo: txt(prod, 'cProd'),
      descricao: txt(prod, 'xProd'),
      ncm,
      cfop: txt(prod, 'CFOP'),
      unidade: txt(prod, 'uCom'),
      quantidade: num(prod, 'qCom'),
      valorUnitario: num(prod, 'vUnCom'),
      valorTotal,
      icms: tributo(imp.ICMS, 'pICMS', 'vICMS', valorTotal),
      pis: tributo(imp.PIS, 'pPIS', 'vPIS', valorTotal),
      cofins: tributo(imp.COFINS, 'pCOFINS', 'vCOFINS', valorTotal),
      csosn: txt(icmsNo, 'CSOSN') || undefined,
    }
  })

  const chave = String(inf['@Id'] ?? '').replace(/^NFe/, '')
  if (!/^\d{44}$/.test(chave)) avisos.push('Chave de acesso fora do padrão de 44 dígitos')

  const total = (inf.total as No | undefined)?.ICMSTot
  return {
    nota: {
      chave,
      numero: txt(ide, 'nNF'),
      modelo: txt(ide, 'mod'),
      emissao: txt(ide, 'dhEmi') || txt(ide, 'dEmi'),
      tipoEmitente: txt(ide, 'tpNF') === '0' ? 'entrada' : 'saida',
      emitente: { ...pessoa(emit), simples: ['1', '2', '4'].includes(txt(emit, 'CRT')) },
      destinatario: pessoa(inf.dest),
      itens,
      valorTotal: num(total, 'vNF') || itens.reduce((s, it) => s + it.valorTotal, 0),
    },
    avisos,
  }
}

/** Só os dígitos de um CNPJ/CPF. */
export function soDigitos(doc: string): string {
  return doc.replace(/\D/g, '')
}

/**
 * Do ponto de vista da empresa, a nota é uma venda (ela emitiu) ou uma compra
 * (ela é a destinatária). Notas que não envolvem o CNPJ dela viram "outra".
 */
export function direcao(nota: NotaFiscal, cnpjEmpresa: string): 'venda' | 'compra' | 'outra' {
  const alvo = soDigitos(cnpjEmpresa)
  if (soDigitos(nota.emitente.documento) === alvo) return 'venda'
  if (soDigitos(nota.destinatario.documento) === alvo) return 'compra'
  return 'outra'
}
