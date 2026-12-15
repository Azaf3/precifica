-- Precifica 2027: estrutura inicial
-- Todas as tabelas usam o prefixo precifica_ para conviver com outros sistemas
-- no mesmo projeto Supabase sem misturar nada. Ver docs/BANCO.md.

-- ============ TABELAS ============

create table public.precifica_empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  cnpj text not null check (cnpj ~ '^\d{14}$'),
  regime text not null check (regime in ('simples', 'presumido', 'real')),
  aliquota_das numeric(6,5) check (aliquota_das is null or (aliquota_das >= 0 and aliquota_das < 1)),
  criado_por uuid not null default auth.uid() references auth.users(id),
  criado_em timestamptz not null default now()
);

create table public.precifica_membros (
  empresa_id uuid not null references public.precifica_empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('dono', 'editor', 'leitor')),
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);

create table public.precifica_notas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.precifica_empresas(id) on delete cascade,
  chave text not null check (chave ~ '^\d{44}$'),
  numero text,
  emissao timestamptz,
  direcao text not null check (direcao in ('venda', 'compra')),
  valor_total numeric(14,2) not null default 0,
  importado_em timestamptz not null default now(),
  unique (empresa_id, chave)
);

create table public.precifica_produtos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.precifica_empresas(id) on delete cascade,
  codigo text not null,
  descricao text not null,
  ncm text not null default '',
  unidade text not null default '',
  preco_venda numeric(14,4) not null check (preco_venda >= 0),
  custo_compra numeric(14,4) check (custo_compra is null or custo_compra >= 0),
  tributos_venda jsonb not null default '{"icms":0,"pis":0,"cofins":0}',
  tributos_compra jsonb not null default '{"icms":0,"pis":0,"cofins":0}',
  para_empresas numeric(5,4) not null default 0 check (para_empresas between 0 and 1),
  de_fornecedor_simples numeric(5,4) not null default 0 check (de_fornecedor_simples between 0 and 1),
  tratamento_venda text not null default 'padrao' check (tratamento_venda in ('padrao','reducao60','reducao30','zero')),
  tratamento_compra text not null default 'padrao' check (tratamento_compra in ('padrao','reducao60','reducao30','zero')),
  confianca numeric(3,2) not null default 0 check (confianca between 0 and 1),
  justificativa text,
  origem text not null default 'regra' check (origem in ('regra', 'ia', 'manual')),
  revisado boolean not null default false,
  atualizado_em timestamptz not null default now(),
  unique (empresa_id, codigo)
);

create table public.precifica_simulacoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.precifica_empresas(id) on delete cascade,
  nome text not null,
  parametros jsonb not null,
  resultado jsonb not null,
  criado_por uuid not null default auth.uid() references auth.users(id),
  criado_em timestamptz not null default now()
);

-- Uso da IA por usuário, para limitar chamadas por dia (lido pela Edge Function).
create table public.precifica_uso_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  itens int not null check (itens > 0),
  criado_em timestamptz not null default now()
);

-- Histórico de alterações: quem mudou o quê e quando.
create table public.precifica_auditoria (
  id bigint generated always as identity primary key,
  empresa_id uuid not null,
  user_id uuid,
  acao text not null,
  tabela text not null,
  registro_id text,
  antes jsonb,
  depois jsonb,
  em timestamptz not null default now()
);

create index on public.precifica_membros (user_id);
create index on public.precifica_produtos (empresa_id);
create index on public.precifica_notas (empresa_id);
create index on public.precifica_simulacoes (empresa_id);
create index on public.precifica_auditoria (empresa_id, em desc);
create index on public.precifica_uso_ia (user_id, criado_em desc);

-- ============ FUNÇÕES ============

