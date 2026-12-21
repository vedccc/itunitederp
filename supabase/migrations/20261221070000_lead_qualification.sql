-- Lead qualification: companies, prospects, campaigns, messages and signals.

create schema if not exists private;

-- ---------------------------------------------------------------- tables

create table public.team_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  role       text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create table public.companies (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  industry  text not null,
  employees text not null,
  is_sample boolean not null default false
);

create table public.job_listings (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete cascade,
  title       text not null,
  location    text not null,
  is_relevant boolean not null default false,
  posted_at   timestamptz not null
);
create index on public.job_listings (company_id);

create table public.prospects (
  id         uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  full_name  text not null,
  job_title  text not null,
  city       text not null,
  country    text not null,
  phone      text,
  email      text,
  followers  integer not null default 0,
  is_sample  boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.prospects (company_id);

create table public.linkedin_posts (
  id          uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.prospects (id) on delete cascade,
  body        text not null,
  is_hiring   boolean not null default false,
  roles       text[] not null default '{}',
  likes       integer not null default 0,
  comments    integer not null default 0,
  reposts     integer not null default 0,
  posted_at   timestamptz not null
);
create index on public.linkedin_posts (prospect_id, posted_at desc);

create table public.campaigns (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) between 1 and 120),
  description     text not null default '',
  goal            text not null default '',
  context         text not null default '',
  channels        text[] not null
                    check (channels <@ array['whatsapp', 'email', 'linkedin', 'indeed']
                           and channels && array['whatsapp', 'email']),
  whatsapp_steps  integer not null default 4 check (whatsapp_steps between 1 and 10),
  whatsapp_gap    integer not null default 2 check (whatsapp_gap between 1 and 30),
  email_steps     integer not null default 5 check (email_steps between 1 and 10),
  email_gap       integer not null default 3 check (email_gap between 1 and 30),
  qualify_score   integer not null default 70 check (qualify_score between 1 and 100),
  stop_on_reply   boolean not null default true,
  auto_reply      boolean not null default true,
  send_from       time not null default '09:00',
  send_to         time not null default '18:00',
  status          text not null default 'running' check (status in ('running', 'paused')),
  paused_at       timestamptz,
  created_by      uuid references auth.users (id) on delete set null,
  created_by_name text not null default 'Admin',
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  check (send_from < send_to)
);

create table public.campaign_leads (
  id             uuid primary key default gen_random_uuid(),
  campaign_id    uuid not null references public.campaigns (id) on delete cascade,
  prospect_id    uuid not null references public.prospects (id) on delete cascade,
  stage          text not null default 'queued'
                   check (stage in ('queued', 'contacting', 'engaged', 'nurturing', 'qualified', 'disqualified')),
  paused_at      timestamptz,
  handed_over_at timestamptz,
  created_at     timestamptz not null default now(),
  unique (campaign_id, prospect_id)
);
create index on public.campaign_leads (prospect_id);

create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  lead_id      uuid not null references public.campaign_leads (id) on delete cascade,
  channel      text not null check (channel in ('whatsapp', 'email')),
  direction    text not null check (direction in ('outbound', 'inbound')),
  -- sequence: numbered step, auto_reply: written by the agent, manual: written by a teammate
  kind         text not null check (kind in ('sequence', 'auto_reply', 'manual', 'reply')),
  step         integer,
  subject      text,
  body         text not null check (length(trim(body)) > 0),
  sentiment    text check (sentiment in ('positive', 'neutral', 'negative')),
  status       text not null default 'scheduled'
                 check (status in ('scheduled', 'sent', 'delivered', 'read', 'received', 'cancelled')),
  -- when it is due while scheduled; when it was sent or received afterwards
  occurs_at    timestamptz not null,
  opened_at    timestamptz,
  created_at   timestamptz not null default now()
);
create index on public.messages (lead_id, occurs_at);
create index on public.messages (occurs_at) where status = 'scheduled';

create table public.agent_events (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  lead_id     uuid references public.campaign_leads (id) on delete cascade,
  kind        text not null check (kind in ('whatsapp', 'email', 'reply', 'linkedin', 'indeed', 'score', 'team')),
  detail      text not null,
  created_at  timestamptz not null default now()
);
create index on public.agent_events (campaign_id, created_at desc);
create index on public.agent_events (lead_id);

-- ---------------------------------------------------------------- access

-- security definer so the policy on team_members does not recurse into itself.
create function private.is_team_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.team_members where user_id = (select auth.uid())) $$;

revoke all on function private.is_team_member() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_team_member() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['team_members', 'companies', 'job_listings', 'prospects', 'linkedin_posts',
                           'campaigns', 'campaign_leads', 'messages', 'agent_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "team can read" on public.%I for select to authenticated using ((select private.is_team_member()))', t);
  end loop;

  -- The app writes only to these; everything else is filled in by integrations.
  foreach t in array array['campaigns', 'campaign_leads', 'messages', 'agent_events'] loop
    execute format('grant insert on public.%I to authenticated', t);
    execute format('create policy "team can add" on public.%I for insert to authenticated with check ((select private.is_team_member()))', t);
  end loop;
  foreach t in array array['campaigns', 'campaign_leads', 'messages'] loop
    execute format('create policy "team can edit" on public.%I for update to authenticated using ((select private.is_team_member())) with check ((select private.is_team_member()))', t);
  end loop;
end $$;

grant update (status, paused_at) on public.campaigns to authenticated;
grant update (stage, paused_at, handed_over_at) on public.campaign_leads to authenticated;
grant update (status, occurs_at) on public.messages to authenticated;

-- ---------------------------------------------------------------- behaviour

