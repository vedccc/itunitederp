-- Flows: message sequences the team draws itself, for people on the Leads page.
--
-- A flow is a list of steps: {"id", "type", "wait": hours, ...}. A step that
-- splits holds the lists "no" and "yes" and is always the last of its list.

create table public.flows (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) between 1 and 120),
  steps           jsonb not null default '[]' check (jsonb_typeof(steps) = 'array' and length(steps::text) < 200000),
  -- Raised by every save, so two people editing at once cannot overwrite each other.
  version         integer not null default 1,
  status          text not null default 'draft' check (status in ('draft', 'running', 'paused')),
  paused_at       timestamptz,
  created_by      uuid default auth.uid() references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.flow_people (
  id             uuid primary key default gen_random_uuid(),
  flow_id        uuid not null references public.flows (id) on delete cascade,
  lead_id        uuid not null references public.leads (id) on delete cascade,
  -- waiting: until due_at. due: a teammate has a task to finish first.
  status         text not null default 'waiting' check (status in ('waiting', 'due', 'finished', 'stopped')),
  outcome        text check (outcome in ('completed', 'handed_over')),
  -- This person's own copy of the steps ahead. The first is the current one.
  steps          jsonb not null,
  -- Where a reply to the last message leads. Empty when there is nothing to reply to.
  on_yes         jsonb,
  last_sent      text,
  waiting_since  timestamptz not null default now(),
  due_at         timestamptz not null default now(),
  replied_at     timestamptz,
  created_at     timestamptz not null default now(),
  unique (flow_id, lead_id)
);
create index on public.flow_people (lead_id);
create index on public.flow_people (due_at) where status = 'waiting';

create table public.flow_tasks (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.flow_people (id) on delete cascade,
  kind        text not null check (kind in ('whatsapp', 'email', 'linkedin_connect', 'linkedin_message', 'linkedin_visit')),
  subject     text,
  body        text not null default '',
  status      text not null default 'due' check (status in ('due', 'done', 'skipped', 'cancelled')),
  -- Filled in once an email service reports opens.
  opened_at   timestamptz,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz,
  closed_by   uuid references auth.users (id) on delete set null
);
create index on public.flow_tasks (person_id, created_at);
create index on public.flow_tasks (created_at) where status = 'due';
create unique index flow_tasks_one_due on public.flow_tasks (person_id) where status = 'due';

-- ---------------------------------------------------------------- access

do $$
declare t text;
begin
  foreach t in array array['flows', 'flow_people', 'flow_tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "team can read" on public.%I for select to authenticated using ((select private.is_team_member()))', t);
  end loop;
end $$;

-- The app writes flows directly. People and tasks change only through the functions below.
grant insert (name, steps), update (name, steps, version, updated_at), delete on public.flows to authenticated;
create policy "team can add" on public.flows for insert to authenticated with check ((select private.is_team_member()));
create policy "team can edit" on public.flows for update to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
create policy "team can remove" on public.flows for delete to authenticated using ((select private.is_team_member()));

-- ---------------------------------------------------------------- engine

-- Keep in step with fillIn() in src/lib/flows.ts.
create function private.flow_text(tpl text, l public.leads) returns text
language sql immutable set search_path = ''
as $$
  select replace(replace(replace(replace(replace(coalesce(tpl, ''),
    '{first}', split_part(trim(l.full_name), ' ', 1)),
    '{name}', trim(l.full_name)),
    '{company}', coalesce(nullif(trim(l.company), ''), 'your company')),
    '{title}', coalesce(nullif(trim(l.job_title), ''), 'your role')),
    '{city}', coalesce(nullif(trim(l.city), ''), 'your city'))
$$;

-- Puts a person in front of `ahead` and starts the first step's wait.
create function private.flow_arrive(person uuid, ahead jsonb) returns void
language plpgsql set search_path = ''
as $$
begin
  if coalesce(jsonb_array_length(ahead), 0) = 0 then
    update public.flow_people set status = 'finished', outcome = 'completed', steps = '[]' where id = person;
  else
    update public.flow_people
       set status = 'waiting', outcome = null, steps = ahead, waiting_since = now(),
           due_at = now() + make_interval(hours => greatest(0, coalesce((ahead -> 0 ->> 'wait')::int, 0)))
     where id = person;
  end if;
end $$;

-- Carries out every step whose wait is over, until there is something to wait for.
create function private.flow_run(person uuid) returns void
language plpgsql set search_path = ''
as $$
declare
  p    public.flow_people;
  l    public.leads;
  step jsonb;
  rest jsonb;
begin
  loop
    select fp.* into p from public.flow_people fp join public.flows f on f.id = fp.flow_id
     where fp.id = person and fp.status = 'waiting' and fp.due_at <= now() and f.status = 'running'
       for update of fp;
    if not found then return; end if;
    step := p.steps -> 0;
    rest := p.steps - 0;

    case step ->> 'type'
      when 'whatsapp', 'email', 'linkedin_connect', 'linkedin_message', 'linkedin_visit' then
        select * into l from public.leads where id = p.lead_id;
        insert into public.flow_tasks (person_id, kind, subject, body)
        values (p.id, step ->> 'type',
                case when step ->> 'type' = 'email' then private.flow_text(step ->> 'subject', l) end,
                private.flow_text(step ->> 'body', l));
        update public.flow_people set status = 'due' where id = p.id;
        return;
      when 'opened' then
        perform private.flow_arrive(p.id, case
          when (select t.opened_at is not null from public.flow_tasks t
                 where t.person_id = p.id and t.kind = 'email' and t.status = 'done'
                 order by t.created_at desc limit 1)
          then step -> 'yes' else step -> 'no' end);
      when 'status' then
        update public.leads set status = step ->> 'status' where id = p.lead_id;
        perform private.flow_arrive(p.id, rest);
      when 'handover' then
        update public.flow_people set status = 'finished', outcome = 'handed_over', steps = '[]', on_yes = null where id = p.id;
        return;
      else
        raise exception 'Unknown step "%"', step ->> 'type';
    end case;
  end loop;
