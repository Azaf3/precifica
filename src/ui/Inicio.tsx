import { useEffect, useState, type CSSProperties } from 'react'
import { simularPorAno } from '../core/calculo'
import { pct, reais } from '../core/formatar'
import { CBS_REFERENCIA_2027, PARAMETROS, parametrosDoAno } from '../core/parametros'
import type { ProdutoRegular } from '../core/tipos'
import { CampoDeFluxo } from './CampoDeFluxo'
import { Logo } from './Logo'
import { BotaoTema } from './Tema'
import { useEfeitos } from './efeitos'

/**
 * Página pública do produto. Os números da "nota" do topo são calculados na
 * hora pelo próprio motor, com casos de exemplo.
 */

const EXEMPLOS: { nome: string; regime: string; produto: ProdutoRegular }[] = [
  {
    nome: 'Consultoria, 10 horas',
    regime: 'Lucro Presumido · ISS 5%',
    produto: {
      precoVenda: 1500, custoCompra: 300,
      venda: { icms: 0.05, pis: 0.0065, cofins: 0.03 }, compra: { icms: 0, pis: 0, cofins: 0 },
      creditaPisCofinsHoje: false, creditaIcms: false, tratamentoVenda: 'padrao', tratamentoCompra: 'padrao',
    },
  },
  {
    nome: 'Refrigerante 2L',
    regime: 'Lucro Real · ICMS 20%',
    produto: {
      precoVenda: 9.99, custoCompra: 6.4,
      venda: { icms: 0.2, pis: 0.0165, cofins: 0.076 }, compra: { icms: 0.2, pis: 0.0165, cofins: 0.076 },
      creditaPisCofinsHoje: true, creditaIcms: true, tratamentoVenda: 'padrao', tratamentoCompra: 'padrao',
    },
  },
  {
    nome: 'Arroz tipo 1, 5 kg',
    regime: 'Lucro Presumido · cesta básica',
    produto: {
      precoVenda: 28.9, custoCompra: 21.5,
      venda: { icms: 0.07, pis: 0.0065, cofins: 0.03 }, compra: { icms: 0.07, pis: 0.0065, cofins: 0.03 },
      creditaPisCofinsHoje: false, creditaIcms: true, tratamentoVenda: 'zero', tratamentoCompra: 'zero',
    },
  },
]

const P2027 = parametrosDoAno(2027)
const CBS_REF = pct(CBS_REFERENCIA_2027)
const ULTIMO_ANO = PARAMETROS[PARAMETROS.length - 1].ano

const RECURSOS = [
  { id: 'xml', titulo: 'Do jeito que você tiver', texto: 'Digite os produtos, envie uma planilha, tire foto da nota ou suba os XMLs. Os XMLs são lidos no seu navegador e não saem do computador.' },
  { id: 'ia', titulo: 'IA que explica o porquê', texto: 'Regras por NCM e IA sugerem se cada item paga a alíquota cheia, tem redução ou é zero, sempre com justificativa para você conferir.' },
  { id: 'anos', titulo: 'O preço certo, ano a ano', texto: 'De 2026 a 2033, quanto cobrar para manter o mesmo lucro de hoje. Valores oficiais e projeções separados na tela.' },
  { id: 'simples', titulo: 'Simples: puro ou híbrido', texto: 'Compara os dois modelos com a sua carteira real de clientes e mostra qual deixa você mais competitivo.' },
]

const PASSOS = [
  ['Adicione seus produtos', 'Digitando, por planilha, por foto da nota ou pelos XMLs. Pode misturar.'],
  ['Revise a classificação', 'Confirme o que a IA e as regras sugeriram e complete o que faltar.'],
  ['Leve a decisão pronta', 'Preço de cada ano, comparação do Simples e relatório para o contador.'],
]

const DATAS = [
  ['1º jan 2027', 'CBS substitui PIS e Cofins', `Referência de ${CBS_REF}, fixada pela Resolução do Senado nº 61/2026`],
  ['1 a 31 mar 2027', 'Janela do Simples', 'Quem optar pelo híbrido recolhe por fora a partir do 2º semestre'],
  ['2029 a 2032', 'ICMS e ISS caem 10% ao ano', 'O IBS entra no lugar, aos poucos'],
  ['2033', 'Fim da transição', 'Só CBS e IBS sobre o consumo'],
]

