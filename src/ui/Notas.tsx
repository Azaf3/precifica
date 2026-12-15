import { useRef, useState, type DragEvent } from 'react'
import type { EmpresaRegistro, ProdutoRegistro } from '../core/carteira'
import { importar, lerArquivos, type ArquivoXml, type ResultadoImportacao, type ResultadoLeitura } from '../fluxo/importar'
import { ErroDados, type Repositorio } from '../dados/repositorio'
import { Aviso } from './comum'

/**
 * Importação de XMLs. Os arquivos são lidos aqui no navegador; só o resumo
 * (chave, número, data, valor) e os produtos resultantes vão para o banco.
 */

const LIMITE_BYTES = 2 * 1024 * 1024
const LIMITE_ARQUIVOS = 500

interface Props {
  repo: Repositorio
  empresa: EmpresaRegistro
  produtos: ProdutoRegistro[]
  aoImportar: (alterados: ProdutoRegistro[]) => Promise<void>
  aoVerProdutos: () => void
}

interface Relato {
  leitura: ResultadoLeitura
  importacao: ResultadoImportacao
  repetidas: number
  grandes: string[]
}

export function Notas({ repo, empresa, produtos, aoImportar, aoVerProdutos }: Props) {
  const entrada = useRef<HTMLInputElement>(null)
  const [arrastando, setArrastando] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [relato, setRelato] = useState<Relato | null>(null)
  const [erro, setErro] = useState('')

  async function processar(lista: FileList | File[]) {
    const arquivos = [...lista].filter((f) => f.name.toLowerCase().endsWith('.xml'))
    setErro('')
    setRelato(null)
    if (arquivos.length === 0) {
      setErro('Nenhum arquivo .xml encontrado. Selecione os XMLs das notas (não o PDF/DANFE).')
      return
    }
    if (arquivos.length > LIMITE_ARQUIVOS) {
      setErro(`Envie no máximo ${LIMITE_ARQUIVOS} arquivos por vez.`)
      return
    }
    setProcessando(true)
    try {
      const grandes = arquivos.filter((f) => f.size > LIMITE_BYTES).map((f) => f.name)
      const textos: ArquivoXml[] = await Promise.all(
        arquivos.filter((f) => f.size <= LIMITE_BYTES).map(async (f) => ({ nome: f.name, texto: await f.text() })),
      )
      const leitura = lerArquivos(textos, empresa)
      const chaves = await repo.chavesImportadas(empresa.id)
      const repetidas = leitura.notas.filter((n) => chaves.has(n.chave)).length
      const importacao = importar(leitura, produtos, empresa, chaves)
      // Produtos novos ou mesclados são objetos novos; os que não mudaram mantêm a mesma referência.
      const alterados = importacao.produtos.filter((p) => !produtos.includes(p))
      await aoImportar(alterados)
      await repo.registrarNotas(empresa.id, leitura.resumos.filter((r) => !chaves.has(r.chave)))
      setRelato({ leitura, importacao, repetidas, grandes })
    } catch (e) {
      setErro(e instanceof ErroDados ? e.message : 'Algo deu errado ao importar. Nenhuma alteração foi perdida; tente de novo.')
    } finally {
      setProcessando(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  function soltar(e: DragEvent) {
    e.preventDefault()
    setArrastando(false)
    processar(e.dataTransfer.files)
  }

  return (
    <>
      <div className="cabecalho">
        <div>
          <span className="sobre mono">✦ Importação</span>
          <h2>Notas fiscais</h2>
          <p className="suave">Suba os XMLs de compra e de venda de um período típico, de preferência o último mês inteiro.</p>
        </div>
      </div>

      <div
        className={`solta-arquivos ${arrastando ? 'ativo' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        onClick={() => entrada.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && entrada.current?.click()}
        aria-label="Selecionar arquivos XML"
      >
        <span className="upload-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <strong style={{ fontSize: 18 }}>{processando ? 'Lendo as notas...' : 'Arraste os XMLs aqui ou clique para escolher'}</strong>
        <span className="suave pequeno">NF-e e NFC-e. Os arquivos são lidos neste navegador e não são enviados para nenhum servidor.</span>
        <input ref={entrada} type="file" accept=".xml,text/xml,application/xml" multiple hidden onChange={(e) => e.target.files && processar(e.target.files)} />
      </div>

      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {relato && (
        <div className="cartao" style={{ display: 'grid', gap: 16 }}>
          <div className="grade-3">
            <div className="kpi"><span className="suave pequeno">Notas lidas</span><span className="numero-grande">{relato.leitura.notas.length}</span></div>
            <div className="kpi"><span className="suave pequeno">Produtos novos</span><span className="numero-grande">{relato.importacao.novos}</span></div>
            <div className="kpi"><span className="suave pequeno">Produtos atualizados</span><span className="numero-grande">{relato.importacao.atualizados}</span></div>
          </div>
          {relato.repetidas > 0 && <Aviso>{relato.repetidas} nota(s) já tinham sido importadas antes e não foram somadas de novo.</Aviso>}
          {relato.grandes.length > 0 && <Aviso tipo="erro">Arquivos acima de 2 MB ignorados: {relato.grandes.join(', ')}</Aviso>}
          {relato.leitura.recusados.length > 0 && (
            <Aviso tipo="erro">
              <strong>{relato.leitura.recusados.length} arquivo(s) não entraram:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {relato.leitura.recusados.slice(0, 8).map((r) => <li key={r.nome}>{r.nome}: {r.motivo}</li>)}
              </ul>
            </Aviso>
          )}
          {relato.importacao.avisos.length > 0 && (
            <Aviso>
              <strong>Para conferir:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {relato.importacao.avisos.slice(0, 8).map((a, i) => <li key={i}>{a.descricao}: {a.texto}</li>)}
              </ul>
            </Aviso>
          )}
          <div><button className="botao principal" onClick={aoVerProdutos}>Revisar os produtos</button></div>
        </div>
      )}

      {repo.modo === 'demo' && !relato && (
        <p className="pequeno suave">
          Na demonstração, 6 notas fictícias de uma mercearia já foram importadas. Você pode subir outros XMLs de teste,
          mas eles só entram se tiverem o CNPJ da empresa de exemplo.
        </p>
      )}
    </>
  )
}
