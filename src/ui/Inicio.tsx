import { simularPorAno } from '../core/calculo'
import { pct, reais } from '../core/formatar'
import type { ProdutoRegular } from '../core/tipos'

/**
 * Página pública do produto. A "nota" à direita é calculada na hora pelo
 * próprio motor, com dois casos de exemplo, para mostrar o resultado real.
 */

const EXEMPLOS: { nome: string; regime: string; produto: ProdutoRegular }[] = [
  {
    nome: 'Consultoria, 10 horas',
    regime: 'Lucro Presumido · ISS 5%',
    produto: {
      precoVenda: 1500,
      custoCompra: 300,
      venda: { icms: 0.05, pis: 0.0065, cofins: 0.03 },
      compra: { icms: 0, pis: 0, cofins: 0 },
      creditaPisCofinsHoje: false,
      creditaIcms: false,
      tratamentoVenda: 'padrao',
      tratamentoCompra: 'padrao',
    },
  },
  {
    nome: 'Refrigerante 2L',
    regime: 'Lucro Real · ICMS 20%',
    produto: {
      precoVenda: 9.99,
      custoCompra: 6.4,
      venda: { icms: 0.2, pis: 0.0165, cofins: 0.076 },
      compra: { icms: 0.2, pis: 0.0165, cofins: 0.076 },
      creditaPisCofinsHoje: true,
      creditaIcms: true,
      tratamentoVenda: 'padrao',
      tratamentoCompra: 'padrao',
    },
  },
]

const PASSOS = [
  ['Suba os XMLs', 'Notas de compra e de venda do último mês. A leitura acontece no seu navegador; os arquivos não saem do computador.'],
  ['Confira a classificação', 'Regras por NCM e IA sugerem se cada item paga a alíquota cheia, tem redução de 60%, de 30% ou é alíquota zero.'],
  ['Veja o preço de cada ano', 'Quanto cobrar de 2026 a 2033 para manter o mesmo lucro, e se o Simples puro ou o híbrido deixa você mais competitivo.'],
]

const DATAS = [
  ['1º jan 2027', 'CBS substitui PIS e Cofins', 'Referência de 10,5% fixada pela Resolução do Senado nº 61/2026'],
  ['1 a 31 mar 2027', 'Nova janela do Simples', 'Quem optar pelo híbrido recolhe por fora a partir do 2º semestre'],
  ['2029 a 2032', 'ICMS e ISS caem 10% ao ano', 'O IBS entra no lugar, aos poucos'],
  ['2033', 'Fim da transição', 'Só CBS e IBS sobre o consumo'],
]

interface Props {
  aoDemo: () => void
  aoEntrar: () => void
  logado?: boolean
  semNuvem?: boolean
}

export function Inicio({ aoDemo, aoEntrar, logado, semNuvem }: Props) {
  const linhas = EXEMPLOS.map((e) => ({ ...e, r: simularPorAno(e.produto, 2027) }))

  return (
    <div className="inicio">
      <header className="topo">
        <div className="marca">Precifica<span>2027</span></div>
        {!semNuvem && (
          <button className="botao fantasma" onClick={aoEntrar}>{logado ? 'Abrir meu painel' : 'Entrar'}</button>
        )}
      </header>

      <section className="heroi">
        <div className="heroi-texto">
          <h1>Quanto o seu preço precisa mudar com a Reforma Tributária</h1>
          <p className="lead">
            A CBS entra em janeiro de 2027. Suba as notas fiscais da sua empresa e veja, produto por produto,
            o preço que mantém o seu lucro em cada ano até 2033.
          </p>
          <div className="acoes">
            <button className="botao principal" onClick={aoDemo}>Ver com dados de exemplo</button>
            {!semNuvem && (
              <button className="botao" onClick={aoEntrar}>{logado ? 'Abrir meu painel' : 'Usar com a minha empresa'}</button>
            )}
          </div>
          {semNuvem && <p className="pequeno suave">Versão de demonstração: o login não está configurado neste endereço.</p>}
        </div>

        <figure className="nota-exemplo" aria-label="Exemplo de resultado calculado pelo simulador">
          <div className="nota-topo">
            <span>Simulação 2027</span>
            <span className="num">CBS 10,4% + IBS 0,1%</span>
          </div>
          {linhas.map(({ nome, regime, produto, r }) => (
            <div className="nota-linha" key={nome}>
              <div>
                <strong>{nome}</strong>
                <span className="pequeno suave">{regime}</span>
              </div>
              <div className="nota-valores num">
                <span className="suave">{reais(produto.precoVenda)}</span>
                <span aria-hidden>→</span>
                <strong>{reais(r.precoFinal)}</strong>
                <span className={r.variacao > 0 ? 'sobe' : 'desce'}>{pct(r.variacao, 1, true)}</span>
              </div>
            </div>
          ))}
          <figcaption className="pequeno suave">
            Casos de exemplo, mesmo lucro de hoje. O serviço sobe porque tem pouca compra para gerar crédito;
            a revenda cai porque passa a recuperar o tributo das compras.
          </figcaption>
        </figure>
      </section>

      <section className="faixa">
        <div className="faixa-conteudo passos">
          {PASSOS.map(([titulo, texto], i) => (
            <div key={titulo}>
              <span className="passo-num num">{i + 1}</span>
              <h3>{titulo}</h3>
              <p className="suave">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="secao">
        <h2>As datas que mexem no seu preço</h2>
        <div className="linha-tempo">
          {DATAS.map(([quando, oque, detalhe]) => (
            <div key={quando}>
              <span className="num quando">{quando}</span>
              <strong>{oque}</strong>
              <span className="pequeno suave">{detalhe}</span>
            </div>
          ))}
        </div>
      </section>

      <footer className="rodape pequeno suave">
        Precifica é um simulador. Os números de 2028 em diante são projeções e mudam quando saírem as alíquotas oficiais.
        Antes de mudar preços ou de regime, valide com o seu contador.
      </footer>
    </div>
  )
}