const PERGUNTAS = [
  ['Não sei o que é XML. Consigo usar?', 'Consegue. Você pode digitar os produtos (nome, preço, custo e quanto vende por mês), enviar uma planilha do Excel ou tirar uma foto da nota. O XML é só o jeito mais completo, para quem tem.'],
  ['Preciso entender de imposto para usar?', 'Não. Você informa os produtos e o sistema faz a conta. Cada resultado vem explicado em linguagem simples, e o relatório traz as premissas para o contador conferir.'],
  ['Minhas notas ficam guardadas em algum servidor?', 'Não. O XML é lido no seu navegador e não é enviado. Ficam salvos só um resumo dos produtos (descrição, NCM, preço médio, custo e volume) e de cada nota (número, data e valor total, para não contar a mesma nota duas vezes), visíveis apenas para a sua equipe.'],
  ['Os números de 2028 em diante são oficiais?', 'Ainda não. 2027 usa a alíquota oficial; os anos seguintes são projeções, marcadas na tela, e mudam quando o Senado fixar cada valor.'],
  ['A IA pode errar a classificação?', 'Pode, por isso toda sugestão da IA fica marcada para revisão até alguém confirmar. Ela sempre mostra a justificativa da escolha.'],
  ['Serve para empresa do Simples Nacional?', 'Sim, e é onde ele mais ajuda: compara o modelo puro com o híbrido usando os seus produtos e o seu mix de clientes.'],
]

function Icone({ tipo }: { tipo: 'xml' | 'ia' | 'anos' | 'simples' | 'passo' }) {
  const comum = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {tipo === 'xml' && <><path {...comum} d="M7 3h7l4 4v14H7z" /><path {...comum} d="M14 3v4h4M10 13l-2 2 2 2M14 13l2 2-2 2" /></>}
      {tipo === 'ia' && <><path {...comum} d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path {...comum} d="M18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z" /></>}
      {tipo === 'anos' && <><path {...comum} d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>}
      {tipo === 'simples' && <><rect {...comum} x="3" y="7" width="18" height="10" rx="5" /><circle {...comum} cx="15" cy="12" r="3" /></>}
      {tipo === 'passo' && <><path {...comum} d="M5 12h14M13 6l6 6-6 6" /></>}
    </svg>
  )
}

/** Desenhos pequenos dentro dos blocos de recursos. */
function Visual({ id }: { id: string }) {
  if (id === 'xml') {
    return (
      <div className="vis vis-xml" aria-hidden="true">
        {['<det nItem="1">', '  <NCM>10063021</NCM>', '  <vProd>860.00</vProd>', '  <pICMS>7.00</pICMS>', '</det>'].map((l, i) => (
          <code key={i}>{l}</code>
        ))}
        <span className="scanner" />
      </div>
    )
  }
  if (id === 'ia') {
    return (
      <div className="vis" aria-hidden="true" style={{ display: 'grid', gap: 14 }}>
        <div className="vis-ia">
          {['Padrão', 'Redução 60%', 'Redução 30%', 'Zero'].map((t, i) => <span key={t} style={{ '--i': i } as CSSProperties}>{t}</span>)}
        </div>
        <div className="vis-resposta">
          <div><strong>Feijão carioca 1 kg</strong><span className="num">NCM 0713.33.19</span></div>
          <span className="selo zero">Alíquota zero</span>
          <p>Cesta básica nacional, Anexo I da LC 214/2025</p>
          <span className="revisar">Aguardando sua revisão</span>
        </div>
      </div>
    )
  }
  if (id === 'anos') {
    const alturas = [30, 46, 46, 52, 58, 64, 72, 90]
    return (
      <div className="vis vis-anos" aria-hidden="true">
        {alturas.map((h, i) => <span key={i} style={{ '--h': `${h}%`, '--i': i } as CSSProperties} />)}
      </div>
    )
  }
  return (
    <div className="vis vis-simples" aria-hidden="true">
      <span>Puro</span><span>Híbrido</span><i />
    </div>
  )
}

