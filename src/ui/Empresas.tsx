import { useEffect, useState, type FormEvent } from 'react'
import type { EmpresaRegistro } from '../core/carteira'
import { cnpjValido, limparCnpj, mascararCnpj } from '../core/cnpj'
import { lerPct } from '../core/formatar'
import type { Regime } from '../core/tipos'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { Painel } from './Painel'
import { NOME_REGIME } from './nomes'
import { Logo } from './Logo'
import { BotaoTema } from './Tema'
import { Aviso, Campo, Carregando } from './comum'

/**
 * Escolha da empresa (um contador pode ter várias) e cadastro de uma nova.
 * Com uma empresa só, já abre direto o painel dela.
 */


interface Props {
  repo: Repositorio
  rotuloUsuario: string
  aoSair: () => void
  /** Volta para a página inicial sem sair da conta. */
  aoInicio: () => void
}

export function Empresas({ repo, rotuloUsuario, aoSair, aoInicio }: Props) {
  const [lista, setLista] = useState<EmpresaRegistro[] | null>(null)
  const [atual, setAtual] = useState<EmpresaRegistro | null>(null)
  const [erro, setErro] = useState('')
  const [criando, setCriando] = useState(false)

  useEffect(() => {
    repo.listarEmpresas()
      .then((l) => {
        setLista(l)
        if (l.length === 1) setAtual(l[0])
      })
      .catch((e) => setErro(e instanceof ErroDados ? e.message : 'Não foi possível carregar as empresas.'))
  }, [repo])

  const topo = (
    <header className="topo">
      <div className="topo-esquerda">
        <Logo aoClicar={aoInicio} />
        <button className="botao-voltar mono" onClick={aoInicio}>
          <span aria-hidden="true">←</span> Página inicial
        </button>
      </div>
      <div className="usuario">
        <span className="pequeno suave">{rotuloUsuario}</span>
        <BotaoTema />
        {repo.modo === 'nuvem' && <button className="botao fantasma" onClick={aoSair}>Sair</button>}
      </div>
    </header>
  )

  if (erro) return <>{topo}<main className="conteudo"><Aviso tipo="erro">{erro}</Aviso></main></>
  if (!lista) return <>{topo}<Carregando /></>

  if (atual) {
    return (
      <>
        {topo}
        <Painel
          key={atual.id}
          repo={repo}
          empresa={atual}
          aoTrocarEmpresa={lista.length > 1 || repo.modo === 'nuvem' ? () => setAtual(null) : undefined}
          aoAtualizarEmpresa={(e) => {
            setAtual(e)
            setLista((l) => l?.map((x) => (x.id === e.id ? e : x)) ?? null)
          }}
        />
      </>
    )
  }

  return (
    <>
      {topo}
      <main className="conteudo" style={{ margin: '0 auto' }}>
        <div className="cabecalho">
          <div>
            <h2>Suas empresas</h2>
            <p className="suave">Cada empresa tem as próprias notas, produtos e simulações.</p>
          </div>
          {!criando && lista.length > 0 && <button className="botao principal" onClick={() => setCriando(true)}>Nova empresa</button>}
        </div>
        {lista.length > 0 && !criando && (
          <div className="grade-3">
            {lista.map((e) => (
              <button key={e.id} className="cartao botao" style={{ display: 'grid', justifyItems: 'start', gap: 6, height: 'auto', padding: 20, textAlign: 'left' }} onClick={() => setAtual(e)}>
                <strong>{e.nome}</strong>
                <span className="pequeno suave num">{mascararCnpj(e.cnpj)}</span>
                <span className="selo">{NOME_REGIME[e.regime]}</span>
              </button>
            ))}
          </div>
        )}
        {(criando || lista.length === 0) && (
          <NovaEmpresa
            repo={repo}
            primeira={lista.length === 0}
            aoCancelar={lista.length > 0 ? () => setCriando(false) : undefined}
            aoCriar={(e) => {
              setLista([...lista, e])
              setAtual(e)
            }}
          />
        )}
      </main>
    </>
  )
}

function NovaEmpresa({ repo, primeira, aoCancelar, aoCriar }: {
  repo: Repositorio
  primeira: boolean
  aoCancelar?: () => void
  aoCriar: (e: EmpresaRegistro) => void
}) {
  const [nome, setNome] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [regime, setRegime] = useState<Regime>('simples')
  const [das, setDas] = useState('6')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [falha, setFalha] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (nome.trim().length < 2) e.nome = 'Digite o nome da empresa'
    if (!cnpjValido(cnpj)) e.cnpj = 'CNPJ inválido: confira os 14 números'
    const dasNum = lerPct(das)
    if (regime === 'simples' && !(dasNum > 0 && dasNum < 0.35)) e.das = 'Informe a alíquota efetiva do DAS, entre 0 e 35%'
    setErros(e)
    if (Object.keys(e).length) return
    setSalvando(true)
    setFalha('')
    try {
      aoCriar(await repo.criarEmpresa({ nome: nome.trim(), cnpj: limparCnpj(cnpj), regime, aliquotaDas: regime === 'simples' ? dasNum : null }))
    } catch (err) {
      setFalha(err instanceof ErroDados ? err.message : 'Não foi possível criar a empresa.')
      setSalvando(false)
    }
  }

  return (
    <form className="cartao" onSubmit={enviar} noValidate style={{ display: 'grid', gap: 16, maxWidth: 560 }}>
      <h3>{primeira ? 'Cadastre a primeira empresa' : 'Nova empresa'}</h3>
      <Campo id="nome" rotulo="Nome da empresa" erro={erros.nome}>
        <input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={Boolean(erros.nome)} />
      </Campo>
      <Campo id="cnpj" rotulo="CNPJ" erro={erros.cnpj} ajuda="Usado para separar as notas de compra das de venda">
        <input id="cnpj" inputMode="numeric" value={mascararCnpj(cnpj)} onChange={(e) => setCnpj(limparCnpj(e.target.value))} aria-invalid={Boolean(erros.cnpj)} />
      </Campo>
      <Campo id="regime" rotulo="Regime tributário hoje">
        <select id="regime" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
          {Object.entries(NOME_REGIME).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
      </Campo>
      {regime === 'simples' && (
        <Campo id="das" rotulo="Alíquota efetiva do DAS (%)" erro={erros.das} ajuda="Está no extrato do PGDAS. Se não souber, deixe 6% e ajuste depois.">
          <input id="das" inputMode="decimal" value={das} onChange={(e) => setDas(e.target.value)} aria-invalid={Boolean(erros.das)} />
        </Campo>
      )}
      {falha && <Aviso tipo="erro">{falha}</Aviso>}
      <div className="acoes" style={{ display: 'flex', gap: 12 }}>
        <button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Criar empresa'}</button>
        {aoCancelar && <button type="button" className="botao fantasma" onClick={aoCancelar}>Cancelar</button>}
      </div>
    </form>
  )
}
