-- Leads: people the team is in touch with, added by hand or read from business cards.

create table public.leads (
  id              uuid primary key default gen_random_uuid(),
  full_name       text not null check (length(trim(full_name)) between 1 and 200),
  job_title       text,
  company         text,
  industry        text,
  email           text,
  phone           text,
  other_phone     text,
  website         text,
  address         text,
  city            text,
  country         text,
  notes           text,
  status          text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'won', 'lost')),
  source          text not null default 'manual' check (source in ('manual', 'business_card')),
  card_path       text,
  -- Fields Claude could not read clearly. Emptied once a teammate saves the lead.
  unclear_fields  text[] not null default '{}',
  is_sample       boolean not null default false,
  created_by      uuid default auth.uid() references auth.users (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index on public.leads (created_at desc);
-- The same person uploaded twice, even at the same moment, is stored once.
create unique index leads_person on public.leads (lower(full_name), lower(email)) where email is not null;

alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
grant select, insert, delete on public.leads to authenticated;
grant update (full_name, job_title, company, industry, email, phone, other_phone, website, address, city, country,
              notes, status, unclear_fields) on public.leads to authenticated;
grant all on public.leads to service_role;

create policy "team can read" on public.leads for select to authenticated using ((select private.is_team_member()));
create policy "team can add" on public.leads for insert to authenticated with check ((select private.is_team_member()));
create policy "team can edit" on public.leads for update to authenticated
  using ((select private.is_team_member())) with check ((select private.is_team_member()));
create policy "team can remove" on public.leads for delete to authenticated using ((select private.is_team_member()));

-- Card photos hold personal details, so the bucket is private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-cards', 'business-cards', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "team can read cards" on storage.objects for select to authenticated
  using (bucket_id = 'business-cards' and (select private.is_team_member()));
create policy "team can add cards" on storage.objects for insert to authenticated
  with check (bucket_id = 'business-cards' and (select private.is_team_member()));
create policy "team can remove cards" on storage.objects for delete to authenticated
  using (bucket_id = 'business-cards' and (select private.is_team_member()));
