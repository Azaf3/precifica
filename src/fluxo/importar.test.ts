import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { EmpresaRegistro } from '../core/carteira'
import { importar, lerArquivos } from './importar'

const empresa: EmpresaRegistro = { id: 'e', nome: 'Mercearia Exemplo', cnpj: '11222333000181', regime: 'presumido', aliquotaDas: null }
const arquivos = readdirSync('exemplos').filter((f) => f.endsWith('.xml')).map((nome) => ({ nome, texto: readFileSync(`exemplos/${nome}`, 'utf8') }))
let n = 0
const id = () => `id${++n}`

describe('importação', () => {
  it('lê todos os exemplos e recusa arquivo estranho', () => {
    const r = lerArquivos([...arquivos, { nome: 'foto.xml', texto: 'oi' }], empresa)
    expect(r.notas).toHaveLength(6)
    expect(r.recusados).toEqual([{ nome: 'foto.xml', motivo: 'O arquivo não parece ser um XML' }])
  })

  it('recusa nota de outra empresa', () => {
    const r = lerArquivos(arquivos, { ...empresa, cnpj: '99999999000199' })
    expect(r.notas).toHaveLength(0)
    expect(r.recusados).toHaveLength(6)
  })

  it('cria os produtos com classificação sugerida', () => {
    const res = importar(lerArquivos(arquivos, empresa), [], empresa, new Set(), id)
    expect(res.novos).toBe(7)
    const arroz = res.produtos.find((p) => p.codigo === 'ARZ5')!
    expect(arroz.tratamentoVenda).toBe('zero')
    expect(arroz.custoCompra).toBeCloseTo(21.5, 6)
    expect(arroz.quantidadeVendida).toBe(12)
  })

  it('não soma de novo notas já importadas', () => {
    const leitura = lerArquivos(arquivos, empresa)
    const primeira = importar(leitura, [], empresa, new Set(), id)
    const chaves = new Set(leitura.notas.map((x) => x.chave))
    const segunda = importar(leitura, primeira.produtos, empresa, chaves, id)
    expect(segunda.novos + segunda.atualizados).toBe(0)
    expect(segunda.produtos.find((p) => p.codigo === 'ARZ5')!.quantidadeVendida).toBe(12)
  })

  it('mantém a classificação revisada quando chegam notas novas', () => {
    const leitura = lerArquivos(arquivos, empresa)
    const primeira = importar(leitura, [], empresa, new Set(), id)
    const revisados = primeira.produtos.map((p) =>
      p.codigo === 'BIS4' ? { ...p, tratamentoVenda: 'reducao60' as const, revisado: true, origem: 'manual' as const } : p,
    )
    const segunda = importar(leitura, revisados, empresa, new Set(), id)
    const bis = segunda.produtos.find((p) => p.codigo === 'BIS4')!
    expect(bis.tratamentoVenda).toBe('reducao60')
    expect(bis.quantidadeVendida).toBe(8) // 4 + 4: as notas entraram de novo porque o set veio vazio
  })
})
