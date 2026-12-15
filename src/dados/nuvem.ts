import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import type { ItemLido } from '../fluxo/foto'
import type { NotaResumo } from '../fluxo/importar'
import {
  ErroDados,
  linhaParaEmpresa,
  linhaParaProduto,
  produtoParaLinha,
  type LinhaEmpresa,
  type LinhaProduto,
  type Repositorio,
  type SugestaoIa,
} from './repositorio'

/**
 * Repositório do modo logado, sobre o Supabase.
 * A segurança de verdade está nas políticas RLS do banco (supabase/migrations):
 * mesmo que alguém altere este código no navegador, só enxerga o que é seu.
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** null quando o .env não foi configurado: o app funciona só no modo demonstração. */
export const supabase: SupabaseClient | null =
  url && chave
    ? createClient(url, chave, {
        // Chave própria: vários sites no mesmo domínio usam este projeto Supabase,
        // e com a chave padrão o login de um derrubaria o do outro.
        auth: { storageKey: 'precifica-auth', persistSession: true },
      })
    : null

/** Lê um arquivo como base64 puro (sem o prefixo data:). */
function paraBase64(arquivo: File): Promise<string> {
  return new Promise((ok, erro) => {
    const leitor = new FileReader()
    leitor.onload = () => ok(String(leitor.result).split(',')[1] ?? '')
    leitor.onerror = () => erro(new ErroDados('Não foi possível abrir o arquivo'))
    leitor.readAsDataURL(arquivo)
  })
}

async function mensagemDaFuncao(error: unknown, padrao: string): Promise<string> {
  const corpo = await (error as { context?: Response }).context?.json?.().catch(() => null)
  return corpo?.erro ?? padrao
}

function falhou(acao: string, erro: { message?: string } | null): never {
  console.error(acao, erro)
  throw new ErroDados(`Não foi possível ${acao}. Verifique a conexão e tente de novo.`)
}

export function repositorioNuvem(sb: SupabaseClient): Repositorio {
  return {
    modo: 'nuvem',

    async listarEmpresas() {
      const { data, error } = await sb.from('precifica_empresas').select('id,nome,cnpj,regime,aliquota_das').order('nome')
      if (error) falhou('carregar as empresas', error)
      return (data as LinhaEmpresa[]).map(linhaParaEmpresa)
    },

    async criarEmpresa(d) {
      const { data, error } = await sb
        .from('precifica_empresas')
        .insert({ nome: d.nome, cnpj: d.cnpj, regime: d.regime, aliquota_das: d.aliquotaDas })
        .select('id,nome,cnpj,regime,aliquota_das')
        .single()
      if (error) falhou('criar a empresa', error)
      return linhaParaEmpresa(data as LinhaEmpresa)
    },

    async atualizarEmpresa(e: EmpresaRegistro) {
      const { error } = await sb
        .from('precifica_empresas')
        .update({ nome: e.nome, regime: e.regime, aliquota_das: e.aliquotaDas })
        .eq('id', e.id)
      if (error) falhou('salvar a empresa', error)
    },

    async listarProdutos(empresaId) {
      const { data, error } = await sb.from('precifica_produtos').select('*').eq('empresa_id', empresaId).order('descricao')
      if (error) falhou('carregar os produtos', error)
      return (data as LinhaProduto[]).map(linhaParaProduto)
    },

    async salvarProdutos(empresaId, produtos: ProdutoRegistro[]) {
      if (produtos.length === 0) return
      const { error } = await sb
        .from('precifica_produtos')
        .upsert(produtos.map((p) => produtoParaLinha(empresaId, p)), { onConflict: 'empresa_id,codigo' })
      if (error) falhou('salvar os produtos', error)
    },

    async chavesImportadas(empresaId) {
      const { data, error } = await sb.from('precifica_notas').select('chave').eq('empresa_id', empresaId)
      if (error) falhou('conferir as notas já importadas', error)
      return new Set((data as { chave: string }[]).map((x) => x.chave))
    },

    async registrarNotas(empresaId, notas: NotaResumo[]) {
      const validas = notas.filter((n) => /^\d{44}$/.test(n.chave))
      if (validas.length === 0) return
      const { error } = await sb.from('precifica_notas').upsert(
        validas.map((n) => ({
          empresa_id: empresaId,
          chave: n.chave,
          numero: n.numero,
          emissao: n.emissao || null,
          direcao: n.direcao,
          valor_total: Math.round(n.valorTotal * 100) / 100,
        })),
        { onConflict: 'empresa_id,chave', ignoreDuplicates: true },
      )
      if (error) falhou('registrar as notas', error)
    },

    async classificarComIa(produtos) {
      const { data, error } = await sb.functions.invoke('precifica-classificar', {
        body: { produtos: produtos.map((p) => ({ id: p.id, ncm: p.ncm, descricao: p.descricao })) },
      })
      if (error) throw new ErroDados(await mensagemDaFuncao(error, 'A classificação por IA não respondeu. Tente de novo.'))
      return (data as { sugestoes: SugestaoIa[] }).sugestoes
    },

    async lerNotaPorImagem(arquivo) {
      const { data, error } = await sb.functions.invoke('precifica-ler-nota', {
        body: { arquivo: await paraBase64(arquivo), tipo: arquivo.type },
      })
      if (error) throw new ErroDados(await mensagemDaFuncao(error, 'A IA não conseguiu ler este arquivo. Tente de novo.'))
      return data as { itens: ItemLido[]; problema: string | null }
    },
  }
}
