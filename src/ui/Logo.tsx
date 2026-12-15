/**
 * Marca do Precifica.
 * Símbolo: etiqueta de preço com o furo em forma de estrela de quatro pontas (o ✦ que se repete no site).
 * Nome: "precifica" em minúsculas, com os pingos dos "i" trocados por losangos na cor de destaque.
 */

export function Simbolo({ tamanho = 28 }: { tamanho?: number }) {
  return (
    <svg className="simbolo" viewBox="0 0 32 32" width={tamanho} height={tamanho} aria-hidden="true">
      <defs>
        <linearGradient id="grad-simbolo" x1="4" y1="28" x2="28" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4c2bd9" />
          <stop offset=".55" stopColor="#7c5cff" />
          <stop offset="1" stopColor="#c4b2ff" />
        </linearGradient>
      </defs>
      <path
        fill="url(#grad-simbolo)"
        fillRule="evenodd"
        d="M4.7 14 14 4.7A2.4 2.4 0 0 1 15.7 4H25.6A2.4 2.4 0 0 1 28 6.4v9.9a2.4 2.4 0 0 1-.7 1.7L18 27.3a2.4 2.4 0 0 1-3.4 0L4.7 17.4a2.4 2.4 0 0 1 0-3.4ZM22 6.6c.35 2.6.75 3 3.4 3.4-2.65.4-3.05.8-3.4 3.4-.35-2.6-.75-3-3.4-3.4 2.65-.4 3.05-.8 3.4-3.4Z"
      />
    </svg>
  )
}

/** "precifica" com os pingos dos i em losango. Lido por leitores de tela como "Precifica". */
export function Logo({ href, aoClicar, claro }: { href?: string; aoClicar?: () => void; claro?: boolean }) {
  const conteudo = (
    <>
      <Simbolo />
      <span className="palavra" aria-hidden="true">
        prec<span className="i">ı</span>f<span className="i">ı</span>ca
      </span>
      <span className="so-leitor">Precifica</span>
    </>
  )
  const classe = `logo ${claro ? 'logo-claro' : ''}`
  if (aoClicar) {
    return (
      <button type="button" className={classe} onClick={aoClicar} aria-label="Precifica, voltar ao início">
        {conteudo}
      </button>
    )
  }
  if (href) return <a className={classe} href={href} aria-label="Precifica, início">{conteudo}</a>
  return <div className={classe}>{conteudo}</div>
}
