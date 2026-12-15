// Gera XMLs de NF-e fictícios em exemplos/ para testes e para a demonstração.
// Uso: node scripts/gerar-exemplos.mjs
// Empresas e documentos são inventados; servem só para demonstrar o sistema.
import { mkdirSync, writeFileSync } from 'node:fs'

const MERCEARIA = { cnpj: '11222333000181', nome: 'MERCEARIA EXEMPLO LTDA', crt: '3' }
const DISTRIBUIDORA = { cnpj: '44555666000110', nome: 'DISTRIBUIDORA MODELO LTDA', crt: '3' }
const ATACADO_SIMPLES = { cnpj: '77888999000105', nome: 'ATACADO DEMONSTRACAO ME', crt: '1' }
const RESTAURANTE = { cnpj: '22333444000172', nome: 'RESTAURANTE FICTICIO LTDA' }

// Produtos da mercearia: [código, descrição, NCM, unidade, preço de venda, custo, ICMS%]
const PRODUTOS = [
  ['ARZ5', 'ARROZ TIPO 1 5KG', '10063021', 'UN', 28.9, 21.5, 7],
  ['FEJ1', 'FEIJAO CARIOCA 1KG', '07133319', 'UN', 8.49, 6.1, 7],
  ['CAF5', 'CAFE TORRADO MOIDO 500G', '09012100', 'UN', 19.9, 14.2, 12],
  ['REF2', 'REFRIGERANTE COLA 2L', '22021000', 'UN', 9.99, 6.4, 20],
  ['SAB1', 'SABAO EM PO 1KG', '34022000', 'UN', 14.5, 9.8, 20],
  ['BIS4', 'BISCOITO RECHEADO 140G', '19053100', 'UN', 3.99, 2.35, 18],
  ['IOG1', 'IOGURTE NATURAL 170G', '04039000', 'UN', 3.49, 2.2, 18],
]

let numero = 1000
const chave = () => {
  numero += 1
  return ('53' + '2612' + '11222333000181' + '55' + '001' + String(numero).padStart(9, '0') + '1' + '12345678').padEnd(43, '0') + '7'
}

function itemXml(i, [cod, desc, ncm, un], qtd, vUn, icmsPct, pis, cofins, simples) {
  const vProd = (qtd * vUn).toFixed(2)
  const icms = simples
    ? `<ICMS><ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102></ICMS>`
    : `<ICMS><ICMS00><orig>0</orig><CST>00</CST><modBC>3</modBC><vBC>${vProd}</vBC><pICMS>${icmsPct.toFixed(2)}</pICMS><vICMS>${(vProd * icmsPct / 100).toFixed(2)}</vICMS></ICMS00></ICMS>`
  const pc = (nome, pct) => simples
    ? `<${nome}><${nome}Outr><CST>99</CST><vBC>0.00</vBC><p${nome}>0.00</p${nome}><v${nome}>0.00</v${nome}></${nome}Outr></${nome}>`
    : `<${nome}><${nome}Aliq><CST>01</CST><vBC>${vProd}</vBC><p${nome}>${pct.toFixed(2)}</p${nome}><v${nome}>${(vProd * pct / 100).toFixed(2)}</v${nome}></${nome}Aliq></${nome}>`
  return `<det nItem="${i}"><prod><cProd>${cod}</cProd><cEAN>SEM GTIN</cEAN><xProd>${desc}</xProd><NCM>${ncm}</NCM><CFOP>5102</CFOP><uCom>${un}</uCom><qCom>${qtd.toFixed(4)}</qCom><vUnCom>${vUn.toFixed(4)}</vUnCom><vProd>${vProd}</vProd></prod><imposto>${icms}${pc('PIS', pis)}${pc('COFINS', cofins)}</imposto></det>`
}

function nota({ emit, dest, destCpf, itens, data }) {
  const ch = chave()
  const total = itens.reduce((s, x) => s + x.total, 0).toFixed(2)
  const destXml = destCpf
    ? `<dest><CPF>${destCpf}</CPF><xNome>CONSUMIDOR</xNome></dest>`
    : `<dest><CNPJ>${dest.cnpj}</CNPJ><xNome>${dest.nome}</xNome></dest>`
  return `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe${ch}" versao="4.00"><ide><cUF>53</cUF><mod>55</mod><serie>1</serie><nNF>${numero}</nNF><dhEmi>${data}T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide><emit><CNPJ>${emit.cnpj}</CNPJ><xNome>${emit.nome}</xNome><CRT>${emit.crt}</CRT></emit>${destXml}${itens.map((x) => x.xml).join('')}<total><ICMSTot><vNF>${total}</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`
}

function montar(lista, emit, precoIdx) {
  const simples = emit.crt === '1'
  return lista.map(([p, qtd], i) => {
    const vUn = p[precoIdx]
    // Lucro Presumido: PIS 0,65% e Cofins 3% (cumulativos)
    return { xml: itemXml(i + 1, p, qtd, vUn, p[6], 0.65, 3, simples), total: qtd * vUn }
  })
}

mkdirSync('exemplos', { recursive: true })
const P = Object.fromEntries(PRODUTOS.map((p) => [p[0], p]))
const arquivos = {
  'compra-distribuidora-1.xml': nota({ emit: DISTRIBUIDORA, dest: MERCEARIA, data: '2026-11-03',
    itens: montar([[P.ARZ5, 40], [P.FEJ1, 60], [P.CAF5, 30], [P.REF2, 48]], DISTRIBUIDORA, 5) }),
  'compra-distribuidora-2.xml': nota({ emit: DISTRIBUIDORA, dest: MERCEARIA, data: '2026-11-17',
    itens: montar([[P.SAB1, 24], [P.BIS4, 100], [P.IOG1, 60]], DISTRIBUIDORA, 5) }),
  'compra-atacado-simples.xml': nota({ emit: ATACADO_SIMPLES, dest: MERCEARIA, data: '2026-11-20',
    itens: montar([[P.REF2, 24]], ATACADO_SIMPLES, 5) }),
  'venda-consumidor-1.xml': nota({ emit: MERCEARIA, destCpf: '00000000191', data: '2026-11-21',
    itens: montar([[P.ARZ5, 2], [P.FEJ1, 3], [P.REF2, 2], [P.BIS4, 4]], MERCEARIA, 4) }),
  'venda-consumidor-2.xml': nota({ emit: MERCEARIA, destCpf: '00000000272', data: '2026-11-22',
    itens: montar([[P.CAF5, 1], [P.SAB1, 1], [P.IOG1, 6]], MERCEARIA, 4) }),
  'venda-restaurante.xml': nota({ emit: MERCEARIA, dest: RESTAURANTE, data: '2026-11-25',
    itens: montar([[P.ARZ5, 10], [P.FEJ1, 15], [P.CAF5, 4], [P.REF2, 24]], MERCEARIA, 4) }),
}
for (const [nome, xml] of Object.entries(arquivos)) writeFileSync(`exemplos/${nome}`, xml)
console.log(`${Object.keys(arquivos).length} XMLs gerados em exemplos/`)
