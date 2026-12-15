import { useEffect, useRef } from 'react'

/**
 * Flow field de fundo: partículas que seguem um campo de ruído suave e deixam
 * rastros finos que somem devagar. Fica atrás de tudo e não recebe cliques.
 *
 * Cuidados de desempenho:
 * - quantidade de partículas proporcional à área da tela (com teto);
 * - densidade de pixels limitada a 1,5;
 * - para quando a aba fica oculta;
 * - quem pede menos movimento no sistema vê o campo bem mais lento.
 */

// ---------- ruído de valor 3D (suave, sem dependências) ----------
function hash(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const suave = (t: number) => t * t * (3 - 2 * t)
const mistura = (a: number, b: number, t: number) => a + (b - a) * t

function ruido(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z)
  const xf = suave(x - xi), yf = suave(y - yi), zf = suave(z - zi)
  const v = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz)
  const x00 = mistura(v(0, 0, 0), v(1, 0, 0), xf), x10 = mistura(v(0, 1, 0), v(1, 1, 0), xf)
  const x01 = mistura(v(0, 0, 1), v(1, 0, 1), xf), x11 = mistura(v(0, 1, 1), v(1, 1, 1), xf)
  return mistura(mistura(x00, x10, yf), mistura(x01, x11, yf), zf)
}

interface Particula { x: number; y: number; px: number; py: number; vida: number }

export function CampoDeFluxo({ intensidade = 1 }: { intensidade?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const lento = matchMedia('(prefers-reduced-motion: reduce)').matches
    const velocidade = lento ? 0.35 : 1
    const escala = 0.0016 // quanto maior, mais "curvas" no campo
    let largura = 0, altura = 0, dpr = 1
    let particulas: Particula[] = []
    let cor = '108, 70, 255'
    let quadro = 0
    let tempo = Math.random() * 100
    const mouse = { x: -9999, y: -9999 }

    function lerCor() {
      const tema = document.documentElement.dataset.tema
      cor = tema === 'escuro' ? '190, 170, 255' : '108, 70, 255'
    }

    function nova(): Particula {
      const x = Math.random() * largura, y = Math.random() * altura
      return { x, y, px: x, py: y, vida: 80 + Math.random() * 220 }
    }

    function dimensionar() {
      dpr = Math.min(1.5, devicePixelRatio || 1)
      largura = innerWidth
      altura = innerHeight
      canvas!.width = Math.floor(largura * dpr)
      canvas!.height = Math.floor(altura * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const total = Math.floor(Math.min(900, (largura * altura) / 2200) * intensidade)
      particulas = Array.from({ length: total }, nova)
      ctx!.clearRect(0, 0, largura, altura)
    }

    function passo() {
      // apaga um pouco do quadro anterior: é isso que vira rastro
      ctx!.globalCompositeOperation = 'destination-out'
      ctx!.fillStyle = 'rgba(0,0,0,0.06)'
      ctx!.fillRect(0, 0, largura, altura)
      ctx!.globalCompositeOperation = 'source-over'

      ctx!.lineWidth = 0.9
      ctx!.strokeStyle = `rgba(${cor}, ${0.28 * Math.max(0.5, intensidade)})`
      ctx!.beginPath()
      tempo += 0.0016 * velocidade
      for (const p of particulas) {
        const angulo = ruido(p.x * escala, p.y * escala, tempo) * Math.PI * 4
        let vx = Math.cos(angulo) * 1.1 * velocidade
        let vy = Math.sin(angulo) * 1.1 * velocidade
        // desvio suave perto do mouse
        const dx = p.x - mouse.x, dy = p.y - mouse.y
        const d2 = dx * dx + dy * dy
        if (d2 < 22000) {
          const f = (1 - d2 / 22000) * 1.6 * velocidade
          const d = Math.sqrt(d2) || 1
          vx += (dx / d) * f
          vy += (dy / d) * f
        }
        p.px = p.x
        p.py = p.y
        p.x += vx
        p.y += vy
        p.vida--
        if (p.vida <= 0 || p.x < -5 || p.x > largura + 5 || p.y < -5 || p.y > altura + 5) {
          Object.assign(p, nova())
          continue
        }
        ctx!.moveTo(p.px, p.py)
        ctx!.lineTo(p.x, p.y)
      }
      ctx!.stroke()
      quadro = requestAnimationFrame(passo)
    }

    const aoMudarTamanho = () => dimensionar()
    const aoMover = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY }
    const aoSair = () => { mouse.x = -9999; mouse.y = -9999 }
    const aoVisibilidade = () => {
      cancelAnimationFrame(quadro)
      if (!document.hidden) quadro = requestAnimationFrame(passo)
    }
    const observadorTema = new MutationObserver(() => {
      lerCor()
      ctx!.clearRect(0, 0, largura, altura)
    })

    lerCor()
    dimensionar()
    quadro = requestAnimationFrame(passo)
    addEventListener('resize', aoMudarTamanho)
    addEventListener('pointermove', aoMover, { passive: true })
    document.addEventListener('pointerleave', aoSair)
    document.addEventListener('visibilitychange', aoVisibilidade)
    observadorTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] })

    return () => {
      cancelAnimationFrame(quadro)
      removeEventListener('resize', aoMudarTamanho)
      removeEventListener('pointermove', aoMover)
      document.removeEventListener('pointerleave', aoSair)
      document.removeEventListener('visibilitychange', aoVisibilidade)
      observadorTema.disconnect()
    }
  }, [intensidade])

  return <canvas ref={ref} className="campo-fluxo" aria-hidden="true" />
}
