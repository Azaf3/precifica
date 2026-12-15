import { useCallback, useEffect, useState } from 'react'
import { precisaRevisar } from '../classificacao/regrasNcm'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { mascararCnpj } from '../core/cnpj'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { NOME_REGIME } from './nomes'
import { ConfigEmpresa } from './ConfigEmpresa'
import { Notas } from './Notas'
import { Produtos } from './Produtos'
import { Projecao } from './Projecao'
import { Relatorio } from './Relatorio'
import { SimplesView } from './SimplesView'
import { Aviso, Carregando } from './comum'
import { useEfeitos } from './efeitos'
import { CampoDeFluxo } from './CampoDeFluxo'

/**
 * Painel de uma empresa: menu lateral e a seção aberta.
 * Guarda a lista de produtos e repassa para as seções; toda alteração
 * passa por `salvar`, que atualiza a tela e o repositório juntos.
 */

type Secao = 'notas' | 'produtos' | 'projecao' | 'simples' | 'relatorio' | 'empresa'

const MENU: [Secao, string][] = [
  ['notas', 'Notas fiscais'],
  ['produtos', 'Produtos'],
  ['projecao', 'Preços até 2033'],
  ['simples', 'Simples: puro ou híbrido'],
  ['relatorio', 'Relatório'],
  ['empresa', 'Empresa'],
]

interface Props {
  repo: Repositorio
  empresa: EmpresaRegistro
  aoTrocarEmpresa?: () => void
  aoAtualizarEmpresa: (e: EmpresaRegistro) => void
}

export function Painel({ repo, empresa, aoTrocarEmpresa, aoAtualizarEmpresa }: Props) {
  const [produtos, setProdutos] = useState<ProdutoRegistro[] | null>(null)
  const [secao, setSecao] = useState<Secao>('projecao')
  const [erro, setErro] = useState('')
  useEfeitos(secao)

  useEffect(() => {
    repo.listarProdutos(empresa.id)
      .then((lista) => {
        setProdutos(lista)
        if (lista.length === 0) setSecao('notas')
      })
      .catch((e) => setErro(e instanceof ErroDados ? e.message : 'Não foi possível carregar os produtos.'))
  }, [repo, empresa.id])

  /** Atualiza na tela na hora e grava em seguida; se gravar falhar, avisa. */
  const salvar = useCallback(
    async (alterados: ProdutoRegistro[]) => {
      setProdutos((atual) => {
        const mapa = new Map((atual ?? []).map((p) => [p.codigo, p]))
        for (const p of alterados) mapa.set(p.codigo, p)
        return [...mapa.values()].sort((a, b) => a.descricao.localeCompare(b.descricao))
      })
      try {
        await repo.salvarProdutos(empresa.id, alterados)
        setErro('')
      } catch (e) {
        setErro(e instanceof ErroDados ? e.message : 'Não foi possível salvar. Suas últimas alterações podem não ter sido gravadas.')
      }
    },
    [repo, empresa.id],
  )

  const pendentes = (produtos ?? []).filter(precisaRevisar).length

  return (
    <div className="app">
      <CampoDeFluxo intensidade={0.4} />
      <nav className="lateral" aria-label="Seções">
        <div className="empresa-atual">
          <span className="avatar" aria-hidden="true">{empresa.nome.trim().slice(0, 1).toUpperCase()}</span>
          <strong>{empresa.nome}</strong>
          <span className="pequeno suave num">{mascararCnpj(empresa.cnpj)}</span>
          <span className="pequeno suave">{NOME_REGIME[empresa.regime]}</span>
          {aoTrocarEmpresa && (
            <a href="#app" className="pequeno" onClick={(e) => { e.preventDefault(); aoTrocarEmpresa() }}>Trocar de empresa</a>
          )}
        </div>
        <div className="menu">
          {MENU.map(([id, nome]) => (
            <button key={id} aria-current={secao === id ? 'page' : undefined} onClick={() => setSecao(id)}>
              {nome}
              {id === 'produtos' && pendentes > 0 && <span className="contador" title="Produtos para revisar">{pendentes}</span>}
            </button>
          ))}
        </div>
        {repo.modo === 'demo' && (
          <p className="pequeno suave" style={{ padding: '0 8px' }}>
            Demonstração com dados fictícios. O que você mudar fica só neste navegador.
          </p>
        )}
      </nav>

      <main className="conteudo">
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        {!produtos ? (
          <Carregando texto="Carregando produtos..." />
        ) : secao === 'notas' ? (
          <Notas repo={repo} empresa={empresa} produtos={produtos} aoImportar={async (lista) => { await salvar(lista); }} aoVerProdutos={() => setSecao('produtos')} />
        ) : secao === 'produtos' ? (
          <Produtos repo={repo} produtos={produtos} salvar={salvar} aoImportar={() => setSecao('notas')} />
        ) : secao === 'projecao' ? (
          <Projecao empresa={empresa} produtos={produtos} irPara={setSecao} />
        ) : secao === 'simples' ? (
          <SimplesView empresa={empresa} produtos={produtos} irPara={setSecao} />
        ) : secao === 'relatorio' ? (
          <Relatorio empresa={empresa} produtos={produtos} />
        ) : (
          <ConfigEmpresa repo={repo} empresa={empresa} aoSalvar={aoAtualizarEmpresa} />
        )}
      </main>
    </div>
  )
}

export type { Secao }
