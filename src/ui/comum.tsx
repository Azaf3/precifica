import type { ReactNode } from 'react'
import { NOME_TRATAMENTO } from '../core/parametros'
import type { Tratamento } from '../core/tipos'

/** Componentes pequenos usados em várias telas. */

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div className="carregando" role="status">
      <div style={{ display: 'grid', justifyItems: 'center', gap: 12 }}>
        <div className="girando" />
        <span>{texto}</span>
      </div>
    </div>
  )
}

export function Aviso({ tipo = 'atencao', children }: { tipo?: 'atencao' | 'erro' | 'ok'; children: ReactNode }) {
  return (
    <div className={`aviso ${tipo === 'atencao' ? '' : tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function Selo({ tratamento }: { tratamento: Tratamento }) {
  return <span className={`selo ${tratamento}`}>{NOME_TRATAMENTO[tratamento]}</span>
}

interface CampoProps {
  id: string
  rotulo: string
  erro?: string
  ajuda?: string
  children: ReactNode
}

/** Rótulo + controle + mensagem de erro ligada por aria-describedby. */
export function Campo({ id, rotulo, erro, ajuda, children }: CampoProps) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      {children}
      {erro ? (
        <span className="erro" id={`${id}-erro`}>{erro}</span>
      ) : ajuda ? (
        <span className="ajuda" id={`${id}-ajuda`}>{ajuda}</span>
      ) : null}
    </div>
  )
}

/** Barra horizontal simples: largura proporcional, com rótulo. */
export function Barra({ valor, maximo, cor, rotulo }: { valor: number; maximo: number; cor: string; rotulo: ReactNode }) {
  const largura = maximo > 0 ? Math.max(2, Math.min(100, (Math.abs(valor) / maximo) * 100)) : 0
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ height: 10, background: 'var(--painel-2)', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ width: `${largura}%`, height: '100%', background: cor, borderRadius: 6 }} />
      </div>
      <div className="pequeno suave">{rotulo}</div>
    </div>
  )
}
