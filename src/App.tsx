import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState } from 'react'
import { repositorioDemo } from './dados/demo'
import { repositorioNuvem, supabase } from './dados/nuvem'
import { Empresas } from './ui/Empresas'
import { Entrar } from './ui/Entrar'
import { Inicio } from './ui/Inicio'
import { NovaSenha } from './ui/NovaSenha'
import { Carregando } from './ui/comum'
import './ui/layout.css'

/**
 * Raiz do app. Decide a tela pelo endereço (#inicio, #demo, #entrar, #app)
 * e pela sessão do Supabase. Telas:
 * - inicio: página pública do produto
 * - demo:   sistema completo com dados fictícios, sem login
 * - entrar: login e cadastro
 * - app:    sistema com os dados da empresa (exige login)
 */

type Tela = 'inicio' | 'demo' | 'entrar' | 'app'

function telaDoEndereco(): Tela {
  const h = location.hash.replace('#', '')
  return h === 'demo' || h === 'entrar' || h === 'app' ? h : 'inicio'
}

export default function App() {
  const [tela, setTela] = useState<Tela>(telaDoEndereco)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [conferindo, setConferindo] = useState(Boolean(supabase))
  const [recuperando, setRecuperando] = useState(false)

  useEffect(() => {
    const aoMudar = () => setTela(telaDoEndereco())
    addEventListener('hashchange', aoMudar)
    return () => removeEventListener('hashchange', aoMudar)
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSessao(data.session)
      setConferindo(false)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s)
      if (evento === 'PASSWORD_RECOVERY') setRecuperando(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const ir = (t: Tela) => {
    location.hash = t === 'inicio' ? '' : t
    setTela(t)
    scrollTo(0, 0)
  }

  const demo = useMemo(() => (tela === 'demo' ? repositorioDemo() : null), [tela])
  const nuvem = useMemo(() => (supabase && sessao ? repositorioNuvem(supabase) : null), [sessao])

  if (conferindo) return <Carregando />
  if (recuperando && supabase) return <NovaSenha sb={supabase} aoConcluir={() => { setRecuperando(false); ir('app') }} />

  if (tela === 'demo' && demo) {
    return <Empresas repo={demo} rotuloUsuario="Demonstração" aoSair={() => ir('inicio')} aoInicio={() => ir('inicio')} />
  }

  if (tela === 'app' || tela === 'entrar') {
    if (!supabase) return <Inicio aoDemo={() => ir('demo')} aoEntrar={() => ir('demo')} semNuvem />
    if (!sessao || !nuvem) return <Entrar sb={supabase} aoVoltar={() => ir('inicio')} aoEntrar={() => ir('app')} />
    return (
      <Empresas
        repo={nuvem}
        rotuloUsuario={sessao.user.email ?? 'Conta'}
        aoInicio={() => ir('inicio')}
        aoSair={async () => {
          await supabase!.auth.signOut()
          ir('inicio')
        }}
      />
    )
  }

  return <Inicio aoDemo={() => ir('demo')} aoEntrar={() => ir(sessao ? 'app' : 'entrar')} logado={Boolean(sessao)} />
}
