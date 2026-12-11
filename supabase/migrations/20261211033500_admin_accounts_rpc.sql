-- Painel admin (/contas): lista as contas do site so para o dono e admins por e-mail.
-- A RPC nao existia no projeto novo (drift do banco antigo), entao o painel abria vazio.
create or replace function public.admin_accounts()
returns table(email text, created_at timestamptz, last_sign_in_at timestamptz, username text, display_name text)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or (
    auth.uid() <> '60254e77-1a4c-4be8-8b77-3d29a537785f'::uuid
    and lower(coalesce(auth.jwt() ->> 'email', '')) <> 'marcus007barbosaz@gmail.com'
  ) then
    raise exception 'Não autorizado';
  end if;

  return query
    select u.email::text, u.created_at, u.last_sign_in_at, p.username, p.display_name
    from auth.users u
    left join public.profiles p on p.id = u.id
    order by u.created_at desc;
end;
$$;

revoke all on function public.admin_accounts() from public, anon;
grant execute on function public.admin_accounts() to authenticated;
