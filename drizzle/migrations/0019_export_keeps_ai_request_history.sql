do $do$
declare _def text; _new text;
begin
  select pg_get_functiondef(p.oid) into _def from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'export_my_data';
  if position('ai_recommendation_runs' in _def) = 0 then
    _new := replace(_def, $a$('recommendation_briefs','profile_id'),$a$, $b$('recommendation_briefs','profile_id'), ('ai_recommendation_runs','profile_id'),$b$);
    if _new = _def then raise exception 'export_my_data: table list not found'; end if;
    execute _new;
  end if;
end $do$;