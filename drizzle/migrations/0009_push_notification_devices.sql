create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (char_length(token) between 20 and 4096),
  user_id uuid not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_tokens_profile_idx on public.push_tokens (profile_id);
grant select on public.push_tokens to authenticated;
grant all on public.push_tokens to service_role;
alter table public.push_tokens enable row level security;
create policy "Members read own push devices" on public.push_tokens for select to authenticated using (user_id = auth.uid());

alter table public.notifications add column pushed_at timestamptz;
update public.notifications set pushed_at = created_at where pushed_at is null;
create index notifications_unpushed_idx on public.notifications (actor_profile_id, created_at) where pushed_at is null;

-- A device belongs to whoever enabled push on it last.
create or replace function public.register_push_token(_token text)
returns void language plpgsql security definer set search_path = public as $$
declare _me uuid := public.my_entity_id();
begin
  if auth.uid() is null or _me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if _token is null or char_length(_token) not between 20 and 4096 then raise exception 'PUSH_TOKEN_INVALID'; end if;
  insert into public.push_tokens (token, user_id, profile_id) values (_token, auth.uid(), _me)
  on conflict (token) do update set user_id = excluded.user_id, profile_id = excluded.profile_id, last_seen_at = now();
end $$;

create or replace function public.remove_push_token(_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  delete from public.push_tokens where token = _token and user_id = auth.uid();
end $$;

revoke execute on function public.register_push_token(text) from public, anon;
revoke execute on function public.remove_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated, service_role;
grant execute on function public.remove_push_token(text) to authenticated, service_role;
grant execute on function public.entity_name(uuid) to service_role;