# Motor de cálculo

Arquivos: `src/core/calculo.ts` (regime regular), `src/core/simples.ts` (Simples), `src/core/carteira.ts` (empresa inteira).
São funções puras, sem tela e sem banco, cobertas por testes em `*.test.ts`.

## A pergunta

> Quanto cobrar em cada ano da transição para manter o **mesmo lucro por unidade** que a empresa tem hoje?

## Regime regular (Lucro Presumido e Real)

Notação, tudo por unidade: `P` preço de hoje, `C` custo de compra de hoje, alíquotas em fração.

**1. Lucro de hoje**

```
receita líquida = P × (1 − ICMS − PIS − Cofins)            // tributos por dentro
custo líquido   = C × (1 − créditos de hoje)               // ICMS sempre; PIS/Cofins só no Real
lucro           = receita líquida − custo líquido
```

**2. Custo no ano (premissa de repasse neutro)**

O fornecedor tira PIS/Cofins do preço quando eles somem e reduz o ICMS embutido conforme a transição. A CBS/IBS
que ele destaca por fora vira crédito integral, então não entra no custo:

```
ICMS que sobra  = ICMS da compra × fatorLegado(ano)
preço fornecedor = C × (1 − PIS − Cofins − (ICMS − ICMS que sobra))
custo líquido    = preço fornecedor − C × ICMS que sobra       // se credita ICMS
```

**3. Preço que mantém o lucro**

```
ICMS venda   = ICMS da venda × fatorLegado(ano)
preço base   = (lucro + custo líquido) / (1 − ICMS venda)
base CBS/IBS = preço base × (1 − ICMS venda)                  // CBS/IBS não incidem sobre o ICMS
tributo novo = base × (CBS + IBS) × fator do tratamento
total        = preço base + tributo novo                      // o que o cliente paga
```

**Exemplo testado** (revenda no Lucro Real, ICMS 18%, PIS 1,65%, Cofins 7,6%, P = 100, C = 60), em 2027:

- lucro de hoje = 72,75 − 43,65 = **29,10**
- custo líquido 2027 = 54,45 − 10,80 = **43,65**
- preço base = 72,75 / 0,82 = **88,72**
- tributo novo = 72,75 × 10,5% = **7,64**
- total = **96,36** (−3,6% para o cliente, mesmo lucro)

2026 é tratado à parte: CBS e IBS de teste são compensados com PIS/Cofins, então o preço não muda.

## Simples: puro x híbrido

`D` alíquota efetiva do DAS, `s` parcela de PIS/Cofins dentro do DAS (15,5%), `t` CBS+IBS do tratamento.

```
lucro hoje = P × (1 − D) − C

PURO      custo  = valor pago ao fornecedor (sem crédito)
          preço  = (lucro + custo) / (1 − D)
          crédito para o cliente empresa = preço × D × s

HÍBRIDO   custo  = valor pago − CBS/IBS da compra (crédito)
          preço base = (lucro + custo) / (1 − D × (1 − s))
          consumidor paga = preço base × (1 + t)
          cliente empresa paga = preço base (recupera t inteiro)
```

Os dois modelos mantêm o mesmo lucro. A recomendação compara o **custo médio para o cliente**, ponderado pelo mix:

```
custo médio = %empresas × custo para empresa + (1 − %empresas) × custo para consumidor
```

Na carteira (`resumirSimples`), cada produto entra pesando pelo volume vendido.

## Premissas (aparecem também no relatório)

1. Lucro por unidade constante em todos os anos.
2. Repasse neutro do fornecedor (tira os tributos extintos do preço).
3. CBS/IBS calculados sobre o valor sem ICMS/ISS.
4. Preço, custo e volume = média das notas importadas ou o que foi informado à mão.
4b. Sem nota fiscal: ICMS de 18% (produto) ou ISS de 5% (serviço) e PIS/Cofins do regime; fornecedor no Lucro Presumido.
5. No Simples, parcela de PIS/Cofins no DAS fixa em 15,5%.

## Limitações conhecidas

- Não modela Imposto Seletivo (bebidas açucaradas, fumo etc.).
- Não modela regimes específicos (combustíveis, imóveis, serviços financeiros).
- No Simples, a partilha real do DAS varia por anexo e faixa de receita.
- Vínculo compra → venda é feito pelo NCM; quando há mais de um produto com o mesmo NCM, o custo precisa ser confirmado.
