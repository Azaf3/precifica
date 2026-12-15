import { resumirRegular, type EmpresaRegistro, type ProdutoRegistro } from '../core/carteira'
import { pct, reais } from '../core/formatar'
import { IBS_CHEIO_ESTIMADO, PARAMETROS } from '../core/parametros'
import type { Secao } from './Painel'
import { Aviso, Selo } from './comum'

/**
 * Resultado principal para empresas do regime regular: quanto o faturamento
 * (e cada preço) precisa mudar em cada ano para manter o lucro de hoje.
 */

interface Props {
  empresa: EmpresaRegistro
  produtos: ProdutoRegistro[]
  irPara: (s: Secao) => void
}

export function Projecao({ empresa, produtos, irPara }: Props) {
  if (empresa.regime === 'simples') {
    return (
      <>
        <h2>Preços até 2033</h2>
        <div className="cartao" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p>
            No Simples, a grande decisão é se a CBS e o IBS ficam dentro do DAS (puro) ou são pagos por fora (híbrido).
            O preço de cada produto depende dessa escolha.
          </p>
          <button className="botao principal" onClick={() => irPara('simples')}>Comparar puro e híbrido</button>
        </div>
      </>
    )
  }

  const r = resumirRegular(produtos, empresa)

  if (r.produtos.length === 0) {
    return (
      <>
        <h2>Preços até 2033</h2>
        <div className="cartao" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p>Para simular, é preciso ter produtos com preço, custo de compra e volume vendido.</p>
          <button className="botao principal" onClick={() => irPara(produtos.length ? 'produtos' : 'notas')}>
            {produtos.length ? 'Completar os produtos' : 'Adicionar produtos'}
          </button>
        </div>
      </>
    )
  }

  const a2027 = r.anos.find((a) => a.ano === 2027)!
  const maxAbs = Math.max(0.01, ...r.anos.map((a) => Math.abs(a.variacao)))
  const sobe = a2027.variacao > 0

  return (
    <>
      <div className="cabecalho">
        <div>
          <span className="sobre mono">✦ Para manter o lucro de hoje em 2027</span>
          <h2>
            {sobe ? 'Seu faturamento precisa subir' : 'Seu faturamento pode cair'}{' '}
            <span className={sobe ? 'sobe' : 'desce'}>{pct(Math.abs(a2027.variacao))}</span>
          </h2>
          <p className="suave">
            {sobe
              ? 'Sem esse ajuste, o lucro por unidade diminui.'
              : 'Você mantém o mesmo lucro cobrando menos do cliente, porque passa a recuperar o tributo das compras.'}
          </p>
        </div>
      </div>

      {r.foraDaSimulacao.length > 0 && (
        <Aviso>
          {r.foraDaSimulacao.length} produto(s) ficaram de fora por falta de custo de compra ou de volume.{' '}
          <a href="#app" onClick={(e) => { e.preventDefault(); irPara('produtos') }}>Completar agora</a>
        </Aviso>
      )}

      <div className="grade-3">
        <div className="cartao luz kpi">
          <span className="rotulo-kpi mono">Faturamento do período, hoje</span>
          <span className="numero-grande" style={{ fontSize: 'clamp(26px,4vw,36px)' }}>{reais(a2027.faturamentoHoje)}</span>
        </div>
        <div className="cartao luz kpi">
          <span className="rotulo-kpi mono">Necessário em 2027 (com CBS/IBS)</span>
          <span className="numero-grande" style={{ fontSize: 'clamp(26px,4vw,36px)' }}>{reais(a2027.faturamentoNecessario)}</span>
        </div>
        <div className={`cartao luz kpi kpi-destaque ${sobe ? 'kpi-sobe' : 'kpi-desce'}`}>
          <span className="rotulo-kpi mono">Diferença no período</span>
          <span className={`numero-grande ${sobe ? 'sobe' : 'desce'}`} style={{ fontSize: 'clamp(26px,4vw,36px)' }}>
            {sobe ? '+' : '−'}{reais(Math.abs(a2027.faturamentoNecessario - a2027.faturamentoHoje))}
          </span>
        </div>
      </div>

      <section className="cartao luz" style={{ display: 'grid', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h3>Variação do total cobrado do cliente, ano a ano</h3>
          <span className="pequeno suave">Barras listradas são projeção (alíquota ainda não oficial)</span>
        </div>
        <div className="anos">
          {r.anos.map((a) => {
            const largura = (Math.abs(a.variacao) / maxAbs) * 50
            const p = PARAMETROS.find((x) => x.ano === a.ano)!
            return (
              <div className="ano-linha" key={a.ano} title={p.fonte}>
                <span className="num">{a.ano}</span>
                <div className="ano-barra" role="img" aria-label={`${a.ano}: ${pct(a.variacao, 1, true)}${a.estimado ? ', projeção' : ''}`}>
                  <span className="meio" />
                  <div
                    className={a.estimado ? 'estimado' : ''}
                    style={{
                      left: a.variacao >= 0 ? '50%' : `${50 - largura}%`,
                      width: `${largura}%`,
                      backgroundColor: a.variacao >= 0 ? 'var(--sobe)' : 'var(--desce)',
                    }}
                  />
                </div>
                <span className={`num dir ${a.variacao > 0 ? 'sobe' : a.variacao < 0 ? 'desce' : 'suave'}`} style={{ textAlign: 'right' }}>
                  {pct(a.variacao, 1, true)}
                </span>
              </div>
            )
          })}
        </div>
        <p className="pequeno suave">
          2026 é ano de teste (sem mudança no preço). 2027 usa a alíquota oficial. De 2028 em diante, os números seguem a
          projeção do IBS cheio em {pct(IBS_CHEIO_ESTIMADO)} e mudam quando o Senado fixar as alíquotas de cada ano.
        </p>
      </section>

      <section style={{ display: 'grid', gap: 12 }}>
        <h3>Preço por produto para manter o lucro</h3>
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th>Na Reforma</th>
                <th className="dir">Hoje</th>
                <th className="dir">2027, total</th>
                <th className="dir">Variação</th>
                <th className="dir">2033</th>
              </tr>
            </thead>
            <tbody>
              {r.produtos
                .slice()
                .sort((x, y) => y.anos[1].variacao - x.anos[1].variacao)
                .map(({ produto, anos }) => {
                  const a27 = anos.find((x) => x.ano === 2027)!
                  const a33 = anos.find((x) => x.ano === 2033)!
                  return (
                    <tr key={produto.id}>
                      <td>{produto.descricao}</td>
                      <td><Selo tratamento={produto.tratamentoVenda} /></td>
                      <td className="dir num">{reais(produto.precoVenda)}</td>
                      <td className="dir num"><strong>{reais(a27.precoFinal)}</strong></td>
                      <td className={`dir num ${a27.variacao > 0 ? 'sobe' : 'desce'}`}>{pct(a27.variacao, 1, true)}</td>
                      <td className={`dir num ${a33.variacao > 0 ? 'sobe' : 'desce'}`}>{pct(a33.variacao, 1, true)}</td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
        <p className="pequeno suave">
          "Total" é o que o cliente paga: o preço base mais CBS e IBS destacados na nota. O lucro por unidade é o mesmo de hoje em todos os anos.
        </p>
      </section>
    </>
  )
}
