-- Volume vendido no período importado: usado para pesar cada produto no resumo da empresa.
alter table public.precifica_produtos
  add column quantidade_vendida numeric(14,4) not null default 0 check (quantidade_vendida >= 0);
