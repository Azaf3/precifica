-- Correção: no insert ... returning, a linha devolvida é checada pela política de SELECT
-- antes do gatilho que cadastra o criador como dono. Sem isto, criar empresa falhava
-- com "new row violates row-level security policy". Quem criou sempre vê a empresa.
drop policy "membro ve empresa" on public.precifica_empresas;
create policy "membro ve empresa" on public.precifica_empresas for select to authenticated
  using (criado_por = (select auth.uid()) or public.precifica_papel(id) is not null);
