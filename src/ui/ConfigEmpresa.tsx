import { useState, type FormEvent } from 'react'
import type { EmpresaRegistro } from '../core/carteira'
import { mascararCnpj } from '../core/cnpj'
import { lerPct } from '../core/formatar'
import type { Regime } from '../core/tipos'
import { recomecarDemo } from '../dados/demo'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { NOME_REGIME } from './nomes'
import { Aviso, Campo } from './comum'

/** Dados da empresa: nome, regime e alíquota do DAS. O CNPJ não muda depois de criado. */

export function ConfigEmpresa({ repo, empresa, aoSalvar }: { repo: Repositorio; empresa: EmpresaRegistro; aoSalvar: (e: EmpresaRegistro) => void }) {
  const [nome, setNome] = useState(empresa.nome)
  const [regime, setRegime] = useState<Regime>(empresa.regime)
  const [das, setDas] = useState(empresa.aliquotaDas === null ? '6' : String(+(empresa.aliquotaDas * 100).toFixed(2)).replace('.', ','))
  const [erros, setErros] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (nome.trim().length < 2) e.nome = 'Digite o nome da empresa'
    const dasNum = lerPct(das)
    if (regime === 'simples' && !(dasNum > 0 && dasNum < 0.35)) e.das = 'Informe a alíquota efetiva do DAS, entre 0 e 35%'
    setErros(e)
    if (Object.keys(e).length) return
    const nova = { ...empresa, nome: nome.trim(), regime, aliquotaDas: regime === 'simples' ? dasNum : empresa.aliquotaDas }
    setSalvando(true)
    setMsg(null)
    try {
      await repo.atualizarEmpresa(nova)
      aoSalvar(nova)
      setMsg({ tipo: 'ok', texto: 'Dados salvos.' })
    } catch (err) {
      setMsg({ tipo: 'erro', texto: err instanceof ErroDados ? err.message : 'Não foi possível salvar.' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <h2>Empresa</h2>
      <form className="cartao" onSubmit={enviar} noValidate style={{ display: 'grid', gap: 16, maxWidth: 560 }}>
        <Campo id="cfg-nome" rotulo="Nome" erro={erros.nome}>
          <input id="cfg-nome" value={nome} onChange={(e) => setNome(e.target.value)} aria-invalid={Boolean(erros.nome)} />
        </Campo>
        <Campo id="cfg-cnpj" rotulo="CNPJ" ajuda="Não pode ser alterado: as notas importadas dependem dele">
          <input id="cfg-cnpj" value={mascararCnpj(empresa.cnpj)} disabled />
        </Campo>
        <Campo id="cfg-regime" rotulo="Regime tributário">
          <select id="cfg-regime" value={regime} onChange={(e) => setRegime(e.target.value as Regime)}>
            {Object.entries(NOME_REGIME).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </Campo>
        {regime === 'simples' && (
          <Campo id="cfg-das" rotulo="Alíquota efetiva do DAS (%)" erro={erros.das} ajuda="Está no extrato do PGDAS-D">
            <input id="cfg-das" inputMode="decimal" value={das} onChange={(e) => setDas(e.target.value)} aria-invalid={Boolean(erros.das)} />
          </Campo>
        )}
        {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        <div><button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar'}</button></div>
      </form>

      {repo.modo === 'demo' && (
        <div className="cartao" style={{ display: 'grid', gap: 10, justifyItems: 'start', maxWidth: 560 }}>
          <h3>Demonstração</h3>
          <p className="suave pequeno">Desfaz tudo o que você mudou e volta aos dados de exemplo originais.</p>
          <button className="botao" onClick={() => { recomecarDemo(); location.reload() }}>Recomeçar demonstração</button>
        </div>
      )}
    </>
  )
}
