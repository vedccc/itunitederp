-- Every email that left the mailbox, from campaigns and test sends alike.
-- Names and subjects are copied in, so the record outlives a deleted campaign or lead.
create table public.sent_emails (
  id uuid primary key default gen_random_uuid(),
  message_id text not null unique,
  kind text not null check (kind in ('campaign', 'test')),
  task_id uuid references public.flow_tasks (id) on delete set null,
  flow_id uuid references public.flows (id) on delete set null,
  flow_name text,
  lead_id uuid references public.leads (id) on delete set null,
  to_email text not null,
  to_name text,
  subject text not null default '',
  sent_by uuid references auth.users (id) on delete set null,
  sent_at timestamptz not null default now(),
  -- Filled in when the receiving server sends the email back.
  bounced_at timestamptz,
  bounce_reason text
);
create index sent_emails_sent_at on public.sent_emails (sent_at desc);
create index sent_emails_tests on public.sent_emails (sent_by, sent_at) where kind = 'test';

alter table public.sent_emails enable row level security;
-- The app only reads it. Rows are written by the sending functions.
revoke all on public.sent_emails from anon, authenticated;
grant select on public.sent_emails to authenticated;
grant all on public.sent_emails to service_role;
create policy "team can read" on public.sent_emails for select to authenticated using ((select private.is_team_member()));
alter publication supabase_realtime add table public.sent_emails;

insert into public.sent_emails (message_id, kind, task_id, flow_id, flow_name, lead_id, to_email, to_name, subject, sent_at)
select t.message_id, 'campaign', t.id, f.id, f.name, l.id, trim(l.email), l.full_name, coalesce(t.subject, ''), t.closed_at
  from public.flow_tasks t
  join public.flow_people p on p.id = t.person_id
  join public.flows f on f.id = p.flow_id
  join public.leads l on l.id = p.lead_id
 where t.message_id is not null
on conflict (message_id) do nothing;

-- Recording a campaign email now also writes it to the list.
create or replace function private.email_sent(task uuid, sent_id text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.flow_tasks set message_id = sent_id, sending_at = null, send_error = null where id = task;
  insert into public.sent_emails (message_id, kind, task_id, flow_id, flow_name, lead_id, to_email, to_name, subject)
  select sent_id, 'campaign', t.id, f.id, f.name, l.id, trim(l.email), l.full_name, coalesce(t.subject, '')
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

-- The daily limit now counts test emails as well, since they leave the same mailbox.
create or replace function private.claim_emails(batch integer, per_day integer)
returns table (task uuid, subject text, body text, to_email text, to_name text, in_reply_to text)
language plpgsql set search_path = ''
as $$
declare room integer;
begin
  -- A run that stopped between sending and recording may have sent it already. Ask instead of sending twice.
  update public.flow_tasks t set sending_at = null, retry_at = 'infinity',
         send_error = 'Sending was interrupted. Check with the lead whether it arrived, then mark it as sent or try again.'
   where t.status = 'due' and t.sending_at < now() - interval '10 minutes';

  select per_day - count(*) into room from public.sent_emails s where s.sent_at > now() - interval '24 hours';
  if room <= 0 then return; end if;

  return query
  with picked as (
    select t.id from public.flow_tasks t
      join public.flow_people p on p.id = t.person_id
      join public.flows f on f.id = p.flow_id
      join public.leads l on l.id = p.lead_id
     where t.status = 'due' and t.kind = 'email' and t.sending_at is null and f.status = 'running'
       and coalesce(t.retry_at, now()) <= now() and nullif(trim(l.email), '') is not null
     order by t.created_at limit least(batch, room)
       for update of t skip locked
  )
  update public.flow_tasks t set sending_at = now(), attempts = t.attempts + 1
    from picked, public.flow_people p, public.leads l
   where t.id = picked.id and p.id = t.person_id and l.id = p.lead_id
  returning t.id, t.subject, t.body, trim(l.email), l.full_name,
    (select x.message_id from public.flow_tasks x where x.person_id = t.person_id and x.message_id is not null
      order by x.closed_at desc limit 1);
end $$;

-- A test send: checks the limits, and is written down only once it has gone out.
-- Returns why it may not go, or null when it may.
create function private.test_email_blocked(by_user uuid, per_day integer) returns text
language sql stable set search_path = ''
as $$
  select case
    when not exists (select 1 from public.team_members where user_id = by_user) then 'Only team members can send test emails.'
    when (select count(*) from public.sent_emails where sent_at > now() - interval '24 hours') >= per_day
      then 'The mailbox has reached today''s sending limit. Try again tomorrow.'
    when (select count(*) from public.sent_emails where kind = 'test' and sent_by = by_user and sent_at > now() - interval '1 hour') >= 10
      then 'You have sent 10 test emails in the last hour. Try again later.'
  end
$$;

create function private.test_email_sent(by_user uuid, sent_id text, to_address text, subject text, lead uuid, flow uuid)
returns void language sql set search_path = ''
as $$
  -- lead is the person whose details filled the test in; the email itself went to to_address.
  insert into public.sent_emails (message_id, kind, flow_id, flow_name, lead_id, to_email, subject, sent_by)
  values (sent_id, 'test', flow, (select name from public.flows where id = flow), lead, to_address, subject, by_user)
$$;

revoke all on function private.test_email_blocked(uuid, integer), private.test_email_sent(uuid, text, text, text, uuid, uuid) from public;
