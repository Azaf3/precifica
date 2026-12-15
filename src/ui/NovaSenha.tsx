import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Aviso, Campo } from './comum'

/** Aparece quando a pessoa chega pelo link de recuperação de senha do e-mail. */
export function NovaSenha({ sb, aoConcluir }: { sb: SupabaseClient; aoConcluir: () => void }) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    if (senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres')
    setSalvando(true)
    const { error } = await sb.auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) return setErro('Não foi possível trocar a senha. Peça um novo link e tente de novo.')
    aoConcluir()
  }

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: '64px 16px', display: 'grid', gap: 20 }}>
      <h2>Criar nova senha</h2>
      <form onSubmit={enviar} noValidate style={{ display: 'grid', gap: 16 }}>
        <Campo id="nova" rotulo="Nova senha" ajuda="Mínimo de 8 caracteres">
          <input id="nova" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Campo>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar senha'}</button>
      </form>
    </main>
  )
}
