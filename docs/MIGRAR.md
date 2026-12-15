# Migrar para outro projeto Supabase

Hoje o Precifica divide o projeto `stockbackend` com outros sistemas. Quando ele crescer (ou um cliente pagar o
plano Pro), dá para levar tudo para um projeto próprio em umas duas horas, porque desde o começo:

- tudo foi criado por migração versionada (`supabase/migrations/`), nada clicando no painel;
- nenhuma tabela `precifica_*` aponta para tabela de outro sistema;
- URL e chaves ficam só no `.env` e nos segredos.

## Passo a passo

**1. Estrutura.** No projeto novo:
```bash
supabase link --project-ref NOVO_REF
supabase db push
```

**2. Dados.** Exporte só as tabelas do Precifica e importe no novo:
```bash
pg_dump --data-only \
  -t 'public.precifica_*' \
  "postgresql://postgres:SENHA@db.leietuxwxnufawupvzrm.supabase.co:5432/postgres" > precifica-dados.sql
psql "postgresql://postgres:SENHA@db.NOVO_REF.supabase.co:5432/postgres" < precifica-dados.sql
```
Importe `precifica_empresas` antes das outras se der erro de chave estrangeira (ou rode com `session_replication_role = replica`).

**3. Usuários.** O Auth é compartilhado, então copie só quem é membro de alguma empresa do Precifica:
```sql
-- no projeto antigo: gera os inserts dos usuários do Precifica, com o hash da senha
select * from auth.users where id in (select user_id from public.precifica_membros);
```
Com o hash junto, ninguém precisa criar senha nova. Importe esses usuários **antes** do passo 2.

**4. Função e segredos.**
```bash
supabase functions deploy precifica-classificar --project-ref NOVO_REF
```
Cadastre de novo `GEMINI_API_KEY` (e os opcionais) em Edge Functions > Secrets.

**5. Front.** Troque `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` nos segredos do GitHub e publique de novo.

**6. Limpeza** (só depois de conferir tudo no novo): apague as tabelas `precifica_*` e a função do projeto antigo.
