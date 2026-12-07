create or replace function public.card_avatar(_profile_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when _profile_id = public.my_entity_id()
    then (select p.avatar_url from public.profiles p where p.id = _profile_id)
    else (select c.avatar_url from public.member_cards(array[_profile_id]) c limit 1) end
$$;
revoke execute on function public.card_avatar(uuid) from public, anon;
grant execute on function public.card_avatar(uuid) to authenticated, service_role;

do $$
declare _f regprocedure; _def text;
begin
  foreach _f in array array['public.feed_posts(uuid, boolean, int)'::regprocedure, 'public.post_comments(uuid)'::regprocedure,
                            'public.my_conversations()'::regprocedure, 'public.notifications_feed(int)'::regprocedure] loop
    _def := pg_get_functiondef(_f);
    _def := replace(_def, 'op.avatar_url', 'public.card_avatar(op.id)');
    _def := replace(_def, 'a.avatar_url', 'public.card_avatar(a.id)');
    execute _def;
  end loop;
end $$;