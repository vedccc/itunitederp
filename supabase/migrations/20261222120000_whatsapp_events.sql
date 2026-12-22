-- What the WhatsApp Cloud API sends to the webhook: incoming messages and delivery statuses,
-- kept as Meta sent them. Written only by the whatsapp-webhook function.
create table public.whatsapp_events (
  id bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  kind text not null check (kind in ('message', 'status', 'other')),
  wa_id text,        -- the other side's WhatsApp number
  message_id text,   -- Meta's id for the message (wamid...)
  payload jsonb not null
);
create index whatsapp_events_received on public.whatsapp_events (received_at desc);
create index whatsapp_events_number on public.whatsapp_events (wa_id, received_at desc);

alter table public.whatsapp_events enable row level security;
revoke all on public.whatsapp_events from anon, authenticated;
grant select on public.whatsapp_events to authenticated;
grant all on public.whatsapp_events to service_role;
create policy "team can read" on public.whatsapp_events for select to authenticated using ((select private.is_team_member()));