-- Pausing stamps the time; resuming pushes unsent messages back by the length
-- of the pause, so a long pause does not release a burst of overdue messages.
create function private.on_campaign_status() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'paused' and old.status = 'running' then
    new.paused_at := now();
  elsif new.status = 'running' and old.status = 'paused' then
    update public.messages m
       set occurs_at = m.occurs_at + (now() - coalesce(old.paused_at, now()))
      from public.campaign_leads l
     where l.id = m.lead_id and l.campaign_id = new.id
       and l.paused_at is null and m.status = 'scheduled';
    new.paused_at := null;
  end if;
  return new;
end $$;
create trigger campaign_status before update of status on public.campaigns
  for each row execute function private.on_campaign_status();

create function private.on_lead_pause() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.paused_at is not null and new.paused_at is null then
    update public.messages
       set occurs_at = occurs_at + (now() - old.paused_at)
     where lead_id = new.id and status = 'scheduled';
  end if;
  return new;
end $$;
create trigger lead_pause before update of paused_at on public.campaign_leads
  for each row execute function private.on_lead_pause();

-- A reply on either channel cancels the rest of the sequence.
create function private.on_reply() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.messages m set status = 'cancelled'
    from public.campaign_leads l join public.campaigns c on c.id = l.campaign_id
   where l.id = new.lead_id and m.lead_id = new.lead_id
     and c.stop_on_reply and m.status = 'scheduled' and m.kind = 'sequence';
  return null;
end $$;
create trigger reply_received after insert on public.messages
  for each row when (new.direction = 'inbound') execute function private.on_reply();

-- Creates the campaign, its leads and every scheduled message in one transaction.
-- Templates are arrays of {"subject": "...", "body": "..."} with {first}, {company}
-- and {industry} placeholders.
create function public.launch_campaign(
  details jsonb, prospect_ids uuid[], whatsapp_templates jsonb, email_templates jsonb, tz text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  c         public.campaigns;
  day_start timestamptz;
  day_end   timestamptz;
  first_at  timestamptz;
  spacing   interval;
  added     integer;
begin
  if coalesce(array_length(prospect_ids, 1), 0) = 0 then
    raise exception 'Select at least one prospect';
  end if;

  insert into public.campaigns
    (name, description, goal, context, channels, whatsapp_steps, whatsapp_gap, email_steps, email_gap,
     qualify_score, stop_on_reply, auto_reply, send_from, send_to, created_by, created_by_name)
  values
    (trim(details ->> 'name'), details ->> 'description', details ->> 'goal', details ->> 'context',
     array(select jsonb_array_elements_text(details -> 'channels')),
     (details ->> 'whatsapp_steps')::int, (details ->> 'whatsapp_gap')::int,
     (details ->> 'email_steps')::int, (details ->> 'email_gap')::int,
     (details ->> 'qualify_score')::int, (details ->> 'stop_on_reply')::boolean, (details ->> 'auto_reply')::boolean,
     (details ->> 'send_from')::time, (details ->> 'send_to')::time,
     (select auth.uid()),
     coalesce((select full_name from public.team_members where user_id = (select auth.uid())), 'Admin'))
  returning * into c;

  insert into public.campaign_leads (campaign_id, prospect_id)
  select c.id, p.id from public.prospects p where p.id = any (prospect_ids);
  get diagnostics added = row_count;
  if added = 0 then
    raise exception 'None of the selected prospects exist any more';
  end if;

  -- Start today if there is still sending time left, otherwise tomorrow.
  day_start := ((now() at time zone tz)::date + c.send_from) at time zone tz;
  day_end   := ((now() at time zone tz)::date + c.send_to) at time zone tz;
  first_at  := greatest(day_start, now() + interval '10 minutes');
  if first_at >= day_end then
    first_at := day_start + interval '1 day';
    day_end  := day_end + interval '1 day';
  end if;
  spacing := least(interval '5 minutes', (day_end - first_at) / added);

  insert into public.messages (lead_id, channel, direction, kind, step, subject, body, status, occurs_at)
  select l.id, s.channel, 'outbound', 'sequence', s.step,
         replace(replace(replace(s.tpl ->> 'subject', '{first}', l.first), '{company}', l.company), '{industry}', l.industry),
         replace(replace(replace(s.tpl ->> 'body', '{first}', l.first), '{company}', l.company), '{industry}', l.industry),
         'scheduled',
         first_at + spacing * (l.rn - 1) + make_interval(days => (s.step - 1)::int * s.gap)
    from (select cl.id, split_part(p.full_name, ' ', 1) as first, co.name as company, co.industry,
                 row_number() over (order by p.full_name, p.id) as rn
            from public.campaign_leads cl
            join public.prospects p on p.id = cl.prospect_id
            join public.companies co on co.id = p.company_id
           where cl.campaign_id = c.id) l
   cross join (
          select 'whatsapp' as channel, c.whatsapp_gap as gap, t.ord as step, t.tpl
            from jsonb_array_elements(whatsapp_templates) with ordinality t (tpl, ord)
           where 'whatsapp' = any (c.channels) and t.ord <= c.whatsapp_steps
          union all
          select 'email', c.email_gap, t.ord, t.tpl
            from jsonb_array_elements(email_templates) with ordinality t (tpl, ord)
           where 'email' = any (c.channels) and t.ord <= c.email_steps) s;

  insert into public.agent_events (campaign_id, kind, detail)
  values (c.id, 'team', 'Campaign launched with ' || added || ' prospects');

  return c.id;
end $$;

revoke all on function public.launch_campaign(jsonb, uuid[], jsonb, jsonb, text) from public, anon;
grant execute on function public.launch_campaign(jsonb, uuid[], jsonb, jsonb, text) to authenticated;

-- Open dashboards update when the agent records something new.
alter publication supabase_realtime add table public.agent_events;
