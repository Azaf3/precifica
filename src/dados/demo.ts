import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { importar, lerArquivos, type NotaResumo } from '../fluxo/importar'
import type { Repositorio, SugestaoIa } from './repositorio'

/**
 * Repositório do modo demonstração: dados fictícios, guardados só neste
 * navegador. Serve para qualquer pessoa ver o sistema funcionando sem criar
 * conta (inclusive recrutadores, pelo portfólio).
 */

const CHAVE = 'precifica-demo-v1'

// Os XMLs de exemplo entram no build como texto.
const XMLS = import.meta.glob('../../exemplos/*.xml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const EMPRESA_DEMO: EmpresaRegistro = {
  id: 'demo',
  nome: 'Mercearia Exemplo',
  cnpj: '11222333000181',
  regime: 'presumido',
  aliquotaDas: 0.06,
}

/**
 * Na demonstração a IA não é chamada (precisaria de login). Estas são
 * respostas de exemplo para os produtos sem regra por NCM, e a tela avisa isso.
 */
const SUGESTOES_EXEMPLO: Record<string, Omit<SugestaoIa, 'id'>> = {
  BIS4: { tratamento: 'padrao', confianca: 0.6, justificativa: 'Biscoito recheado não aparece na cesta básica; confira se entra na lista de alimentos com redução de 60%' },
  IOG1: { tratamento: 'reducao60', confianca: 0.55, justificativa: 'Iogurte pode estar entre os alimentos com redução de 60% (Anexo VII); confirme o tipo' },
  SAB1: { tratamento: 'padrao', confianca: 0.7, justificativa: 'Sabão em pó é limpeza doméstica, fora da lista de higiene com redução' },
}

interface Estado {
  empresa: EmpresaRegistro
  produtos: ProdutoRegistro[]
  chaves: string[]
}

function inicial(): Estado {
  const arquivos = Object.entries(XMLS).map(([nome, texto]) => ({ nome: nome.split('/').pop()!, texto }))
  const leitura = lerArquivos(arquivos, EMPRESA_DEMO)
  let n = 0
  const r = importar(leitura, [], EMPRESA_DEMO, new Set(), () => `demo-${++n}`)
  return { empresa: EMPRESA_DEMO, produtos: r.produtos, chaves: leitura.notas.map((x) => x.chave) }
}

function carregar(): Estado {
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo) return JSON.parse(salvo) as Estado
  } catch {
    /* navegador sem localStorage: segue só em memória */
  }
  return inicial()
}

export function recomecarDemo() {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    /* sem localStorage */
  }
}

export function repositorioDemo(): Repositorio {
  let estado = carregar()
  const salvar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado))
    } catch {
      /* cheio ou bloqueado: a demonstração continua em memória */
    }
  }
  const espera = () => new Promise((r) => setTimeout(r, 250)) // simula a rede para a tela mostrar os estados de carregamento

  return {
    modo: 'demo',
    async listarEmpresas() {
      return [estado.empresa]
    },
    async criarEmpresa() {
      throw new Error('Na demonstração existe só a empresa de exemplo')
    },
    async atualizarEmpresa(e) {
      estado = { ...estado, empresa: { ...e, id: 'demo', cnpj: EMPRESA_DEMO.cnpj } }
      salvar()
    },
    async listarProdutos() {
      return estado.produtos
    },
    async salvarProdutos(_id, produtos) {
      const mapa = new Map(estado.produtos.map((p) => [p.codigo, p]))
      for (const p of produtos) mapa.set(p.codigo, p)
      estado = { ...estado, produtos: [...mapa.values()] }
      salvar()
    },
    async chavesImportadas() {
      return new Set(estado.chaves)
    },
    async registrarNotas(_id, notas: NotaResumo[]) {
      estado = { ...estado, chaves: [...new Set([...estado.chaves, ...notas.map((n) => n.chave)])] }
      salvar()
    },
    async lerNotaPorImagem() {
      await new Promise((r) => setTimeout(r, 1200))
      // Na demonstração a IA não é chamada: devolve a leitura de um cupom de exemplo.
      return {
        itens: [
          { descricao: 'PAO FRANCES KG', ncm: '19059090', quantidade: 2.5, valorUnitario: 18.9 },
          { descricao: 'LEITE INTEGRAL 1L', ncm: '04012010', quantidade: 6, valorUnitario: 5.49 },
          { descricao: 'CAFE TORRADO MOIDO 500G', ncm: '09012100', quantidade: 1, valorUnitario: 19.9 },
        ],
        problema: null,
      }
    },
    async classificarComIa(produtos) {
      await espera()
      return produtos.flatMap((p) => {
        const codigo = estado.produtos.find((x) => x.id === p.id)?.codigo ?? ''
        const s = SUGESTOES_EXEMPLO[codigo]
        return s ? [{ id: p.id, ...s }] : []
      })
    },
  }
}
