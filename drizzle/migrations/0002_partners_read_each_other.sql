
create or replace function public.is_my_partner(_profile_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.couples c
    where (c.primary_profile_id = auth.uid() and c.partner_profile_id = _profile_id)
       or (c.partner_profile_id = auth.uid() and c.primary_profile_id = _profile_id))
$$;
revoke execute on function public.is_my_partner(uuid) from public, anon;
grant execute on function public.is_my_partner(uuid) to authenticated, service_role;
create policy "Partners read each other's profile" on public.profiles for select to authenticated using (public.is_my_partner(id));
