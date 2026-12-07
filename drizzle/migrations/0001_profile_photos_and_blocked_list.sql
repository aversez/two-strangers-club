
create policy "Members upload own profile photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Members update own profile photos" on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Members delete own profile photos" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Approved members view profile photos" on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_approved(auth.uid())));

create or replace function public.my_blocked_members()
returns table (id uuid, display_name text, blocked_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(c.display_name, p.display_name), b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_profile_id
  left join public.couples c on c.primary_profile_id = p.id and c.status = 'active'
  where b.blocker_profile_id = public.my_entity_id()
  order by b.created_at desc
$$;
revoke execute on function public.my_blocked_members() from public, anon;
grant execute on function public.my_blocked_members() to authenticated, service_role;
