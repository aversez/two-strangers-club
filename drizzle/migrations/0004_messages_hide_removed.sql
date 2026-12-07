drop policy "Participants read messages" on public.messages;
create policy "Participants read messages" on public.messages for select to authenticated
  using (public.is_participant(conversation_id) and (status = 'visible' or sender_profile_id = public.my_entity_id()));
create policy "Moderators read reported messages" on public.messages for select to authenticated
  using (public.is_moderator(auth.uid()) and exists (select 1 from public.reports r where r.message_id = messages.id));