interface Props {
  aoDemo: () => void
  aoEntrar: () => void
  logado?: boolean
  semNuvem?: boolean
}

export function Inicio({ aoDemo, aoEntrar, logado, semNuvem }: Props) {
  useEfeitos()
  const linhas = EXEMPLOS.map((e) => ({ ...e, r: simularPorAno(e.produto, 2027) }))
  const [ativo, setAtivo] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setAtivo((a) => (a + 1) % EXEMPLOS.length), 3200)
    return () => clearInterval(t)
  }, [])

  const rotuloEntrar = logado ? 'Abrir meu painel' : 'Entrar'

  return (
    <div className="inicio">
      <CampoDeFluxo />
      <header className="nav-flutuante">
        <Logo href="#topo" />
        <nav aria-label="Seções da página">
          <a href="#recursos">Recursos</a>
          <a href="#como-funciona">Como funciona</a>
          <a href="#datas">Datas</a>
          <a href="#perguntas">Perguntas</a>
        </nav>
        <div className="nav-acoes">
          <BotaoTema />
          {!semNuvem && <button className="botao fantasma pequeno" onClick={aoEntrar}>{rotuloEntrar}</button>}
          <button className="botao principal pequeno" onClick={aoDemo}>Testar grátis</button>
        </div>
      </header>

      <section className="heroi" id="topo">
        <p className="vertical mono" aria-hidden="true">© 2026 Precifica · Reforma Tributária</p>
        <div className="heroi-texto revela">
          <div className="heroi-meta mono">
            <span>Simulador de preços</span>
            <span>Reforma Tributária ↗</span>
          </div>
          <h1 className="display" aria-label="Preço certo para 2027">
            <span aria-hidden="true">Preço</span>
            <span aria-hidden="true" className="brilha">certo</span>
            <span aria-hidden="true">pra 2<i className="estrela">✦</i>27</span>
          </h1>
          <p className="lead">
            A Reforma Tributária muda o imposto de lugar no seu preço. Digite seus produtos, envie uma planilha ou uma foto da nota
            e veja quanto cobrar até 2033 para continuar ganhando o mesmo.
          </p>
          <div className="acoes">
            <button className="botao principal" onClick={aoDemo}>Ver demonstração</button>
            {!semNuvem && (
              <button className="botao-link mono" onClick={aoEntrar}>
                {logado ? 'Abrir meu painel' : 'Usar com a minha empresa'} <span aria-hidden="true">↗</span>
              </button>
            )}
          </div>
          <dl className="numeros">
            <div><dt className="num">{CBS_REF}</dt><dd className="mono">CBS de referência em 2027</dd></div>
            <div><dt className="num">{PARAMETROS.length} anos</dt><dd className="mono">de transição até {ULTIMO_ANO}</dd></div>
            <div><dt className="num">4</dt><dd className="mono">faixas de alíquota</dd></div>
          </dl>
        </div>

        <div className="palco revela" style={{ '--atraso': '120ms' } as CSSProperties}>
          <div className="esfera" aria-hidden="true"><span /><span /></div>
          <svg className="orbita" viewBox="0 0 600 600" aria-hidden="true">
            <ellipse cx="300" cy="300" rx="285" ry="120" transform="rotate(-24 300 300)" />
          </svg>
          <span className="coordenadas mono" aria-hidden="true">X 2027.01<br />Y 2033.12</span>

          <div className="vidro chip-a">
            <span className="mono rotulo">CBS 2027</span>
            <strong className="num">{pct(P2027.cbs)} <small>+ IBS {pct(P2027.ibs)}</small></strong>
          </div>

          <figure className="vidro chip-exemplo" aria-live="polite" aria-label="Exemplo calculado pelo simulador">
            {linhas.map(({ nome, regime, produto, r }, i) => (
              <div key={nome} className={`exemplo ${i === ativo ? 'ativo' : ''}`} aria-hidden={i !== ativo}>
                <span className="mono rotulo">{regime}</span>
                <strong>{nome}</strong>
                <div className="num exemplo-valores">
                  <span className="riscado">{reais(produto.precoVenda)}</span>
                  <span>{reais(r.precoFinal)}</span>
                  <span className={`variacao ${r.variacao > 0 ? 'sobe' : 'desce'}`}>{pct(r.variacao, 1, true)}</span>
                </div>
              </div>
            ))}
            <div className="pontinhos" aria-hidden="true">
              {linhas.map((l, i) => <i key={l.nome} className={i === ativo ? 'ativo' : ''} />)}
            </div>
          </figure>

          <div className="vidro chip-c">
            <span className="mono rotulo">Simples Nacional</span>
            <strong>Puro ou híbrido?</strong>
            <span className="mono seta" aria-hidden="true">↗</span>
          </div>
          <span className="faisca f1" aria-hidden="true">✦</span>
          <span className="faisca f2" aria-hidden="true">✦</span>
        </div>
        <p className="heroi-nota pequeno suave">
          Exemplos com o mesmo lucro de hoje: o serviço sobe porque tem pouca compra para gerar crédito; o comércio pode cobrar
          menos porque passa a recuperar o imposto das compras.
        </p>
      </section>

      <section className="secao" id="recursos">
        <div className="titulo-secao revela">
          <span className="etiqueta">Recursos</span>
          <h2>Tudo o que a conta precisa, em um lugar</h2>
          <p className="suave">Da nota fiscal à decisão, sem planilha e sem juridiquês.</p>
        </div>
        <div className="bento">
          {RECURSOS.map((r, i) => (
            <article key={r.id} className={`cartao luz bloco bloco-${r.id} revela`} style={{ '--atraso': `${i * 90}ms` } as CSSProperties}>
              <div className="bloco-icone"><Icone tipo={r.id as 'xml'} /></div>
              <h3>{r.titulo}</h3>
              <p className="suave pequeno">{r.texto}</p>
              <Visual id={r.id} />
            </article>
          ))}
        </div>
      </section>

      <section className="secao" id="como-funciona">
        <div className="titulo-secao revela">
          <span className="etiqueta">Como funciona</span>
          <h2>Três passos, uma tarde de trabalho</h2>
        </div>
        <ol className="passos">
          {PASSOS.map(([t, d], i) => (
            <li key={t} className="cartao luz revela" style={{ '--atraso': `${i * 110}ms` } as CSSProperties}>
              <span className="passo-num num">0{i + 1}</span>
              <h3>{t}</h3>
              <p className="suave pequeno">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="secao" id="datas">
        <div className="titulo-secao revela">
          <span className="etiqueta">Calendário</span>
          <h2>As datas que mexem no seu preço</h2>
        </div>
        <div className="linha-tempo revela">
          {DATAS.map(([quando, oque, detalhe]) => (
            <div key={quando}>
              <span className="num quando">{quando}</span>
              <strong>{oque}</strong>
              <span className="pequeno suave">{detalhe}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="secao" id="perguntas">
        <div className="titulo-secao revela">
          <span className="etiqueta">Perguntas</span>
          <h2>Dúvidas comuns</h2>
        </div>
        <div className="perguntas revela">
          {PERGUNTAS.map(([p, r], i) => (
            <details key={p} className="pergunta" open={i === 0}>
              <summary>{p}</summary>
              <p className="suave">{r}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="secao">
        <div className="chamada revela">
          <div className="pontos" aria-hidden="true" />
          <span className="chamada-icone"><Icone tipo="anos" /></span>
          <h2>Descubra seu preço de 2027 hoje</h2>
          <p className="suave">A demonstração usa os dados de uma mercearia fictícia e não precisa de cadastro.</p>
          <button className="botao principal" onClick={aoDemo}>Abrir a demonstração</button>
        </div>
      </section>

      <footer className="rodape">
        <div>
          <Logo claro />
          <p>Preços prontos para a Reforma Tributária, a partir dos seus produtos.</p>
        </div>
        <nav aria-label="Rodapé">
          <a href="#recursos">Recursos</a>
          <a href="#como-funciona">Como funciona</a>
          <a href="#datas">Datas</a>
          <a href="#perguntas">Perguntas</a>
        </nav>
        <p className="pequeno rodape-aviso">
          Simulador para apoio à decisão. Os números de 2028 em diante são projeções. Antes de mudar preços ou regime, valide com o seu contador.
        </p>
      </footer>
    </div>
  )
}
