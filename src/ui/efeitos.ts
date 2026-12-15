import { useEffect } from 'react'

/**
 * Efeitos visuais leves, ligados uma vez por tela:
 * - .revela: aparece com fade quando entra na tela
 * - .luz: a borda do cartão brilha onde o mouse está
 * Para quem pede menos movimento, o brilho do mouse fica desligado (a entrada continua, sem deslocamento).
 */
export function useEfeitos(dependencia?: unknown) {
  useEffect(() => {
    const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches
    const blocos = document.querySelectorAll<HTMLElement>('.revela:not(.visivel)')
    let observador: IntersectionObserver | null = null
    if (!('IntersectionObserver' in window)) {
      blocos.forEach((b) => b.classList.add('visivel'))
    } else {
      observador = new IntersectionObserver(
        (entradas) => {
          for (const e of entradas) {
            if (e.isIntersecting) {
              e.target.classList.add('visivel')
              observador?.unobserve(e.target)
            }
          }
        },
        { threshold: 0.12 },
      )
      blocos.forEach((b) => observador!.observe(b))
    }

    const mover = (ev: PointerEvent) => {
      const alvo = (ev.target as HTMLElement | null)?.closest<HTMLElement>('.luz')
      if (!alvo) return
      const r = alvo.getBoundingClientRect()
      alvo.style.setProperty('--mx', `${ev.clientX - r.left}px`)
      alvo.style.setProperty('--my', `${ev.clientY - r.top}px`)
    }
    if (!reduzir) document.addEventListener('pointermove', mover, { passive: true })

    return () => {
      observador?.disconnect()
      document.removeEventListener('pointermove', mover)
    }
  }, [dependencia])
}