end $$;

create function private.require_team() returns void
language plpgsql stable set search_path = ''
as $$
begin
  if not private.is_team_member() then
    raise exception 'Only team members can do this' using errcode = '42501';
  end if;
end $$;

-- Called every few minutes. One broken person must not hold up the rest.
create function private.run_flows() returns void
language plpgsql set search_path = ''
as $$
declare person uuid;
begin
  for person in
    select fp.id from public.flow_people fp join public.flows f on f.id = fp.flow_id
     where fp.status = 'waiting' and fp.due_at <= now() and f.status = 'running'
     order by fp.due_at limit 2000 for update of fp skip locked
  loop
    begin
      perform private.flow_run(person);
    exception when others then
      raise warning 'Flow person % could not be moved on: %', person, sqlerrm;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------- called by the app

-- Adds people to a flow and starts it. Anyone already in it is left alone.
create function public.start_flow(flow uuid, lead_ids uuid[]) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  f      public.flows;
  person uuid;
  added  integer := 0;
begin
  perform private.require_team();
  select * into f from public.flows where id = flow for update;
  if not found then raise exception 'This flow no longer exists'; end if;
  if jsonb_array_length(f.steps) = 0 then raise exception 'Add a step to the flow first'; end if;
  if f.status = 'draft' then
    update public.flows set status = 'running' where id = flow;
  end if;
  for person in
    insert into public.flow_people (flow_id, lead_id, steps)
    select flow, l.id, f.steps from public.leads l where l.id = any (lead_ids)
    on conflict do nothing returning id
  loop
    perform private.flow_arrive(person, f.steps);
    perform private.flow_run(person);
    added := added + 1;
  end loop;
  return added;
end $$;

create function public.pause_flow(flow uuid, pause boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  f      public.flows;
  person uuid;
begin
  perform private.require_team();
  select * into f from public.flows where id = flow for update;
  if not found then raise exception 'This flow no longer exists'; end if;
  if pause and f.status = 'running' then
    update public.flows set status = 'paused', paused_at = now() where id = flow;
  elsif not pause and f.status = 'paused' then
    -- Waits go on where they stopped, so a long pause does not end in a burst.
    update public.flow_people set due_at = due_at + (now() - greatest(f.paused_at, waiting_since))
     where flow_id = flow and status = 'waiting';
    update public.flows set status = 'running', paused_at = null where id = flow;
    for person in select id from public.flow_people where flow_id = flow and status = 'waiting' and due_at <= now() loop
      perform private.flow_run(person);
    end loop;
  end if;
end $$;

-- Marks a task sent or skipped and moves the person on.
create function public.close_flow_task(task uuid, skip boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p    public.flow_people;
  kind text;
  step jsonb;
begin
  perform private.require_team();
  -- The person is locked first, everywhere, so two clicks cannot both count.
  select fp.* into p from public.flow_people fp
   where fp.id = (select t.person_id from public.flow_tasks t where t.id = task) for update;
  update public.flow_tasks t
     set status = case when skip then 'skipped' else 'done' end, closed_at = now(), closed_by = auth.uid()
   where t.id = task and t.status = 'due' returning t.kind into kind;
  if not found then raise exception 'Someone already finished this'; end if;

  step := p.steps -> 0;
  if step ? 'no' then
    if not skip then
      update public.flow_people set on_yes = coalesce(step -> 'yes', '[]'), last_sent = kind where id = p.id;
    end if;
    perform private.flow_arrive(p.id, step -> 'no');
  else
    perform private.flow_arrive(p.id, p.steps - 0);
  end if;
  perform private.flow_run(p.id);
end $$;

-- The person replied, or accepted the connection request: take that branch now.
create function public.flow_reply(person uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare p public.flow_people;
begin
  perform private.require_team();
  select * into p from public.flow_people where id = person for update;
  if not found then raise exception 'This person is no longer in the flow'; end if;
  if p.on_yes is null or p.status = 'stopped' then raise exception 'There is no sent message to reply to'; end if;
  update public.flow_tasks set status = 'cancelled', closed_at = now(), closed_by = auth.uid()
   where person_id = person and status = 'due';
  update public.flow_people set on_yes = null, replied_at = now() where id = person;
  perform private.flow_arrive(person, p.on_yes);
  perform private.flow_run(person);
end $$;

create function public.stop_flow_person(person uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_team();
  update public.flow_people set status = 'stopped', steps = '[]', on_yes = null
   where id = person and status in ('waiting', 'due');
  update public.flow_tasks set status = 'cancelled', closed_at = now(), closed_by = auth.uid()
   where person_id = person and status = 'due';
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.start_flow(uuid, uuid[])', 'public.pause_flow(uuid, boolean)',
                           'public.close_flow_task(uuid, boolean)', 'public.flow_reply(uuid)', 'public.stop_flow_person(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- The engine is reached only through the functions above and the schedule.
  foreach f in array array['private.flow_text(text, public.leads)', 'private.flow_arrive(uuid, jsonb)', 'private.flow_run(uuid)',
                           'private.require_team()', 'private.run_flows()'] loop
    execute format('revoke all on function %s from public', f);
  end loop;
end $$;

-- Open pages update when someone moves along.
alter publication supabase_realtime add table public.flow_people;

create extension if not exists pg_cron;
select cron.schedule('run-flows', '*/5 * * * *', 'select private.run_flows()');
