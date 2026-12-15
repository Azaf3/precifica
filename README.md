# Precifica 2027

Simulador de preços para a Reforma Tributária. A empresa sobe os XMLs das notas fiscais e vê, produto por produto,
quanto cobrar de 2026 a 2033 para manter o lucro de hoje, e, se for do Simples, se vale mais o modelo puro ou o híbrido.

**No ar:** https://azaf3.github.io/precifica/ · clique em "Ver com dados de exemplo" para usar sem criar conta.

![Página inicial do Precifica](docs/capturas/inicio-claro.png)

| Preços até 2033 | Tema escuro |
|---|---|
| ![Projeção de preços por ano](docs/capturas/projecao-claro.png) | ![Página inicial no tema escuro](docs/capturas/inicio-escuro.png) |

## Por que existe

A CBS substitui PIS e Cofins em **1º de janeiro de 2027**, com alíquota de referência de **10,5%**
(Resolução do Senado nº 61/2026). Ela é cobrada por fora do preço e gera crédito nas compras, o que muda a conta de
preço de toda empresa. Pesquisas do setor mostram que cerca de metade das pequenas e médias empresas ainda não começou
a se preparar. Quem é do Simples ainda tem uma decisão com prazo: a próxima janela para escolher o modelo híbrido é
**1 a 31 de março de 2027**.

## O que faz

- **Quatro jeitos de informar os produtos**: digitar, planilha (Excel/CSV com modelo), foto ou PDF da nota lida por IA, ou XML/ZIP de NF-e e NFC-e lido no navegador.
- **Classifica cada produto** na Reforma (padrão, redução de 60%, de 30% ou alíquota zero), com regras por NCM e IA.
- **Calcula o preço de cada ano** que mantém o lucro, com alíquotas oficiais e projeções separadas visualmente.
- **Compara Simples puro x híbrido** pela carteira real de produtos e clientes.
- **Relatório** para levar ao contador, com premissas e fonte legal de cada alíquota.
- **Multiempresa com papéis** (dono, editor, leitor) e histórico de alterações.
- **Tema claro (principal) e escuro**, responsivo, com animações que respeitam quem prefere menos movimento.

## Stack

React 19 + TypeScript + Vite · Supabase (Auth, Postgres com RLS, Edge Functions) · Gemini ou Claude na Edge Function ·
Vitest · GitHub Actions (CI, publicação no Pages e keep-alive do banco)

## Rodar

```bash
npm install
cp .env.example .env   # URL e chave publicável do Supabase
npm run dev
npm test
```

## Documentação

| Documento | Para quem |
|---|---|
| [Como funciona, em linguagem simples](docs/COMO-FUNCIONA.md) | Qualquer pessoa: a Reforma e o sistema sem juridiquês |
| [Regras tributárias](docs/REGRAS-TRIBUTARIAS.md) | Cada alíquota usada e a fonte legal |
| [Motor de cálculo](docs/MOTOR-DE-CALCULO.md) | Fórmulas, premissas e exemplo resolvido |
| [Arquitetura](docs/ARQUITETURA.md) | Pastas, fluxo dos dados e decisões |
| [Banco de dados](docs/BANCO.md) | Tabelas, papéis e políticas de segurança |
| [IA](docs/IA.md) | Como a classificação funciona e como configurar |
| [Rodar e publicar](docs/DEPLOY.md) | Desenvolvimento e deploy |
| [Migrar de projeto Supabase](docs/MIGRAR.md) | Levar o banco para um projeto próprio |
| [Próximos passos](docs/PROXIMOS-PASSOS.md) | Backlog |

## Estrutura

```
src/
  core/            motor de cálculo, alíquotas, formatação (funções puras, testadas)
  xml/             leitura da NF-e e agrupamento por produto
  classificacao/   regras por NCM
  fluxo/           importação de notas
  dados/           repositório: modo demonstração e Supabase
  ui/              telas
supabase/
  migrations/      banco e políticas RLS
  functions/       Edge Function da IA
exemplos/          XMLs fictícios
```

## Aviso

Simulador para apoio à decisão. Os números de 2028 em diante são projeções. Antes de mudar preços ou regime,
valide com o contador.
