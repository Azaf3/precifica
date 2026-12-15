import { useState } from 'react'
import { resumirRegular, resumirSimples, type EmpresaRegistro, type ProdutoRegistro } from '../core/carteira'
import { mascararCnpj } from '../core/cnpj'
import { pct, reais } from '../core/formatar'
import { NOME_TRATAMENTO, PARAMETROS } from '../core/parametros'
import { PARCELA_PIS_COFINS_PADRAO } from '../core/simples'
import { NOME_REGIME } from './nomes'

/**
 * Relatório para levar ao contador: resultado, premissas e a fonte de cada
 * alíquota. Feito para imprimir ou salvar em PDF pelo próprio navegador.
 */

export function Relatorio({ empresa, produtos }: { empresa: EmpresaRegistro; produtos: ProdutoRegistro[] }) {
  const [hoje] = useState(() => new Date().toLocaleDateString('pt-BR'))
  const simples = empresa.regime === 'simples'
  const regular = !simples ? resumirRegular(produtos, empresa) : null
  const comp = simples ? resumirSimples(produtos, empresa) : null
  const qtd = regular?.produtos.length ?? comp?.produtos.length ?? 0
  const revisados = produtos.filter((p) => p.revisado).length

  return (
    <>
      <div className="cabecalho nao-imprimir">
        <div>
          <span className="sobre mono">✦ Para o contador</span>
          <h2>Relatório</h2>
          <p className="suave">Resumo para conferir com o contador. Use "Salvar como PDF" na janela de impressão.</p>
        </div>
        <button className="botao principal" onClick={() => window.print()}>Imprimir ou salvar PDF</button>
      </div>

      <article className="cartao" style={{ display: 'grid', gap: 20 }}>
        <header style={{ display: 'grid', gap: 4 }}>
          <span className="pequeno suave">Precifica 2027 · simulação de {hoje}</span>
          <h2>{empresa.nome}</h2>
          <span className="suave num">{mascararCnpj(empresa.cnpj)} · {NOME_REGIME[empresa.regime]}{simples && empresa.aliquotaDas !== null ? ` · DAS ${pct(empresa.aliquotaDas)}` : ''}</span>
        </header>

        {qtd === 0 ? (
          <p>Ainda não há produtos completos (preço, custo e volume) para gerar o relatório.</p>
        ) : regular ? (
          <section style={{ display: 'grid', gap: 8 }}>
            <h3>Resultado</h3>
            {(() => {
              const a = regular.anos.find((x) => x.ano === 2027)!
              return (
                <p>
                  Para manter o mesmo lucro por unidade em 2027, o total cobrado dos clientes{' '}
                  {a.variacao >= 0 ? 'precisa subir' : 'pode cair'} <strong className="num">{pct(Math.abs(a.variacao))}</strong> no
                  conjunto dos produtos ({reais(a.faturamentoHoje)} para {reais(a.faturamentoNecessario)} no período importado).
                </p>
              )
            })()}
          </section>
        ) : (
          <section style={{ display: 'grid', gap: 8 }}>
            <h3>Resultado</h3>
            <p>
              Com {pct(comp!.vendasParaEmpresas, 0)} das vendas para empresas, o modelo que deixa os produtos mais baratos
              para os clientes em 2027 é o <strong>{comp!.recomendado === 'hibrido' ? 'Simples híbrido' : 'Simples puro'}</strong>
              {comp!.vantagem >= 0.005 ? <>, com diferença de <strong className="num">{pct(comp!.vantagem)}</strong></> : ', com diferença desprezível'}.
            </p>
          </section>
        )}

        <section style={{ display: 'grid', gap: 8 }}>
          <h3>Produtos considerados</h3>
          <p className="pequeno suave">{qtd} produto(s) simulados, {revisados} revisado(s) manualmente.</p>
          <div className="tabela-rolagem">
            <table>
              <thead>
                <tr>
                  <th>Produto</th><th>NCM</th><th>Tratamento</th><th className="dir">Preço hoje</th>
                  {regular && <th className="dir">Total 2027</th>}
                  {comp && <th>Modelo melhor</th>}
                </tr>
              </thead>
              <tbody>
                {regular?.produtos.map(({ produto, anos }) => (
                  <tr key={produto.id}>
                    <td>{produto.descricao}</td><td className="num">{produto.ncm}</td>
                    <td>{NOME_TRATAMENTO[produto.tratamentoVenda]}</td>
                    <td className="dir num">{reais(produto.precoVenda)}</td>
                    <td className="dir num">{reais(anos.find((x) => x.ano === 2027)!.precoFinal)}</td>
                  </tr>
                ))}
                {comp?.produtos.map(({ produto, comparacao }) => (
                  <tr key={produto.id}>
                    <td>{produto.descricao}</td><td className="num">{produto.ncm}</td>
                    <td>{NOME_TRATAMENTO[produto.tratamentoVenda]}</td>
                    <td className="dir num">{reais(produto.precoVenda)}</td>
                    <td>{comparacao.recomendado === 'hibrido' ? 'Híbrido' : 'Puro'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ display: 'grid', gap: 8 }}>
          <h3>Alíquotas usadas</h3>
          <div className="tabela-rolagem">
            <table>
              <thead><tr><th>Ano</th><th className="dir">CBS</th><th className="dir">IBS</th><th className="dir">ICMS/ISS</th><th>Fonte</th></tr></thead>
              <tbody>
                {PARAMETROS.map((p) => (
                  <tr key={p.ano}>
                    <td className="num">{p.ano}{p.estimado ? '*' : ''}</td>
                    <td className="dir num">{pct(p.cbs, 2)}</td>
                    <td className="dir num">{pct(p.ibs, 2)}</td>
                    <td className="dir num">{pct(p.fatorLegado, 0)}</td>
                    <td className="pequeno">{p.fonte}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pequeno suave">* Projeção. ICMS/ISS indica quanto do tributo atual ainda existe no ano.</p>
        </section>

        <section style={{ display: 'grid', gap: 6 }}>
          <h3>Premissas</h3>
          <ul className="suave pequeno" style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
            <li>O lucro por unidade de hoje é mantido em todos os anos.</li>
            <li>Fornecedores retiram PIS/Cofins do preço quando esses tributos deixam de existir (repasse neutro).</li>
            <li>CBS e IBS calculados por fora, sobre o valor sem ICMS/ISS.</li>
            <li>Preços, custos e volumes vêm da média das notas importadas ou do que foi informado à mão.</li>
            <li>Produtos sem nota fiscal usam impostos típicos de hoje: ICMS de 18% (produto) ou ISS de 5% (serviço), além do PIS/Cofins do regime.</li>
            {simples && <li>No Simples, a parte de PIS/Cofins dentro do DAS foi estimada em {pct(PARCELA_PIS_COFINS_PADRAO)}, como nos Anexos I e III.</li>}
          </ul>
        </section>

        <footer className="pequeno suave" style={{ borderTop: '1px solid var(--linha)', paddingTop: 12 }}>
          Simulação para apoio à decisão. Não substitui a análise do contador sobre a operação da empresa.
        </footer>
      </article>
    </>
  )
}
