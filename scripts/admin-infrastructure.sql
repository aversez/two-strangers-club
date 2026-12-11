create or replace function public.club_admin_infrastructure() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
 return jsonb_build_object(
 'scheduler',(select jsonb_build_object('active',j.active,'schedule',j.schedule,'last_status',(select d.status from cron.job_run_details d where d.jobid=j.jobid order by d.runid desc limit 1),'last_run',(select d.start_time from cron.job_run_details d where d.jobid=j.jobid order by d.runid desc limit 1)) from cron.job j where j.jobname='club-event-location-release' limit 1),
 'plans',(select count(*) from public.membership_plans where is_active),
 'payments_pending',(select count(*) from public.payments where status='initiated' and not is_demo),
 'locations_due',(select count(*) from public.events e left join public.event_private p on p.event_id=e.id where e.delayed_address and e.status='published' and not e.is_demo and e.starts_at between now() and now()+interval '168 hours' and nullif(trim(p.address),'') is null));
end $$;
create or replace function public.club_admin_schedule_locations(_active boolean,_minutes integer) returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare j bigint;
begin
 if auth.uid() is null or not public.is_staff(auth.uid()) then raise exception 'FORBIDDEN'; end if;
 if _minutes is null or _minutes not in (1,5,15) or _active is null then raise exception 'INVALID_INPUT'; end if;
 select jobid into strict j from cron.job where jobname='club-event-location-release';
 perform cron.alter_job(j,schedule:='*/'||_minutes::text||' * * * *',active:=_active);
 insert into public.audit_logs(actor_id,action,entity,entity_id,details) values(auth.uid(),'location_schedule_updated','scheduler',j::text,jsonb_build_object('active',_active,'minutes',_minutes));
end $$;
revoke all on function public.club_admin_infrastructure(),public.club_admin_schedule_locations(boolean,integer) from public,anon;
grant execute on function public.club_admin_infrastructure(),public.club_admin_schedule_locations(boolean,integer) to authenticated;
