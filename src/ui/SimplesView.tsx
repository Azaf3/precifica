import { DAS_PADRAO, resumirSimples, type EmpresaRegistro, type ProdutoRegistro } from '../core/carteira'
import { pct, reais } from '../core/formatar'
import type { Secao } from './Painel'
import { Aviso, Barra } from './comum'

/**
 * Comparador do Simples Nacional: puro (tudo no DAS) x híbrido (CBS/IBS por fora).
 * A recomendação considera a carteira inteira, pesando cada produto pelo volume.
 */

interface Props {
  empresa: EmpresaRegistro
  produtos: ProdutoRegistro[]
  irPara: (s: Secao) => void
}

export function SimplesView({ empresa, produtos, irPara }: Props) {
  if (empresa.regime !== 'simples') {
    return (
      <>
        <h2>Simples: puro ou híbrido</h2>
        <div className="cartao" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p>Esta comparação é para empresas do Simples Nacional. Sua empresa está cadastrada em outro regime.</p>
          <p className="suave pequeno">Quer ver como ficaria se ela fosse do Simples? Mude o regime em "Empresa" e volte aqui.</p>
          <button className="botao" onClick={() => irPara('empresa')}>Abrir dados da empresa</button>
        </div>
      </>
    )
  }

  const r = resumirSimples(produtos, empresa)
  if (r.produtos.length === 0) {
    return (
      <>
        <h2>Simples: puro ou híbrido</h2>
        <div className="cartao" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
          <p>Para comparar, é preciso ter produtos com preço, custo de compra e volume vendido.</p>
          <button className="botao principal" onClick={() => irPara(produtos.length ? 'produtos' : 'notas')}>
            {produtos.length ? 'Completar os produtos' : 'Adicionar produtos'}
          </button>
        </div>
      </>
    )
  }

  const hibrido = r.recomendado === 'hibrido'
  const empate = r.vantagem < 0.005
  const maior = Math.max(r.totalPuro, r.totalHibrido)

  return (
    <>
      <div className="cabecalho">
        <div>
          <span className="sobre mono">✦ Recomendação para 2027 · {pct(r.vendasParaEmpresas, 0)} das vendas para empresas</span>
          <h2>
            {empate ? 'Os dois modelos empatam: fique no ' : 'Vale mais o '}
            <span style={{ color: 'var(--destaque)' }}>{hibrido && !empate ? 'Simples híbrido' : 'Simples puro'}</span>
          </h2>
        </div>
      </div>

      <div className="grade-2">
        <div className="cartao luz cartao-destaque" style={{ display: 'grid', gap: 14 }}>
          <h3>Custo para os seus clientes no período</h3>
          <Barra valor={r.totalPuro} maximo={maior} cor={!hibrido || empate ? 'var(--destaque)' : 'var(--apagado)'} rotulo={<>Puro: <span className="num">{reais(r.totalPuro)}</span></>} />
          <Barra valor={r.totalHibrido} maximo={maior} cor={hibrido && !empate ? 'var(--destaque)' : 'var(--apagado)'} rotulo={<>Híbrido: <span className="num">{reais(r.totalHibrido)}</span></>} />
          <p className="pequeno suave">
            Custo depois do crédito que o cliente empresa aproveita, mantendo o seu lucro igual ao de hoje nos dois modelos.
            {!empate && <> Diferença: <strong className="num">{pct(r.vantagem)}</strong> a favor do {hibrido ? 'híbrido' : 'puro'}.</>}
          </p>
        </div>
        <div className="cartao" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          <h3>Como ler</h3>
          <p className="suave pequeno"><strong style={{ color: 'var(--texto)' }}>Puro:</strong> CBS e IBS continuam no DAS. O preço não ganha tributo por fora, mas o cliente empresa recupera pouco crédito e você não toma crédito nas compras.</p>
          <p className="suave pequeno"><strong style={{ color: 'var(--texto)' }}>Híbrido:</strong> CBS e IBS saem do DAS e vão destacados na nota. O cliente empresa recupera tudo e você passa a tomar crédito nas compras, mas o consumidor final vê o tributo somado ao preço.</p>
        </div>
      </div>

      <Aviso>
        A próxima janela para escolher o híbrido vai de 1º a 31 de março de 2027, valendo a partir do segundo semestre.
        Quem não fizer nada continua no puro. {empresa.aliquotaDas === null && `Usando DAS de ${pct(DAS_PADRAO)}: informe o seu em "Empresa" para um resultado mais fiel.`}
      </Aviso>

      <section style={{ display: 'grid', gap: 12 }}>
        <h3>Produto a produto</h3>
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th className="dir">Vendas p/ empresas</th>
                <th className="dir">Consumidor: puro</th>
                <th className="dir">Consumidor: híbrido</th>
                <th className="dir">Empresa: puro</th>
                <th className="dir">Empresa: híbrido</th>
                <th>Melhor</th>
              </tr>
            </thead>
            <tbody>
              {r.produtos.map(({ produto, comparacao: c }) => (
                <tr key={produto.id}>
                  <td>{produto.descricao}</td>
                  <td className="dir num">{pct(produto.paraEmpresas, 0)}</td>
                  <td className="dir num">{reais(c.puro.custoParaConsumidor)}</td>
                  <td className="dir num">{reais(c.hibrido.custoParaConsumidor)}</td>
                  <td className="dir num">{reais(c.puro.custoParaEmpresa)}</td>
                  <td className="dir num">{reais(c.hibrido.custoParaEmpresa)}</td>
                  <td><span className="selo" style={{ color: 'var(--destaque)' }}>{c.recomendado === 'hibrido' ? 'Híbrido' : 'Puro'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
