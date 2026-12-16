import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { lerPct, lerReais, pct, reais } from '../core/formatar'
import { aplicarCustos, lidosParaVenda, semelhanca, SEMELHANCA_MINIMA, type ItemLido } from '../fluxo/foto'
import { ICMS_PADRAO, ISS_PADRAO, itemParaProduto, ItemInvalido, lerCsv, lerPlanilha, modeloCsv, type ItemSimples, type ResultadoPlanilha, type TipoItem } from '../fluxo/manual'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { Notas } from './Notas'
import { Aviso, Campo } from './comum'

/**
 * Tela "Importar dados": a pessoa escolhe o jeito mais fácil para ela.
 * Digitar, planilha, foto/PDF da nota (IA) ou XML/ZIP. Dá para misturar.
 */

type Jeito = 'digitar' | 'planilha' | 'foto' | 'xml'

const JEITOS: { id: Jeito; titulo: string; texto: string; selo?: string; icone: ReactNode }[] = [
  {
    id: 'digitar', titulo: 'Digitar os produtos', texto: 'Nome, preço, custo e quanto vende por mês. Bom para começar com os principais.', selo: 'Mais fácil',
    icone: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  },
  {
    id: 'planilha', titulo: 'Planilha', texto: 'Excel ou CSV. Baixe o modelo, preencha uma linha por produto e envie.',
    icone: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M10 3v18" /></>,
  },
  {
    id: 'foto', titulo: 'Foto ou PDF da nota', texto: 'A IA lê a nota ou o cupom e monta a lista para você conferir.', selo: 'Com IA',
    icone: <><rect x="3" y="6" width="18" height="14" rx="3" /><circle cx="12" cy="13" r="3.5" /><path d="M8 6l1.5-2h5L16 6" /></>,
  },
  {
    id: 'xml', titulo: 'Arquivos XML ou ZIP', texto: 'O jeito mais completo, com os impostos de verdade. Ideal para quem tem contador.', selo: 'Mais preciso',
    icone: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 13l-2 2 2 2M14 13l2 2-2 2" /></>,
  },
]

interface Props {
  repo: Repositorio
  empresa: EmpresaRegistro
  produtos: ProdutoRegistro[]
  salvar: (alterados: ProdutoRegistro[]) => Promise<void>
  aoVerProdutos: () => void
}

/**
 * Se o produto já existe, atualiza os números em vez de duplicar. "Já existe" é:
 * mesmo código, ou mesmo NCM com nome parecido, ou nome muito parecido.
 * Mantém o id, o código e a classificação revisada do produto que já estava lá.
 */
function juntar(novo: ProdutoRegistro, existentes: ProdutoRegistro[]): ProdutoRegistro {
  const antigo =
    existentes.find((p) => p.codigo === novo.codigo) ??
    existentes.find((p) => novo.ncm && p.ncm === novo.ncm && semelhanca(p.descricao, novo.descricao) >= SEMELHANCA_MINIMA) ??
    existentes.find((p) => semelhanca(p.descricao, novo.descricao) >= 0.85)
  if (!antigo) return novo
  const manter = antigo.revisado || antigo.origem !== 'regra'
  return {
    ...novo,
    id: antigo.id,
    codigo: antigo.codigo,
    descricao: antigo.descricao,
    ncm: novo.ncm || antigo.ncm,
    custoCompra: novo.custoCompra ?? antigo.custoCompra,
    ...(manter ? { tratamentoVenda: antigo.tratamentoVenda, tratamentoCompra: antigo.tratamentoCompra, confianca: antigo.confianca, justificativa: antigo.justificativa, origem: antigo.origem, revisado: antigo.revisado } : {}),
  }
}

