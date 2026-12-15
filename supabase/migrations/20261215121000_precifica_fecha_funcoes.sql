-- Funções de gatilho não devem ser chamadas pela API (alerta do verificador de segurança).
-- precifica_papel continua liberada para usuários logados porque as políticas RLS usam ela;
-- chamada direta só revela o papel do próprio usuário.
revoke execute on function public.precifica_auditar() from public, anon, authenticated;
revoke execute on function public.precifica_dono_automatico() from public, anon, authenticated;
revoke execute on function public.precifica_tocar() from public, anon, authenticated;
revoke execute on function public.precifica_papel(uuid) from public, anon;
grant execute on function public.precifica_papel(uuid) to authenticated;
