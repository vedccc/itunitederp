-- Keep the text of every email that went out, so the team can read exactly what each person got.
-- Null means the text was not kept: test emails sent before this change.
alter table public.sent_emails add column body text;

-- A campaign email's text is its task's, already filled in for the lead when the task was made.
update public.sent_emails s set body = t.body
  from public.flow_tasks t
 where s.task_id = t.id and s.body is null;

create or replace function private.email_sent(task uuid, sent_id text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.flow_tasks set message_id = sent_id, sending_at = null, send_error = null where id = task;
  insert into public.sent_emails (message_id, kind, task_id, flow_id, flow_name, lead_id, to_email, to_name, subject, body)
  select sent_id, 'campaign', t.id, f.id, f.name, l.id, trim(l.email), l.full_name, coalesce(t.subject, ''), t.body
    from public.flow_tasks t
    join public.flow_people p on p.id = t.person_id
    join public.flows f on f.id = p.flow_id
    join public.leads l on l.id = p.lead_id
   where t.id = task
  on conflict (message_id) do nothing;
  if exists (select 1 from public.flow_tasks where id = task and status = 'due') then
    perform private.flow_close(task, 'done', null);
  end if;
end $$;

-- body defaults to null, so the send-test-email function deployed before this change keeps working.
drop function private.test_email_sent(uuid, text, text, text, uuid, uuid);
create function private.test_email_sent(by_user uuid, sent_id text, to_address text, subject text, lead uuid, flow uuid, body text default null)
returns void language sql set search_path = ''
as $$
  -- lead is the person whose details filled the test in; the email itself went to to_address.
  insert into public.sent_emails (message_id, kind, flow_id, flow_name, lead_id, to_email, subject, body, sent_by)
  values (sent_id, 'test', flow, (select name from public.flows where id = flow), lead, to_address, subject, body, by_user)
$$;
revoke all on function private.test_email_sent(uuid, text, text, text, uuid, uuid, text) from public;
