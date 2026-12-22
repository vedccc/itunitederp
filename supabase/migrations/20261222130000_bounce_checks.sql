-- When the mailbox was last checked for bounce notices. The Sent screen calls an email
-- "Delivered" only when no bounce came back and this check is recent.
create table public.mailbox_checks (
  id boolean primary key default true check (id),
  checked_at timestamptz not null
);
alter table public.mailbox_checks enable row level security;
revoke all on public.mailbox_checks from anon, authenticated;
grant select on public.mailbox_checks to authenticated;
grant all on public.mailbox_checks to service_role;
create policy "team can read" on public.mailbox_checks for select to authenticated using ((select private.is_team_member()));

-- Every 10 minutes. Takes no input and only reads bounce notices, so it needs no key.
select cron.schedule('check-bounces', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://cvcpzekfcufyeblnkiqt.supabase.co/functions/v1/check-bounces',
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
$$);
