# Classificação por IA

## Onde entra

1. **Regras por NCM** (`src/classificacao/regrasNcm.ts`) classificam os casos comuns na hora da importação.
2. Produtos sem regra ou com confiança abaixo de 80% aparecem com o botão **"Sugerir com IA"**.
3. A tela manda NCM + descrição (nunca preço, cliente ou nota) para a Edge Function `precifica-classificar`.
4. A função chama o modelo, **valida** a resposta e devolve tratamento, confiança e justificativa.
5. A pessoa revisa e marca como revisado. Mudança manual vira origem "você" com confiança 100%.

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
