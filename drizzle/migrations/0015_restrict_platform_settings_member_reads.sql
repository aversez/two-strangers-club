drop policy if exists "Members read settings" on public.platform_settings;

create policy "Members read client settings"
on public.platform_settings
for select
to authenticated
using (
  key in (
    'community.daily_post_limit',
    'community.max_mentions',
    'connections.daily_request_limit',
    'connections.intro_min_length',
    'legal.versions',
    'matching.min_signals',
    'matching.weights',
    'messages.daily_request_limit',
    'messages.group_max_members',
    'messages.per_minute_limit',
    'messages.request_message_limit',
    'messages.requests_enabled',
    'messages.voice_max_seconds'
  )
);

create policy "Staff read settings"
on public.platform_settings
for select
to authenticated
using (public.is_staff(auth.uid()));