# IT United ERP

Lead qualification dashboard: campaigns, prospects, conversations and hiring signals. React (Vite), Tailwind and Supabase. There is no web server: the browser talks to Supabase, and row level security decides what each person can see and change.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:3000
```

The first login is `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env.local`.

## Database

```bash
supabase link --project-ref <ref>
supabase db push             # apply supabase/migrations
npm run seed                 # sample data and the first admin login
```

`npm run seed` replaces only the sample campaigns, so run it again whenever their dates look old. It needs the Supabase CLI signed in, or `SUPABASE_SECRET_KEY` in the environment.

After changing the schema: `supabase gen types typescript --linked --schema public > src/lib/database.types.ts`

**Access:** a signed-in user sees data only if they have a row in `team_members`. To add someone, create the user in Supabase Authentication, then insert their id into `team_members`.

## Leads and business cards

On the Leads page, "Upload business cards" sends each photo to Claude, which reads it and creates the lead. Photos are kept in the private `business-cards` storage bucket. Details Claude found hard to read are marked "Check details" until someone saves the lead. A person who is already a lead is not added twice.

The photo is read by a Supabase Edge Function, `supabase/functions/read-card`, for signed-in team members only. It needs a Claude API key, billed to that key's owner:

```bash
supabase functions deploy read-card
supabase secrets set ANTHROPIC_API_KEY=...   # or in the dashboard: Edge Functions, Secrets
```

While developing you can read cards with your own Claude subscription instead, through Claude Code on your computer: uncomment `VITE_LOCAL_CARD_READER` and `CARD_READER_OWNER` in `.env.local`. Anthropic's terms allow a subscription only for its owner's own use, so that reader answers only your computer and your login, and is never part of the hosted site.

## Email campaigns

Creating one under Campaigns, Email Campaign opens a flow builder, where the team draws the follow-up for people on the Leads page: messages, calls, reminders, waits and branches. In the code and the database this is called a flow. The database moves people along, at once after a change and every 5 minutes for waits that have ended (`run-flows` in `pg_cron`). What is due shows under "To do", and the team sends it by hand until sending is connected.

A sender would pick up `flow_tasks` rows with status `due`, then call `close_flow_task(id, 'done')`; for a reply it would call `flow_reply(person)`, and for an opened email set `flow_tasks.opened_at`. Those functions ask for a signed-in team member, so give the sender its own login.

## Put it online

The site is static files. On Render, create a **Static Site** from this repo (`render.yaml` holds the same settings):

- Build command: `npm install && npm run build`
- Publish directory: `dist`
- Environment: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Both end up in the site and are safe to be public.
- Redirects/Rewrites: source `/*`, destination `/index.html`, action **Rewrite**. Without it, reloading any page but the first gives "Not found".

## What is not connected yet

The app schedules and records messages, but nothing sends them. A worker still has to:

- send `messages` rows with status `scheduled` once `occurs_at` has passed (skip paused campaigns and leads), then update their status
- insert replies as `inbound` rows; a trigger then cancels the rest of that sequence when `stop_on_reply` is on
- write auto-replies when `auto_reply` is on, and move leads between stages using `qualify_score`
- fill `linkedin_posts` and `job_listings`, and log its work in `agent_events` (open dashboards refresh on each new event)

## Where things are

- `src/lib/brand.ts`: product name, agent name and time zone
- `src/styles.css`: theme colours
- `src/lib/templates.json`: outreach messages
- `supabase/functions/_shared/cards.ts`: what Claude is told when it reads a card
- `src/lib/flows.ts`: flow steps, templates and checks
- `src/lib/score.ts`: lead scoring
- `src/lib/leads.ts`: every number shown on the dashboards
