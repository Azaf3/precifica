# Arquitetura

## Visão geral

```mermaid
flowchart LR
  XML[XMLs ou ZIP] -->|lidos no navegador| Leitor[xml/lerNfe]
  Manual[Digitação ou planilha] --> FluxoManual[fluxo/manual]
  Foto[Foto ou PDF] --> EF2[Edge Function precifica-ler-nota]
  EF2 --> FluxoFoto[fluxo/foto]
  FluxoManual --> Repo
  FluxoFoto --> Repo
  Leitor --> Agrupar[xml/agrupar]
  Agrupar --> Importar[fluxo/importar]
  Regras[classificacao/regrasNcm] --> Importar
  Importar --> Repo{{dados/Repositorio}}
  Repo -->|modo demo| Local[(localStorage)]
  Repo -->|modo logado| SB[(Supabase: tabelas precifica_*)]
  Repo -->|IA| EF[Edge Function precifica-classificar]
  EF --> LLM[Gemini ou Claude]
  Repo --> Telas[ui/*]
  Motor[core: calculo, simples, carteira] --> Telas
```

## Pastas

| Pasta | O que tem | Depende de |
|---|---|---|
| `src/core/` | Motor de cálculo, tabela de alíquotas, formatação, CNPJ. Funções puras | nada |
| `src/xml/` | Leitura do XML da NF-e e agrupamento por produto | `core` |
| `src/classificacao/` | Regras por NCM (primeira camada antes da IA) | `core` |
| `src/fluxo/` | Importação: XML (`importar`), digitação e planilha (`manual`), foto/PDF lida pela IA (`foto`) | `core`, `xml`, `classificacao` |
| `src/dados/` | Interface `Repositorio` e as duas implementações (demo e Supabase) | `core`, `fluxo` |
| `src/ui/` | Telas em React | tudo acima |
| `supabase/migrations/` | Estrutura do banco e políticas de segurança, em ordem | |
| `supabase/functions/` | Edge Function da IA | |
| `exemplos/` | XMLs fictícios para testes e demonstração | |
| `scripts/` | Gerador dos XMLs de exemplo | |

A regra é que dependências só apontam "para dentro": `core` não conhece tela nem banco. Por isso o motor é testável
sem navegador e poderia virar uma API ou um app mobile sem mudar uma linha.

## Decisões

**Quatro jeitos de informar os produtos.** Testando com pessoas leigas, "suba os XMLs" travou o uso logo no primeiro
passo. Agora a pessoa escolhe: digitar, planilha, foto da nota ou XML. Sem nota fiscal, os impostos de hoje usam
valores típicos do regime (ICMS 18% para produto, ISS 5% para serviço), mostrados na tela e no relatório.

**Bibliotecas e telas carregadas sob demanda.** A página inicial baixa só o necessário (cerca de 250 KB); o painel,
o login, o cliente do Supabase, os dados da demonstração e os leitores de ZIP e Excel são baixados quando usados.

**XML lido no navegador.** Nota fiscal tem dado sensível (clientes, valores). Ler no navegador significa que o
arquivo nunca vai para servidor; só o resumo dos produtos vai para o banco. Também é argumento de venda.

**Interface `Repositorio` com duas implementações.** A tela não sabe se está falando com o Supabase ou com a memória
do navegador. Isso permite o modo demonstração completo sem login (importante para portfólio) e facilita testes.

**Segurança no banco, não no front.** Quem pode ver e alterar o quê está nas políticas RLS (`docs/BANCO.md`). Mesmo que
alguém altere o JavaScript no navegador, só enxerga os dados das empresas das quais é membro.

**IA só onde as regras não resolvem.** Regras por NCM primeiro (grátis, instantâneo, explicável); IA só para o que
sobrar; revisão humana sempre. A resposta da IA é validada antes de usar (só ids pedidos, só tratamentos válidos,
confiança limitada a 95%).

**Prefixo `precifica_` no `public`.** O projeto Supabase é compartilhado com outros sistemas. O prefixo isola as
tabelas sem precisar expor um schema novo na API, e facilita a migração (`docs/MIGRAR.md`).

**`storageKey` próprio no login.** Vários sites no mesmo domínio usam este Supabase; com a chave padrão, entrar em um
derrubaria a sessão do outro.

## Testes

```bash
npm test          # vitest: motor, Simples, carteira, XML, importação, regras, CNPJ
npx tsc -b        # checagem de tipos
```

Os testes do motor têm os números calculados à mão no próprio teste, para servir também de documentação das fórmulas.
