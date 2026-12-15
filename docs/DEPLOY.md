# Rodar e publicar

## Rodar no Codespaces ou no PC

```bash
npm install
cp .env.example .env      # preencha com a URL e a chave publicável do Supabase
npm run dev               # abre em http://localhost:5173
npm test                  # roda os testes
```

Sem `.env`, o app abre só no modo demonstração (útil para mexer na tela sem banco).

## Publicar no GitHub Pages

O workflow `.github/workflows/pages.yml` publica a cada push na `main`.

1. No repositório: **Settings > Pages > Source: GitHub Actions**.
2. A URL e a chave publicável do Supabase ficam em `.env.production` (versionado de propósito: essa chave é feita
   para ir ao navegador). Nunca coloque a `service_role` em arquivo nenhum do front.
3. Faça um push na `main`. O endereço fica `https://azaf3.github.io/precifica/`.
4. No Supabase: **Authentication > URL Configuration**, adicione `https://azaf3.github.io/precifica/` em
   *Redirect URLs* (para os links de confirmação e de recuperação de senha voltarem para o app).

**Atenção:** no plano grátis do GitHub, o Pages só publica de repositório **público**. Se quiser o código privado,
as opções são o GitHub Pro, ou publicar o mesmo build na Vercel, Netlify ou Cloudflare Pages, que aceitam
repositório privado no plano grátis. A segurança dos dados não depende do código ser privado: ela está nas políticas
RLS do banco.

## Manter o banco acordado

O workflow `manter-ativo.yml` faz uma consulta leve a cada 3 dias, para o Supabase grátis não pausar o projeto e o
sistema estar no ar quando alguém abrir pelo portfólio. Lê a URL e a chave do `.env.production`.
