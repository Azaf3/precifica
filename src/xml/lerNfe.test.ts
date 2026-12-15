import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { agruparProdutos } from './agrupar'
import { direcao, ErroLeituraNfe, lerNfe } from './lerNfe'

const MERCEARIA = '11.222.333/0001-81'
const ler = (nome: string) => readFileSync(`exemplos/${nome}`, 'utf8')
const todas = () => readdirSync('exemplos').filter((f) => f.endsWith('.xml')).map((f) => lerNfe(ler(f)).nota)

describe('lerNfe', () => {
  it('lê cabeçalho, pessoas e itens de uma compra', () => {
    const { nota, avisos } = lerNfe(ler('compra-distribuidora-1.xml'))
    expect(avisos).toEqual([])
    expect(nota.chave).toHaveLength(44)
    expect(nota.emitente.nome).toBe('DISTRIBUIDORA MODELO LTDA')
    expect(nota.emitente.simples).toBe(false)
    expect(nota.itens).toHaveLength(4)
    const arroz = nota.itens[0]
    expect(arroz.ncm).toBe('10063021')
    expect(arroz.quantidade).toBe(40)
    expect(arroz.icms.aliquota).toBeCloseTo(0.07, 10)
    expect(arroz.pis.aliquota).toBeCloseTo(0.0065, 10)
    expect(arroz.cofins.aliquota).toBeCloseTo(0.03, 10)
  })

  it('reconhece fornecedor do Simples pelo CRT e lê o CSOSN', () => {
    const { nota } = lerNfe(ler('compra-atacado-simples.xml'))
    expect(nota.emitente.simples).toBe(true)
    expect(nota.itens[0].csosn).toBe('102')
    expect(nota.itens[0].icms.aliquota).toBe(0)
  })

  it('identifica venda para consumidor (CPF)', () => {
    const { nota } = lerNfe(ler('venda-consumidor-1.xml'))
    expect(nota.destinatario.tipo).toBe('PF')
    expect(direcao(nota, MERCEARIA)).toBe('venda')
  })

  it('identifica compra pelo CNPJ da empresa, com ou sem pontuação', () => {
    const { nota } = lerNfe(ler('compra-distribuidora-1.xml'))
    expect(direcao(nota, '11222333000181')).toBe('compra')
    expect(direcao(nota, '99999999000199')).toBe('outra')
  })

  it('recusa arquivos que não são NF-e', () => {
    expect(() => lerNfe('não é xml')).toThrow(ErroLeituraNfe)
    expect(() => lerNfe('<root><a>1</a></root>')).toThrow(/infNFe/)
  })

  it('avisa NCM fora do padrão sem travar a leitura', () => {
    const xml = ler('venda-consumidor-1.xml').replace('<NCM>10063021</NCM>', '<NCM>1006</NCM>')
    expect(lerNfe(xml).avisos[0]).toMatch(/NCM "1006"/)
  })
})

describe('agruparProdutos', () => {
  const produtos = agruparProdutos(todas(), MERCEARIA)
  const porCodigo = (c: string) => produtos.find((p) => p.codigo === c)!

  it('cria um resumo por produto vendido', () => {
    expect(produtos).toHaveLength(7)
  })

  it('calcula preço médio de venda e custo médio de compra', () => {
    const arroz = porCodigo('ARZ5')
    expect(arroz.vendas.medio).toBeCloseTo(28.9, 6)
    expect(arroz.compras?.medio).toBeCloseTo(21.5, 6)
    expect(arroz.vinculoCompra).toBe('ncm-unico')
  })

  it('mede quanto foi vendido para empresas', () => {
    // arroz: 2 un para consumidor e 10 para o restaurante
    expect(porCodigo('ARZ5').vendas.paraEmpresas).toBeCloseTo(10 / 12, 6)
    expect(porCodigo('SAB1').vendas.paraEmpresas).toBe(0)
  })

  it('mede quanto foi comprado de fornecedor do Simples', () => {
    // refrigerante: 48 da distribuidora e 24 do atacado do Simples, mesmo custo
    expect(porCodigo('REF2').compras?.deFornecedorSimples).toBeCloseTo(24 / 72, 6)
  })

  it('não conta duas vezes a mesma nota', () => {
    const repetidas = [...todas(), ...todas()]
    expect(agruparProdutos(repetidas, MERCEARIA)[0].vendas.quantidade)
      .toBe(produtos[0].vendas.quantidade)
  })
})