export function Importar(props: Props) {
  const [jeito, setJeito] = useState<Jeito | null>(props.produtos.length === 0 ? null : null)

  return (
    <>
      <div className="cabecalho">
        <div>
          <span className="sobre mono">✦ Importação</span>
          <h2>Adicionar seus produtos</h2>
          <p className="suave">Escolha o jeito mais fácil para você. Dá para misturar: começar digitando e depois enviar uma planilha.</p>
        </div>
      </div>

      <div className="jeitos" role="tablist" aria-label="Como adicionar os produtos">
        {JEITOS.map((j) => (
          <button
            key={j.id}
            role="tab"
            aria-selected={jeito === j.id}
            className={`cartao luz jeito ${jeito === j.id ? 'ativo' : ''}`}
            onClick={() => setJeito(j.id)}
          >
            <span className="jeito-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{j.icone}</svg>
            </span>
            {j.selo && <span className="jeito-selo mono">{j.selo}</span>}
            <strong>{j.titulo}</strong>
            <span className="suave pequeno">{j.texto}</span>
          </button>
        ))}
      </div>

      {jeito === 'digitar' && <Digitar {...props} />}
      {jeito === 'planilha' && <Planilha {...props} />}
      {jeito === 'foto' && <Foto {...props} />}
      {jeito === 'xml' && (
        <section className="painel-jeito">
          <Notas repo={props.repo} empresa={props.empresa} produtos={props.produtos} aoImportar={props.salvar} aoVerProdutos={props.aoVerProdutos} />
        </section>
      )}

      {jeito !== 'xml' && jeito !== null && (
        <p className="pequeno suave">
          Sem nota fiscal, o sistema usa valores típicos para os impostos de hoje: ICMS de {pct(ICMS_PADRAO, 0)} para produtos e ISS de{' '}
          {pct(ISS_PADRAO, 0)} para serviços, além do PIS/Cofins do seu regime. Se souber o valor certo, informe no campo "ICMS ou ISS".
        </p>
      )}
    </>
  )
}

// ---------------- Digitar ----------------

