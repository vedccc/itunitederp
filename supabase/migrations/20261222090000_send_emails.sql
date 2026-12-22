-- Emails in flows go out by themselves, through the team's mailbox (see supabase/functions/send-emails).

alter table public.flow_tasks
  add column sending_at timestamptz,
  add column attempts integer not null default 0,
  add column send_error text,
  -- When the sender may try again. 'infinity' waits for a teammate.
  add column retry_at timestamptz,
  -- Set once sent, so the next email to the same person joins the thread.
  add column message_id text;

-- The same as close_flow_task, for callers who are not a signed-in person.
create function private.flow_close(task uuid, result text, by_user uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  p    public.flow_people;
  kind text;
  step jsonb;
begin
  if result is null or result not in ('done', 'skipped', 'answered') then raise exception 'Unknown result'; end if;
  -- The person is locked first, everywhere, so two clicks cannot both count.
  select fp.* into p from public.flow_people fp
   where fp.id = (select t.person_id from public.flow_tasks t where t.id = task) for update;
  update public.flow_tasks t
     set status = case when result = 'skipped' then 'skipped' else 'done' end, closed_at = now(), closed_by = by_user
   where t.id = task and t.status = 'due' returning t.kind into kind;
  if not found then raise exception 'Someone already finished this'; end if;

  step := p.steps -> 0;
  if result = 'answered' and step ? 'yes' then
    -- Answered on the spot, so there is nothing left to wait for.
    update public.flow_people set on_yes = null, last_sent = kind, replied_at = now() where id = p.id;
    perform private.flow_arrive(p.id, step -> 'yes');
  elsif step ? 'no' then
    if result <> 'skipped' then
      update public.flow_people set on_yes = coalesce(step -> 'yes', '[]'), last_sent = kind where id = p.id;
    end if;
    perform private.flow_arrive(p.id, step -> 'no');
  else
    perform private.flow_arrive(p.id, p.steps - 0);
  end if;
  perform private.flow_run(p.id);
end $$;

create or replace function public.close_flow_task(task uuid, result text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_team();
  perform private.flow_close(task, result, auth.uid());
end $$;

-- Hands the sender the emails that are due, and marks them so no other run takes them.
create function private.claim_emails(batch integer, per_day integer)
returns table (task uuid, subject text, body text, to_email text, to_name text, in_reply_to text)
language plpgsql set search_path = ''
as $$
declare room integer;
begin
  -- A run that stopped between sending and recording may have sent it already. Ask instead of sending twice.
  update public.flow_tasks t set sending_at = null, retry_at = 'infinity',
         send_error = 'Sending was interrupted. Check with the lead whether it arrived, then mark it as sent or try again.'
   where t.status = 'due' and t.sending_at < now() - interval '10 minutes';

  select per_day - count(*) into room from public.flow_tasks t
   where t.kind = 'email' and t.message_id is not null and t.closed_at > now() - interval '24 hours';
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

create function private.email_sent(task uuid, sent_id text) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.flow_tasks set message_id = sent_id, sending_at = null, send_error = null where id = task;
  perform private.flow_close(task, 'done', null);
end $$;

create function private.email_failed(task uuid, error text, final boolean) returns void
language plpgsql set search_path = ''
as $$
begin
  update public.flow_tasks
     set sending_at = null, send_error = left(error, 500),
         retry_at = case when final or attempts >= 3 then 'infinity'::timestamptz else now() + interval '30 minutes' end
   where id = task and status = 'due';
end $$;

-- A teammate fixed the problem: send it on the next run.
create function public.retry_email(task uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_team();
  update public.flow_tasks set retry_at = null, send_error = null, attempts = 0, sending_at = null
   where id = task and status = 'due' and kind = 'email';
end $$;

revoke all on function public.retry_email(uuid) from public, anon;
grant execute on function public.retry_email(uuid) to authenticated;
revoke all on function private.flow_close(uuid, text, uuid), private.claim_emails(integer, integer),
  private.email_sent(uuid, text), private.email_failed(uuid, text, boolean) from public;

-- Every minute. The function takes no input and only sends what is already due, so it needs no key.
create extension if not exists pg_net;
select cron.schedule('send-emails', '* * * * *', $job$
  select net.http_post(url := 'https://cvcpzekfcufyeblnkiqt.supabase.co/functions/v1/send-emails', body := '{}'::jsonb, timeout_milliseconds := 150000)
$job$);
