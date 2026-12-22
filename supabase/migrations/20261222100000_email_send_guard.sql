-- Two gaps between people and the sender.

-- A teammate cannot mark or skip an email while it is being sent, or the lead
-- could get it and the campaign record it as skipped. After 10 minutes the
-- sender's own clean-up takes over, so a stuck send never blocks anyone for long.
create or replace function public.close_flow_task(task uuid, result text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_team();
  if exists (select 1 from public.flow_tasks t
              where t.id = task and t.sending_at > now() - interval '10 minutes') then
    raise exception 'This email is being sent right now. Try again in a minute.';
  end if;
  perform private.flow_close(task, result, auth.uid());
end $$;

-- A sent email is always written down as sent, even if the task was closed in
-- the meantime; it only moves the campaign on if it is still due.
create or replace function private.email_sent(task uuid, sent_id text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.flow_tasks set message_id = sent_id, sending_at = null, send_error = null where id = task;
  if exists (select 1 from public.flow_tasks where id = task and status = 'due') then
    perform private.flow_close(task, 'done', null);
  end if;
end $$;
