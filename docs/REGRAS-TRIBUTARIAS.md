# Regras tributárias usadas

Cada número do sistema, de onde veio e onde está no código. Tudo fica em `src/core/parametros.ts`;
quando sair uma alíquota oficial nova, basta atualizar aquele arquivo e esta página.

Última revisão: **15/12/2026**.

## Alíquotas por ano

| Ano | CBS aplicada | IBS | ICMS/ISS que sobra | Situação | Fonte |
|---|---|---|---|---|---|
| 2026 | 0,9% | 0,1% | 100% | Oficial | LC 214/2025: ano de teste, compensado com PIS/Cofins |
| 2027 | 10,4% | 0,1% | 100% | **Oficial** | Resolução do Senado nº 61/2026 (referência 10,5%, DOU 11/12/2026) e LC 214/2025, arts. 344 e 347 |
| 2028 | 10,4% | 0,1% | 100% | Projeção | Repete 2027 até o TCU calcular a referência de 2028 |
| 2029 | 10,5% | 1,87% | 90% | Projeção | IBS a 10% do estimado; ICMS/ISS a 90% |
| 2030 | 10,5% | 3,74% | 80% | Projeção | IBS a 20%; ICMS/ISS a 80% |
| 2031 | 10,5% | 5,61% | 70% | Projeção | IBS a 30%; ICMS/ISS a 70% |
| 2032 | 10,5% | 7,48% | 60% | Projeção | IBS a 40%; ICMS/ISS a 60% |
| 2033 | 10,5% | 18,7% | 0% | Projeção | Fim da transição |

### Por que 10,4% e não 10,5% em 2027

A LC 214/2025 (art. 347) manda reduzir a CBS em 0,1 ponto percentual em 2027 e 2028, para compensar o IBS de teste
de 0,1% (art. 344: 0,05% estadual + 0,05% municipal). A **referência** é 10,5%; a **aplicada** é 10,4%.

### De onde vem o IBS de 18,7%

Do estudo metodológico do Ministério da Fazenda, que simulou a alíquota-padrão conjunta de 27,91%, sendo cerca de
18,7% de IBS e 9,21% de CBS. A lei limita a soma das referências a 26,5% em 2033; se passar disso, o governo tem que
propor medidas. Por isso o valor de 2029 em diante é só projeção e o usuário pode ajustá-lo (`comAjustes`).

## Faixas de alíquota (LC 214/2025)

| Tratamento | Paga da alíquota cheia | Exemplos |
|---|---|---|
| `padrao` | 100% | A maioria dos produtos e serviços |
| `reducao60` | 40% | Saúde, educação, dispositivos médicos, alimentos do Anexo VII, higiene do Anexo VIII |
| `reducao30` | 70% | 18 profissões intelectuais regulamentadas |
| `zero` | 0% | Cesta básica nacional (Anexo I), hortícolas, frutas e ovos (Anexo XV) |

As regras de NCM em `src/classificacao/regrasNcm.ts` cobrem os casos mais comuns de cesta básica e hortifrúti.
Elas sempre devolvem confiança abaixo de 100%, porque os anexos às vezes pegam só parte de um código.

## Simples Nacional

- Optantes escolhem entre recolher CBS/IBS **dentro do DAS** (puro) ou **por fora** (híbrido, regime regular).
- No puro, o cliente empresa só aproveita como crédito o que está dentro do DAS. No híbrido, aproveita o crédito integral.
- A primeira janela foi em setembro de 2026 (valendo para o 1º semestre de 2027). A próxima é **1 a 31 de março de 2027**, valendo para o 2º semestre.
- MEI não tem essa opção. Empresas acima de R$ 3,6 milhões de receita já recolhem o IBS pelo regime regular.
- **Parcela de PIS/Cofins dentro do DAS:** o sistema usa 15,5% (`PARCELA_PIS_COFINS_PADRAO`), que é aproximadamente a
  soma de PIS e Cofins na partilha dos Anexos I e III. Varia por anexo e faixa; é uma simplificação documentada.

## Riscos de mudança

- **Adiamento:** circulou uma minuta de PEC para adiar a cobrança da CBS para 2028, sem protocolo nem apoio do governo
  até esta revisão. Se for aprovada, basta mudar 2027 na tabela para os valores de teste.
- **Referências de 2028 em diante:** serão calculadas pelo TCU e fixadas pelo Senado ano a ano.
