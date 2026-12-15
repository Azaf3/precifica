# Como funciona, em linguagem simples

Este guia explica a Reforma Tributária e o Precifica sem juridiquês. Leia antes dos documentos técnicos.

## O problema em uma frase

A partir de janeiro de 2027, dois impostos que estão escondidos dentro do preço de tudo (PIS e Cofins) somem e
no lugar entra um novo (a **CBS**), que é cobrado **por fora**, como uma taxa que aparece separada na nota.
Até 2033 o mesmo acontece com o ICMS e o ISS, que vão sendo trocados pelo **IBS**. Cada empresa precisa
descobrir quanto cobrar para continuar ganhando o mesmo de hoje. O Precifica faz essa conta.

## As palavras que importam

| Palavra | O que é |
|---|---|
| **CBS** | Imposto federal novo. Substitui PIS e Cofins em 2027. Alíquota de referência de 2027: **10,5%** |
| **IBS** | Imposto novo de estados e municípios. Substitui ICMS e ISS, aos poucos, de 2029 a 2033 |
| **Por dentro** | O imposto está embutido no preço. Um produto de R$ 100 com ICMS de 18% "por dentro" tem R$ 18 de ICMS dentro dos R$ 100 |
| **Por fora** | O imposto é somado ao preço. Um produto de R$ 100 com CBS de 10% por fora custa R$ 110 para o cliente |
| **Crédito** | O imposto que a empresa pagou na compra e pode descontar do imposto da venda. É o que faz o sistema novo ser "justo": cada empresa só paga sobre o que agregou |
| **Alíquota zero** | Itens da cesta básica (arroz, feijão, carnes, café, leite...) não pagam CBS nem IBS |
| **Redução de 60%** | Saúde, educação, alguns alimentos e medicamentos pagam só 40% da alíquota |
| **Redução de 30%** | 18 profissões regulamentadas (advogado, contador, engenheiro...) pagam 70% da alíquota |
| **NCM** | Código de 8 números que identifica o tipo de produto na nota fiscal. É por ele que se sabe se o item tem redução |
| **XML da nota** | O arquivo "de verdade" da nota fiscal eletrônica. O PDF (DANFE) é só a imagem; o XML tem todos os dados |

## Por que alguns preços sobem e outros caem

**Serviço (ex.: consultoria no Lucro Presumido).** Hoje paga 3,65% de PIS/Cofins por dentro. Em 2027 passa a
pagar ~10,5% de CBS por fora, e quase não tem compras para gerar crédito. Resultado: precisa cobrar uns **5 a 6%
a mais** para manter o lucro.

**Revenda (ex.: mercadinho no Lucro Real).** Hoje já paga 9,25% de PIS/Cofins, e em 2027 passa a recuperar
integralmente a CBS das compras. Resultado: em muitos casos consegue **cobrar um pouco menos** do cliente e manter
o mesmo lucro.

**Cesta básica.** Alíquota zero: o PIS/Cofins que existia some e nada entra no lugar, então o preço tende a cair.

## A grande decisão do Simples Nacional

Empresas do Simples escolhem entre dois modelos:

- **Puro:** continua tudo dentro do DAS, como hoje. O preço não muda de cara. Mas o **cliente empresa** quase não
  recebe crédito, então para ele o produto fica "mais caro" do que o de um concorrente do regime regular.
- **Híbrido:** a CBS e o IBS saem do DAS e vão destacados na nota. O cliente empresa recupera tudo, e a própria
  empresa passa a recuperar o imposto das compras. Mas o **consumidor final** vê o imposto somado ao preço.

Regra de bolso: **vende para consumidor final, fica no puro. Vende para empresas, olhe o híbrido.** O Precifica
faz a conta com os produtos e o mix de clientes de verdade. A próxima janela para escolher é **1 a 31 de março de 2027**.

## O que o sistema faz, passo a passo

1. **Recebe os produtos do jeito que a pessoa tiver**: digitando, por planilha, por foto/PDF da nota (lida pela IA) ou pelos XMLs (lidos no navegador, sem enviar o arquivo).
2. **Monta a lista de produtos** com preço, custo, volume e os impostos de hoje. Sem nota fiscal, usa impostos típicos: ICMS de 18% para produtos e ISS de 5% para serviços.
3. **Classifica cada produto** (padrão, redução de 60%, de 30% ou zero): primeiro por regras de NCM, depois pela IA
   no que sobrar. A pessoa revisa e confirma.
4. **Calcula o preço de cada ano**, de 2026 a 2033, que mantém o mesmo lucro por unidade de hoje.
5. **Compara puro e híbrido** para quem é do Simples.
6. **Gera um relatório** para levar ao contador.

## O que o sistema NÃO faz

- Não substitui o contador: é um simulador para apoiar a decisão.
- Não emite nota fiscal nem calcula imposto a pagar.
- Os números de 2028 em diante são **projeções**, porque as alíquotas desses anos ainda não foram fixadas.
