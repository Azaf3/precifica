# Classificação por IA

## Onde entra

1. **Regras por NCM** (`src/classificacao/regrasNcm.ts`) classificam os casos comuns na hora da importação.
2. Produtos sem regra ou com confiança abaixo de 80% aparecem com o botão **"Sugerir com IA"**.
3. A tela manda NCM + descrição (nunca preço, cliente ou nota) para a Edge Function `precifica-classificar`.
4. A função chama o modelo, **valida** a resposta e devolve tratamento, confiança e justificativa.
5. A pessoa revisa e marca como revisado. Mudança manual vira origem "você" com confiança 100%.

## IA de reserva: Groq

O Gemini às vezes recusa pedidos por excesso de demanda (erro 503), em todos os modelos ao mesmo tempo.
Para não depender de uma empresa só, as duas funções usam a **Groq** como reserva quando o segredo
`GROQ_API_KEY` existe:

| Situação | O que acontece |
|---|---|
| Gemini responde | Usa o Gemini |
| Gemini recusa (429/500/503/504) nos dois modelos | Passa para a Groq (`qwen/qwen3.8-27b`, ou o que estiver em `GROQ_MODELO`) |
| Arquivo é PDF e o Gemini recusa | Erro com mensagem própria: a Groq só aceita imagens |

Para configurar: crie uma chave grátis em console.groq.com > API Keys e salve em
Supabase > Edge Functions > Secrets com o nome `GROQ_API_KEY`. Nunca coloque a chave no código.

## Leitura de foto ou PDF da nota: `precifica-ler-nota`

Arquivo: `supabase/functions/precifica-ler-nota/index.ts`. Exige login.

- Aceita JPG, PNG, WEBP ou PDF de até 5 MB (cupom, DANFE, NFS-e ou recibo).
- Devolve os itens lidos (descrição, NCM se aparecer, quantidade e valor unitário); a resposta é validada e itens sem
  nome, quantidade ou valor são descartados.
- O arquivo é enviado ao Gemini só para a leitura e **não é guardado**; a tela avisa isso antes do envio.
- Cada documento conta 5 no limite diário de 300 da IA (compartilhado com a classificação).
- Se o Google responder que está sobrecarregado (429, 500, 503 ou 504), a função espera 1,5 s, tenta de novo e depois passa para o modelo reserva. Só desiste depois disso, com uma mensagem própria ("a IA está sobrecarregada"). A classificação segue a mesma lógica.
- Nota de venda vira produtos para revisar; nota de compra preenche o custo dos produtos que já existem, achando pelo
  NCM ou pelo nome (`src/fluxo/foto.ts`).

## Edge Function `precifica-classificar`

Arquivo: `supabase/functions/precifica-classificar/index.ts`. Exige login (JWT).

Proteções:
- máximo de 40 produtos por chamada e **300 por usuário por dia** (`precifica_uso_ia`);
- só aceita na resposta ids que foram pedidos e tratamentos válidos;
- confiança limitada a 0,95 (a revisão humana é obrigatória);
- chave da IA fica só nos segredos do Supabase, nunca no navegador.

## Configurar (uma vez)

1. Crie uma chave no Google AI Studio (aistudio.google.com, menu "Get API key"). Tem cota gratuita.
2. No Supabase: **Edge Functions > Secrets > Add new secret**
   - `GEMINI_API_KEY` = a chave
   - opcional `IA_MODELO` = modelo preferido. Sem ele, a função usa `gemini-3.5-flash-lite` e, se o Google
     aposentar esse modelo, passa sozinha para o próximo da lista `MODELOS_GEMINI`
   - opcional `ORIGEM_PERMITIDA` = `https://azaf3.github.io` para restringir o CORS
3. Pronto: não precisa publicar a função de novo, ela lê os segredos a cada chamada.

Para usar Claude no lugar do Gemini, cadastre `ANTHROPIC_API_KEY`; se as duas existirem, a função usa Claude.

Sem nenhuma chave, a função responde "Classificação por IA ainda não configurada" e o app segue funcionando com as
regras e a classificação manual.

## Publicar uma nova versão da função

```bash
supabase functions deploy precifica-classificar --project-ref leietuxwxnufawupvzrm
```
