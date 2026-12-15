import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import type { Repositorio } from './dados/repositorio'
import { Inicio } from './ui/Inicio'
import { Carregando } from './ui/comum'
import './ui/layout.css'

/**
 * Raiz do app. Decide a tela pelo endereço (#inicio, #demo, #entrar, #app)
 * e pela sessão do Supabase. Telas:
 * - inicio: página pública do produto
 * - demo:   sistema completo com dados fictícios, sem login
 * - entrar: login e cadastro
 * - app:    sistema com os dados da empresa (exige login)
 *
 * Para a página inicial abrir rápido, o resto é baixado só quando precisa:
 * o painel e o login (lazy), o cliente do Supabase e os dados da demonstração.
 */

const Empresas = lazy(() => import('./ui/Empresas').then((m) => ({ default: m.Empresas })))
const Entrar = lazy(() => import('./ui/Entrar').then((m) => ({ default: m.Entrar })))
const NovaSenha = lazy(() => import('./ui/NovaSenha').then((m) => ({ default: m.NovaSenha })))

type Tela = 'inicio' | 'demo' | 'entrar' | 'app'
type ModuloNuvem = typeof import('./dados/nuvem')

function telaDoEndereco(): Tela {
  const h = location.hash.replace('#', '')
  return h === 'demo' || h === 'entrar' || h === 'app' ? h : 'inicio'
}

export default function App() {
  return (
    <Suspense fallback={<Carregando />}>
      <Rotas />
    </Suspense>
  )
}

function Rotas() {
  const [tela, setTela] = useState<Tela>(telaDoEndereco)
  const [nuvemMod, setNuvemMod] = useState<ModuloNuvem | null>(null)
  const [sessao, setSessao] = useState<Session | null>(null)
  const [conferindo, setConferindo] = useState(true)
  const [recuperando, setRecuperando] = useState(false)
  const [demo, setDemo] = useState<Repositorio | null>(null)

  useEffect(() => {
    const aoMudar = () => setTela(telaDoEndereco())
    addEventListener('hashchange', aoMudar)
    return () => removeEventListener('hashchange', aoMudar)
  }, [])

  // Cliente do Supabase e sessão: carregados em segundo plano.
  useEffect(() => {
    let desligar: (() => void) | undefined
    import('./dados/nuvem')
      .then((mod) => {
        setNuvemMod(mod)
        const sb = mod.supabase
        if (!sb) return setConferindo(false)
        sb.auth.getSession().then(({ data }) => {
          setSessao(data.session)
          setConferindo(false)
        })
        const { data } = sb.auth.onAuthStateChange((evento, s) => {
          setSessao(s)
          if (evento === 'PASSWORD_RECOVERY') setRecuperando(true)
        })
        desligar = () => data.subscription.unsubscribe()
      })
      .catch(() => setConferindo(false))
    return () => desligar?.()
  }, [])

  // Dados da demonstração: só quando a pessoa abre a demonstração.
  useEffect(() => {
    if (tela !== 'demo' || demo) return
    import('./dados/demo').then((m) => setDemo(m.repositorioDemo()))
  }, [tela, demo])

  const ir = (t: Tela) => {
    location.hash = t === 'inicio' ? '' : t
    setTela(t)
    scrollTo(0, 0)
  }

  const supabase: SupabaseClient | null = nuvemMod?.supabase ?? null
  const nuvem = useMemo(() => (nuvemMod && supabase && sessao ? nuvemMod.repositorioNuvem(supabase) : null), [nuvemMod, supabase, sessao])

  if (recuperando && supabase) return <NovaSenha sb={supabase} aoConcluir={() => { setRecuperando(false); ir('app') }} />

  if (tela === 'demo') {
    if (!demo) return <Carregando texto="Abrindo a demonstração..." />
    return <Empresas repo={demo} rotuloUsuario="Demonstração" aoSair={() => ir('inicio')} aoInicio={() => ir('inicio')} />
  }

  if (tela === 'app' || tela === 'entrar') {
    if (conferindo) return <Carregando />
    if (!supabase) return <Inicio aoDemo={() => ir('demo')} aoEntrar={() => ir('demo')} semNuvem />
    if (!sessao || !nuvem) return <Entrar sb={supabase} aoVoltar={() => ir('inicio')} aoEntrar={() => ir('app')} />
    return (
      <Empresas
        repo={nuvem}
        rotuloUsuario={sessao.user.email ?? 'Conta'}
        aoInicio={() => ir('inicio')}
        aoSair={async () => {
          await supabase.auth.signOut()
          ir('inicio')
        }}
      />
    )
  }

  // A página inicial aparece na hora; o botão "Entrar" vira "Abrir meu painel" quando a sessão é confirmada.
  return <Inicio aoDemo={() => ir('demo')} aoEntrar={() => ir(sessao ? 'app' : 'entrar')} logado={Boolean(sessao)} />
}
