-- Flow steps that fit this CRM: calls and reminders for the team instead of LinkedIn.

alter table public.flow_tasks drop constraint flow_tasks_kind_check;
alter table public.flow_tasks add constraint flow_tasks_kind_check check (kind in ('whatsapp', 'email', 'call', 'task'));

-- Keep in step with fillIn() in src/lib/flows.ts.
create or replace function private.flow_text(tpl text, l public.leads) returns text
language sql immutable set search_path = ''
as $$
  select replace(replace(replace(replace(replace(replace(coalesce(tpl, ''),
    '{first}', split_part(trim(l.full_name), ' ', 1)),
    '{name}', trim(l.full_name)),
    '{company}', coalesce(nullif(trim(l.company), ''), 'your company')),
    '{title}', coalesce(nullif(trim(l.job_title), ''), 'your role')),
    '{city}', coalesce(nullif(trim(l.city), ''), 'your city')),
    '{industry}', coalesce(nullif(trim(l.industry), ''), 'your industry'))
$$;

create or replace function private.flow_run(person uuid) returns void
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
      when 'whatsapp', 'email', 'call', 'task' then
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

-- Marks a task done, skipped, or (for a call) answered, and moves the person on.
drop function public.close_flow_task(uuid, boolean);
create function public.close_flow_task(task uuid, result text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  p    public.flow_people;
  kind text;
  step jsonb;
begin
  perform private.require_team();
  if result is null or result not in ('done', 'skipped', 'answered') then raise exception 'Unknown result'; end if;
  -- The person is locked first, everywhere, so two clicks cannot both count.
  select fp.* into p from public.flow_people fp
   where fp.id = (select t.person_id from public.flow_tasks t where t.id = task) for update;
  update public.flow_tasks t
     set status = case when result = 'skipped' then 'skipped' else 'done' end, closed_at = now(), closed_by = auth.uid()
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
revoke all on function public.close_flow_task(uuid, text) from public, anon;
grant execute on function public.close_flow_task(uuid, text) to authenticated;