-- Papel do usuário logado em uma empresa (null se não for membro).
create or replace function public.precifica_papel(p_empresa uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select papel from public.precifica_membros
  where empresa_id = p_empresa and user_id = auth.uid()
$$;

-- Quem cria a empresa vira dono automaticamente.
create or replace function public.precifica_dono_automatico()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.precifica_membros (empresa_id, user_id, papel)
  values (new.id, new.criado_por, 'dono');
  return new;
end $$;

create trigger precifica_empresa_dono
after insert on public.precifica_empresas
for each row execute function public.precifica_dono_automatico();

-- Mantém atualizado_em em dia nos produtos.
create or replace function public.precifica_tocar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

create trigger precifica_produto_tocado
before update on public.precifica_produtos
for each row execute function public.precifica_tocar();

-- Grava no histórico toda inclusão, alteração e exclusão.
create or replace function public.precifica_auditar()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  linha jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.precifica_auditoria (empresa_id, user_id, acao, tabela, registro_id, antes, depois)
  values (
    coalesce((linha->>'empresa_id')::uuid, (linha->>'id')::uuid),
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce(linha->>'id', linha->>'user_id'),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger precifica_auditar_produtos after insert or update or delete on public.precifica_produtos
for each row execute function public.precifica_auditar();
create trigger precifica_auditar_membros after insert or update or delete on public.precifica_membros
for each row execute function public.precifica_auditar();
create trigger precifica_auditar_empresas after update or delete on public.precifica_empresas
for each row execute function public.precifica_auditar();

-- ============ SEGURANÇA (RLS) ============
-- Regra geral: só membros veem os dados da empresa; leitor só lê;
-- editor e dono alteram; só o dono mexe em membros e vê o histórico.

alter table public.precifica_empresas enable row level security;
alter table public.precifica_membros enable row level security;
alter table public.precifica_notas enable row level security;
alter table public.precifica_produtos enable row level security;
alter table public.precifica_simulacoes enable row level security;
alter table public.precifica_uso_ia enable row level security;
alter table public.precifica_auditoria enable row level security;

create policy "membro ve empresa" on public.precifica_empresas for select to authenticated
  using (public.precifica_papel(id) is not null);
create policy "usuario cria empresa" on public.precifica_empresas for insert to authenticated
  with check (criado_por = (select auth.uid()));
create policy "dono altera empresa" on public.precifica_empresas for update to authenticated
  using (public.precifica_papel(id) = 'dono') with check (public.precifica_papel(id) = 'dono');
create policy "dono apaga empresa" on public.precifica_empresas for delete to authenticated
  using (public.precifica_papel(id) = 'dono');

create policy "membro ve equipe" on public.precifica_membros for select to authenticated
  using (public.precifica_papel(empresa_id) is not null);
create policy "dono adiciona membro" on public.precifica_membros for insert to authenticated
  with check (public.precifica_papel(empresa_id) = 'dono');
create policy "dono altera membro" on public.precifica_membros for update to authenticated
  using (public.precifica_papel(empresa_id) = 'dono') with check (public.precifica_papel(empresa_id) = 'dono');
create policy "dono remove membro" on public.precifica_membros for delete to authenticated
  using (public.precifica_papel(empresa_id) = 'dono' and user_id <> (select auth.uid()));

create policy "membro le notas" on public.precifica_notas for select to authenticated
  using (public.precifica_papel(empresa_id) is not null);
create policy "editor grava notas" on public.precifica_notas for insert to authenticated
  with check (public.precifica_papel(empresa_id) in ('dono', 'editor'));
create policy "editor apaga notas" on public.precifica_notas for delete to authenticated
  using (public.precifica_papel(empresa_id) in ('dono', 'editor'));

create policy "membro le produtos" on public.precifica_produtos for select to authenticated
  using (public.precifica_papel(empresa_id) is not null);
create policy "editor cria produtos" on public.precifica_produtos for insert to authenticated
  with check (public.precifica_papel(empresa_id) in ('dono', 'editor'));
create policy "editor altera produtos" on public.precifica_produtos for update to authenticated
  using (public.precifica_papel(empresa_id) in ('dono', 'editor'))
  with check (public.precifica_papel(empresa_id) in ('dono', 'editor'));
create policy "editor apaga produtos" on public.precifica_produtos for delete to authenticated
  using (public.precifica_papel(empresa_id) in ('dono', 'editor'));

create policy "membro le simulacoes" on public.precifica_simulacoes for select to authenticated
  using (public.precifica_papel(empresa_id) is not null);
create policy "editor salva simulacao" on public.precifica_simulacoes for insert to authenticated
  with check (public.precifica_papel(empresa_id) in ('dono', 'editor') and criado_por = (select auth.uid()));
create policy "editor apaga simulacao" on public.precifica_simulacoes for delete to authenticated
  using (public.precifica_papel(empresa_id) in ('dono', 'editor'));

create policy "usuario ve o proprio uso" on public.precifica_uso_ia for select to authenticated
  using (user_id = (select auth.uid()));

create policy "dono ve historico" on public.precifica_auditoria for select to authenticated
  using (public.precifica_papel(empresa_id) = 'dono');
