import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Aviso, Campo } from './comum'
import { BotaoTema } from './Tema'

/** Login, cadastro e recuperação de senha, com e-mail e senha do Supabase Auth. */

type Modo = 'entrar' | 'criar' | 'recuperar'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Traduz os erros mais comuns do Supabase Auth. */
function traduzir(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/already registered/i.test(msg)) return 'Já existe uma conta com este e-mail. Use "Entrar".'
  if (/rate limit/i.test(msg)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
  if (/password/i.test(msg)) return 'A senha não atende aos requisitos. Use pelo menos 8 caracteres.'
  return 'Não foi possível concluir agora. Verifique a conexão e tente de novo.'
}

export function Entrar({ sb, aoVoltar, aoEntrar }: { sb: SupabaseClient; aoVoltar: () => void; aoEntrar: () => void }) {
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erros, setErros] = useState<{ email?: string; senha?: string }>({})
  const [falha, setFalha] = useState('')
  const [ok, setOk] = useState('')
  const [enviando, setEnviando] = useState(false)

  function validar() {
    const e: typeof erros = {}
    if (!EMAIL.test(email.trim())) e.email = 'Digite um e-mail válido, como nome@empresa.com.br'
    if (modo !== 'recuperar' && senha.length < 8) e.senha = 'A senha precisa ter pelo menos 8 caracteres'
    setErros(e)
    return Object.keys(e).length === 0
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    setFalha('')
    setOk('')
    if (!validar()) return
    setEnviando(true)
    try {
      if (modo === 'entrar') {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha })
        if (error) throw error
        aoEntrar()
      } else if (modo === 'criar') {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password: senha,
          options: { emailRedirectTo: `${location.origin}${location.pathname}#app` },
        })
        if (error) throw error
        if (data.session) aoEntrar()
        else setOk('Conta criada. Enviamos um link de confirmação para o seu e-mail.')
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${location.origin}${location.pathname}#app`,
        })
        if (error) throw error
        setOk('Se existir uma conta com este e-mail, você vai receber um link para criar uma nova senha.')
      }
    } catch (e) {
      setFalha(traduzir((e as Error).message ?? ''))
    } finally {
      setEnviando(false)
    }
  }

  const titulos: Record<Modo, string> = { entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Recuperar senha' }

  return (
    <>
      <header className="topo">
        <button className="marca botao fantasma" style={{ border: 0, padding: 0 }} onClick={aoVoltar}>
          Precifica<span>2027</span>
        </button>
        <BotaoTema />
      </header>
      <main style={{ maxWidth: 420, margin: '0 auto', padding: '48px 16px', display: 'grid', gap: 20 }}>
        <h2>{titulos[modo]}</h2>
        <form onSubmit={enviar} noValidate style={{ display: 'grid', gap: 16 }}>
          <Campo id="email" rotulo="E-mail" erro={erros.email}>
            <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(erros.email)} aria-describedby={erros.email ? 'email-erro' : undefined} />
          </Campo>
          {modo !== 'recuperar' && (
            <Campo id="senha" rotulo="Senha" erro={erros.senha} ajuda={modo === 'criar' ? 'Mínimo de 8 caracteres' : undefined}>
              <input id="senha" type="password" autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                value={senha} onChange={(e) => setSenha(e.target.value)}
                aria-invalid={Boolean(erros.senha)} aria-describedby={erros.senha ? 'senha-erro' : undefined} />
            </Campo>
          )}
          {falha && <Aviso tipo="erro">{falha}</Aviso>}
          {ok && <Aviso tipo="ok">{ok}</Aviso>}
          <button className="botao principal" disabled={enviando}>{enviando ? 'Aguarde...' : titulos[modo]}</button>
        </form>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }} className="pequeno">
          {modo !== 'entrar' && <a href="#entrar" onClick={(e) => { e.preventDefault(); setModo('entrar') }}>Já tenho conta</a>}
          {modo !== 'criar' && <a href="#entrar" onClick={(e) => { e.preventDefault(); setModo('criar') }}>Criar conta</a>}
          {modo !== 'recuperar' && <a href="#entrar" onClick={(e) => { e.preventDefault(); setModo('recuperar') }}>Esqueci a senha</a>}
        </div>
      </main>
    </>
  )
}
