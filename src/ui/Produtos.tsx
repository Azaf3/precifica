import { useMemo, useState } from 'react'
import { CONFIANCA_MINIMA, precisaRevisar } from '../classificacao/regrasNcm'
import type { ProdutoRegistro } from '../core/carteira'
import { lerReais, pct, reais } from '../core/formatar'
import { NOME_TRATAMENTO } from '../core/parametros'
import type { Tratamento } from '../core/tipos'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { Aviso } from './comum'

/**
 * Revisão dos produtos: classificação na Reforma, custo de compra e marcação
 * de "revisado". É aqui que a pessoa confirma ou corrige o que as regras e a
 * IA sugeriram, porque o resultado só vale com a classificação certa.
 */

const POR_LOTE = 40

interface Props {
  repo: Repositorio
  produtos: ProdutoRegistro[]
  salvar: (alterados: ProdutoRegistro[]) => Promise<void>
  aoImportar: () => void
}


export function Produtos({ repo, produtos, salvar, aoImportar }: Props) {
  const [filtro, setFiltro] = useState<'todos' | 'revisar'>('revisar')
  const [busca, setBusca] = useState('')
  const [classificando, setClassificando] = useState(false)
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro' | 'atencao'; texto: string } | null>(null)

  const pendentes = produtos.filter(precisaRevisar)
  const paraIa = produtos.filter((p) => !p.revisado && p.origem === 'regra' && p.confianca < CONFIANCA_MINIMA)
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return produtos
      .filter((p) => (filtro === 'todos' ? true : precisaRevisar(p)))
      .filter((p) => !termo || p.descricao.toLowerCase().includes(termo) || p.ncm.includes(termo) || p.codigo.toLowerCase().includes(termo))
  }, [produtos, filtro, busca])

  async function sugerirComIa() {
    setClassificando(true)
    setMsg(null)
    try {
      const alterados: ProdutoRegistro[] = []
      for (let i = 0; i < paraIa.length; i += POR_LOTE) {
        const lote = paraIa.slice(i, i + POR_LOTE)
        const sugestoes = await repo.classificarComIa(lote)
        for (const s of sugestoes) {
          const p = lote.find((x) => x.id === s.id)
          if (p) {
            alterados.push({ ...p, tratamentoVenda: s.tratamento, tratamentoCompra: s.tratamento, confianca: s.confianca, justificativa: s.justificativa, origem: 'ia' })
          }
        }
      }
      await salvar(alterados)
      const extra = repo.modo === 'demo' ? ' Na demonstração são respostas de exemplo; com login, a IA de verdade é chamada.' : ''
      setMsg({ tipo: 'ok', texto: `${alterados.length} produto(s) receberam sugestão da IA. Confira cada uma e marque como revisado: a IA pode errar.${extra}` })
    } catch (e) {
      setMsg({ tipo: 'erro', texto: e instanceof ErroDados ? e.message : 'A classificação por IA falhou. Você pode classificar manualmente.' })
    } finally {
      setClassificando(false)
    }
  }

  if (produtos.length === 0) {
    return (
      <>
        <h2>Produtos</h2>
        <div className="cartao" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p>Ainda não há produtos. Adicione digitando, por planilha, por foto da nota ou pelos XMLs.</p>
          <button className="botao principal" onClick={aoImportar}>Adicionar produtos</button>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="cabecalho">
        <div>
          <span className="sobre mono">✦ Classificação na Reforma</span>
          <h2>Produtos</h2>
          <p className="suave">
            {pendentes.length > 0
              ? `${pendentes.length} de ${produtos.length} precisam de revisão: sugestão da IA, classificação incerta ou custo em branco.`
              : `Nenhum produto pendente de revisão.`}
          </p>
        </div>
        {paraIa.length > 0 && (
          <button className="botao principal" disabled={classificando} onClick={sugerirComIa}>
            {classificando ? 'Consultando a IA...' : `Sugerir com IA (${paraIa.length})`}
          </button>
        )}
      </div>

      {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <div className="campo" style={{ flex: '1 1 240px' }}>
          <label htmlFor="busca">Buscar</label>
          <input id="busca" placeholder="Descrição, código ou NCM" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="filtro">Mostrar</label>
          <select id="filtro" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="revisar">Para revisar ({pendentes.length})</option>
            <option value="todos">Todos ({produtos.length})</option>
          </select>
        </div>
      </div>

      {visiveis.length === 0 ? (
        <div className="cartao suave">{filtro === 'revisar' ? 'Nada para revisar. Bom trabalho.' : 'Nenhum produto encontrado.'}</div>
      ) : (
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th className="dir">Preço médio</th>
                <th className="dir">Custo de compra</th>
                <th>Na Reforma</th>
                <th>Confiança</th>
                <th>Revisado</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((p) => <Linha key={p.id} p={p} salvar={salvar} />)}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Linha({ p, salvar }: { p: ProdutoRegistro; salvar: Props['salvar'] }) {
  const [custo, setCusto] = useState(p.custoCompra === null ? '' : p.custoCompra.toFixed(2).replace('.', ','))
  const [erroCusto, setErroCusto] = useState('')
  const id = `custo-${p.id}`

  function confirmarCusto() {
    if (custo.trim() === '') {
      if (p.custoCompra !== null) salvar([{ ...p, custoCompra: null }])
      setErroCusto('')
      return
    }
    const v = lerReais(custo)
    if (!Number.isFinite(v) || v < 0) {
      setErroCusto('Valor inválido')
      return
    }
    setErroCusto('')
    if (v !== p.custoCompra) salvar([{ ...p, custoCompra: v }])
  }

  const cor = p.confianca >= CONFIANCA_MINIMA ? 'var(--desce)' : p.confianca >= 0.5 ? 'var(--alerta)' : 'var(--sobe)'

  return (
    <tr>
      <td>
        <div style={{ display: 'grid' }}>
          <strong style={{ fontWeight: 600 }}>{p.descricao}</strong>
          <span className="pequeno suave num">NCM {p.ncm} · {p.codigo}</span>
        </div>
      </td>
      <td className="dir num">{reais(p.precoVenda)}</td>
      <td className="dir">
        <input
          id={id}
          aria-label={`Custo de compra de ${p.descricao}`}
          className="num"
          inputMode="decimal"
          placeholder="Informe"
          value={custo}
          onChange={(e) => setCusto(e.target.value)}
          onBlur={confirmarCusto}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-invalid={Boolean(erroCusto)}
          style={{ width: 110, minHeight: 40, textAlign: 'right', padding: '0 10px', borderRadius: 8, border: `1px solid ${erroCusto || p.custoCompra === null ? 'var(--sobe)' : 'var(--linha)'}`, background: 'var(--fundo)' }}
        />
        {erroCusto && <div className="pequeno sobe">{erroCusto}</div>}
      </td>
      <td>
        <select
          aria-label={`Tratamento de ${p.descricao}`}
          value={p.tratamentoVenda}
          onChange={(e) => {
            const t = e.target.value as Tratamento
            salvar([{ ...p, tratamentoVenda: t, tratamentoCompra: t, origem: 'manual', confianca: 1, justificativa: 'Definido manualmente', revisado: true }])
          }}
          style={{ minHeight: 40, borderRadius: 8, border: '1px solid var(--linha)', background: 'var(--fundo)', padding: '0 8px' }}
        >
          {Object.entries(NOME_TRATAMENTO).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
      </td>
      <td title={p.justificativa}>
        <div style={{ display: 'grid', gap: 2, maxWidth: 260 }}>
          <span className="num" style={{ color: cor, fontWeight: 600 }}>
            {pct(p.confianca, 0)} <span className="pequeno suave" style={{ fontWeight: 400 }}>· {p.origem === 'ia' ? 'IA' : p.origem === 'manual' ? 'você' : 'regra'}</span>
          </span>
          <span className="pequeno suave" style={{ lineHeight: 1.35 }}>{p.justificativa}</span>
        </div>
      </td>
      <td>
        <input
          type="checkbox"
          aria-label={`Marcar ${p.descricao} como revisado`}
          checked={p.revisado}
          disabled={p.custoCompra === null}
          title={p.custoCompra === null ? 'Informe o custo antes' : undefined}
          onChange={(e) => salvar([{ ...p, revisado: e.target.checked }])}
          style={{ width: 22, height: 22, accentColor: 'var(--destaque)' }}
        />
      </td>
    </tr>
  )
}
