import { useEffect, useState } from 'react'

/**
 * Tema claro/escuro. A escolha fica salva neste navegador; sem escolha, abre no
 * claro (tema principal). O index.html aplica o tema antes do React carregar,
 * para a página não piscar na cor errada.
 */

type Tema = 'escuro' | 'claro'
const CHAVE = 'precifica-tema'

function temaAtual(): Tema {
  return document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'
}

export function BotaoTema() {
  const [tema, setTema] = useState<Tema>(temaAtual)

  useEffect(() => {
    document.documentElement.dataset.tema = tema
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'claro' ? '#f4f1fc' : '#0c0a14')
  }, [tema])

  function trocar() {
    const novo: Tema = tema === 'escuro' ? 'claro' : 'escuro'
    setTema(novo)
    try {
      localStorage.setItem(CHAVE, novo)
    } catch {
      /* sem localStorage: vale só nesta visita */
    }
  }

  const proximo = tema === 'escuro' ? 'claro' : 'escuro'
  return (
    <button className="botao-tema" onClick={trocar} aria-label={`Mudar para tema ${proximo}`} title={`Tema ${proximo}`}>
      {tema === 'escuro' ? (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((g) => (
            <line key={g} x1="12" y1="2.5" x2="12" y2="5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" transform={`rotate(${g} 12 12)`} />
          ))}
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}