function Digitar({ empresa, produtos, salvar, aoVerProdutos }: Props) {
  const vazio = { descricao: '', tipo: 'produto' as TipoItem, preco: '', custo: '', qtd: '', ncm: '', icms: '' }
  const [f, setF] = useState(vazio)
  const [erro, setErro] = useState('')
  const [adicionados, setAdicionados] = useState<ProdutoRegistro[]>([])
  const [salvando, setSalvando] = useState(false)
  const primeiro = useRef<HTMLInputElement>(null)
  const muda = (k: keyof typeof vazio) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function enviar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const item: ItemSimples = {
      descricao: f.descricao,
      tipo: f.tipo,
      precoVenda: lerReais(f.preco),
      custoCompra: f.custo.trim() ? lerReais(f.custo) : null,
      quantidadeMes: lerReais(f.qtd),
      ncm: f.ncm || undefined,
      icmsIss: f.icms.trim() ? lerPct(f.icms) : undefined,
    }
    try {
      const p = juntar(itemParaProduto(item, empresa, () => crypto.randomUUID()), produtos)
      setSalvando(true)
      await salvar([p])
      setAdicionados((a) => [p, ...a.filter((x) => x.codigo !== p.codigo)])
      setF({ ...vazio, tipo: f.tipo })
      primeiro.current?.focus()
    } catch (e) {
      setErro(e instanceof ItemInvalido ? e.message : 'Não foi possível adicionar. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="cartao painel-jeito">
      <form onSubmit={enviar} noValidate className="form-produto">
        <div className="tipo-item" role="radiogroup" aria-label="É produto ou serviço?">
          {(['produto', 'servico'] as const).map((t) => (
            <button type="button" key={t} role="radio" aria-checked={f.tipo === t} className={f.tipo === t ? 'ativo' : ''} onClick={() => setF({ ...f, tipo: t })}>
              {t === 'produto' ? 'Produto' : 'Serviço'}
            </button>
          ))}
        </div>
        <div className="grade-form">
          <Campo id="m-nome" rotulo={f.tipo === 'produto' ? 'Nome do produto' : 'Nome do serviço'}>
            <input id="m-nome" ref={primeiro} value={f.descricao} onChange={muda('descricao')} placeholder={f.tipo === 'produto' ? 'Ex.: Pão francês' : 'Ex.: Corte de cabelo'} />
          </Campo>
          <Campo id="m-preco" rotulo="Preço de venda (R$)">
            <input id="m-preco" inputMode="decimal" value={f.preco} onChange={muda('preco')} placeholder="0,00" />
          </Campo>
          <Campo id="m-custo" rotulo={f.tipo === 'produto' ? 'Quanto paga ao fornecedor (R$)' : 'Custo por serviço (R$)'} ajuda="Pode deixar em branco e preencher depois">
            <input id="m-custo" inputMode="decimal" value={f.custo} onChange={muda('custo')} placeholder="0,00" />
          </Campo>
          <Campo id="m-qtd" rotulo="Quantos vende por mês">
            <input id="m-qtd" inputMode="decimal" value={f.qtd} onChange={muda('qtd')} placeholder="Ex.: 100" />
          </Campo>
        </div>
        <details className="opcionais">
          <summary>Mais detalhes (opcional)</summary>
          <div className="grade-form">
            <Campo id="m-ncm" rotulo="NCM" ajuda="Código de 8 números que aparece na nota de compra. Ajuda a classificar">
              <input id="m-ncm" inputMode="numeric" value={f.ncm} onChange={muda('ncm')} />
            </Campo>
            <Campo id="m-icms" rotulo={f.tipo === 'produto' ? 'ICMS (%)' : 'ISS (%)'} ajuda={`Se não souber, usamos ${pct(f.tipo === 'produto' ? ICMS_PADRAO : ISS_PADRAO, 0)}`}>
              <input id="m-icms" inputMode="decimal" value={f.icms} onChange={muda('icms')} />
            </Campo>
          </div>
        </details>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="acoes-form">
          <button className="botao principal" disabled={salvando}>{salvando ? 'Salvando...' : 'Adicionar'}</button>
          {adicionados.length > 0 && <button type="button" className="botao" onClick={aoVerProdutos}>Ver todos os produtos</button>}
        </div>
      </form>
      {adicionados.length > 0 && (
        <ul className="lista-adicionados">
          {adicionados.slice(0, 8).map((p) => (
            <li key={p.codigo}>
              <span>✓ {p.descricao}</span>
              <span className="num suave">{reais(p.precoVenda)} · {p.quantidadeVendida}/mês</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// ---------------- Planilha ----------------

function Planilha({ empresa, produtos, salvar, aoVerProdutos }: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const [lido, setLido] = useState<(ResultadoPlanilha & { arquivo: string }) | null>(null)
  const [erro, setErro] = useState('')
  const [estado, setEstado] = useState<'parado' | 'lendo' | 'salvando' | 'pronto'>('parado')

  function baixarModelo() {
    // BOM para o Excel reconhecer os acentos
    const blob = new Blob(['﻿' + modeloCsv()], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'modelo-precifica.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  async function ler(arquivo: File) {
    setErro('')
    setLido(null)
    setEstado('lendo')
    try {
      const nome = arquivo.name.toLowerCase()
      let linhas: unknown[][]
      if (nome.endsWith('.xlsx')) {
        // primeira aba da planilha; a biblioteca só é baixada quando alguém envia um Excel
        const { readSheet } = await import('read-excel-file/browser')
        linhas = (await readSheet(arquivo)) as unknown[][]
      } else if (nome.endsWith('.csv') || nome.endsWith('.txt')) {
        linhas = lerCsv(await arquivo.text())
      } else {
        throw new ItemInvalido('Envie um arquivo .xlsx (Excel) ou .csv. Planilhas antigas .xls precisam ser salvas como .xlsx antes.')
      }
      setLido({ ...lerPlanilha(linhas), arquivo: arquivo.name })
      setEstado('parado')
    } catch (e) {
      setErro(e instanceof ItemInvalido ? e.message : 'Não foi possível abrir a planilha. Confira se é um Excel (.xlsx) ou CSV.')
      setEstado('parado')
    } finally {
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function confirmar() {
    if (!lido) return
    setEstado('salvando')
    try {
      const novos = lido.itens.map((i) => juntar(itemParaProduto(i, empresa, () => crypto.randomUUID()), produtos))
      await salvar(novos)
      setEstado('pronto')
    } catch (e) {
      setErro(e instanceof ErroDados ? e.message : 'Não foi possível salvar os produtos.')
      setEstado('parado')
    }
  }

  return (
    <section className="cartao painel-jeito">
      <ol className="passos-curtos">
        <li><strong>Baixe o modelo</strong> e abra no Excel ou no Google Planilhas.</li>
        <li><strong>Preencha</strong> uma linha por produto. Só nome, preço e quantidade por mês são obrigatórios.</li>
        <li><strong>Envie</strong> o arquivo aqui. Pode ser .xlsx ou .csv, e os nomes das colunas não precisam ser exatos.</li>
      </ol>
      <div className="acoes-form">
        <button className="botao" onClick={baixarModelo}>Baixar modelo</button>
        <button className="botao principal" onClick={() => entrada.current?.click()} disabled={estado === 'lendo'}>
          {estado === 'lendo' ? 'Lendo...' : 'Enviar planilha'}
        </button>
        <input ref={entrada} type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => e.target.files?.[0] && ler(e.target.files[0])} />
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {lido && lido.colunasFaltando.length > 0 && (
        <Aviso tipo="erro">
          A planilha <strong>{lido.arquivo}</strong> não tem as colunas: {lido.colunasFaltando.join(', ')}. Use o modelo como base.
        </Aviso>
      )}
      {lido && lido.colunasFaltando.length === 0 && estado !== 'pronto' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <Aviso tipo={lido.itens.length ? 'ok' : 'erro'}>
            {lido.itens.length} produto(s) prontos para entrar{lido.erros.length > 0 && `, ${lido.erros.length} linha(s) com problema`}.
          </Aviso>
          {lido.erros.length > 0 && (
            <ul className="pequeno suave" style={{ margin: 0, paddingLeft: 18 }}>
              {lido.erros.slice(0, 8).map((e) => <li key={e.linha}>Linha {e.linha}: {e.motivo}</li>)}
            </ul>
          )}
          {lido.itens.length > 0 && (
            <div className="tabela-rolagem">
              <table>
                <thead><tr><th>Produto</th><th>Tipo</th><th className="dir">Preço</th><th className="dir">Custo</th><th className="dir">Por mês</th></tr></thead>
                <tbody>
                  {lido.itens.slice(0, 50).map((i, k) => (
                    <tr key={k}>
                      <td>{i.descricao}</td>
                      <td>{i.tipo === 'servico' ? 'Serviço' : 'Produto'}</td>
                      <td className="dir num">{reais(i.precoVenda)}</td>
                      <td className="dir num">{i.custoCompra === null ? <span className="suave">a preencher</span> : reais(i.custoCompra)}</td>
                      <td className="dir num">{i.quantidadeMes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {lido.itens.length > 0 && (
            <div className="acoes-form">
              <button className="botao principal" onClick={confirmar} disabled={estado === 'salvando'}>
                {estado === 'salvando' ? 'Salvando...' : `Adicionar ${lido.itens.length} produto(s)`}
              </button>
            </div>
          )}
        </div>
      )}
      {estado === 'pronto' && (
        <Aviso tipo="ok">
          Produtos adicionados. <a href="#app" onClick={(e) => { e.preventDefault(); aoVerProdutos() }}>Revisar os produtos</a>
        </Aviso>
      )}
    </section>
  )
}

// ---------------- Foto ou PDF ----------------

function Foto({ repo, empresa, produtos, salvar, aoVerProdutos }: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const [direcao, setDirecao] = useState<'venda' | 'compra'>('venda')
  const [lendo, setLendo] = useState(false)
  const [lidos, setLidos] = useState<ItemLido[] | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [feito, setFeito] = useState('')

  async function ler(arquivo: File) {
    setErro(''); setAviso(''); setFeito(''); setLidos(null)
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(arquivo.type)) {
      setErro('Envie uma foto (JPG, PNG ou WEBP) ou um PDF.')
      return
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      setErro('O arquivo precisa ter até 5 MB. Tire a foto com resolução menor ou envie o PDF.')
      return
    }
    setLendo(true)
    try {
      const r = await repo.lerNotaPorImagem(arquivo)
      if (r.itens.length === 0) setErro(r.problema ?? 'A IA não encontrou itens nesse arquivo. Tente uma foto mais nítida e reta.')
      else {
        setLidos(r.itens)
        if (repo.modo === 'demo') setAviso('Na demonstração, a IA não é chamada: estes itens são de um cupom de exemplo. Entrando com uma conta, a leitura é feita de verdade.')
      }
    } catch (e) {
      setErro(e instanceof ErroDados ? e.message : 'Não foi possível ler o arquivo agora.')
    } finally {
      setLendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function confirmar() {
    if (!lidos) return
    try {
      if (direcao === 'venda') {
        const novos = lidosParaVenda(lidos).map((i) => juntar(itemParaProduto(i, empresa, () => crypto.randomUUID()), produtos))
        await salvar(novos)
        setFeito(`${novos.length} produto(s) adicionados. A quantidade é a desta nota: ajuste para o volume do mês em "Produtos".`)
      } else {
        const r = aplicarCustos(lidos, produtos)
        await salvar(r.alterados)
        setFeito(
          `Custo preenchido em ${r.alterados.length} produto(s).` +
            (r.semPar.length ? ` Não achei produto parecido para: ${r.semPar.map((i) => i.descricao).join(', ')}.` : ''),
        )
      }
      setLidos(null)
    } catch (e) {
      setErro(e instanceof ErroDados || e instanceof ItemInvalido ? e.message : 'Não foi possível salvar.')
    }
  }

  return (
    <section className="cartao painel-jeito">
      <div className="tipo-item" role="radiogroup" aria-label="Que nota é essa?">
        <button type="button" role="radio" aria-checked={direcao === 'venda'} className={direcao === 'venda' ? 'ativo' : ''} onClick={() => setDirecao('venda')}>Nota que eu vendi</button>
        <button type="button" role="radio" aria-checked={direcao === 'compra'} className={direcao === 'compra' ? 'ativo' : ''} onClick={() => setDirecao('compra')}>Nota que eu comprei</button>
      </div>
      <p className="suave pequeno">
        {direcao === 'venda'
          ? 'A IA lê os produtos e os preços de venda. Depois você só completa o custo e a quantidade do mês.'
          : 'A IA lê o que você pagou ao fornecedor e preenche o custo dos produtos que já estão cadastrados.'}
      </p>
      <div className="solta-arquivos" role="button" tabIndex={0} onClick={() => entrada.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && entrada.current?.click()} aria-label="Escolher foto ou PDF da nota">
        <span className="upload-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="14" rx="3" /><circle cx="12" cy="13" r="3.5" /><path d="M8 6l1.5-2h5L16 6" /></svg>
        </span>
        <strong style={{ fontSize: 18 }}>{lendo ? 'A IA está lendo a nota...' : 'Tire uma foto ou escolha o PDF da nota'}</strong>
        <span className="suave pequeno">Cupom, DANFE, nota de serviço ou recibo. Até 5 MB.</span>
        <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" hidden onChange={(e) => e.target.files?.[0] && ler(e.target.files[0])} />
      </div>
      <p className="pequeno suave">A imagem é enviada para a IA (Google Gemini ou, se ele estiver fora do ar, Groq) apenas para a leitura e não fica guardada.</p>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {aviso && <Aviso>{aviso}</Aviso>}
      {lidos && (
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="tabela-rolagem">
            <table>
              <thead><tr><th>Item lido</th><th className="dir">Quantidade</th><th className="dir">{direcao === 'venda' ? 'Preço de venda' : 'Custo'}</th></tr></thead>
              <tbody>
                {lidos.map((i, k) => (
                  <tr key={k}><td>{i.descricao}</td><td className="dir num">{i.quantidade}</td><td className="dir num">{reais(i.valorUnitario)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="acoes-form">
            <button className="botao principal" onClick={confirmar}>{direcao === 'venda' ? 'Adicionar estes produtos' : 'Preencher os custos'}</button>
            <button className="botao fantasma" onClick={() => setLidos(null)}>Descartar</button>
          </div>
        </div>
      )}
      {feito && (
        <Aviso tipo="ok">
          {feito} <a href="#app" onClick={(e) => { e.preventDefault(); aoVerProdutos() }}>Ver produtos</a>
        </Aviso>
      )}
    </section>
  )
}
