# IT United ERP

Lead qualification dashboard: campaigns, prospects, conversations and hiring signals. Next.js, Tailwind and Supabase.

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

After changing the schema: `supabase gen types typescript --linked --schema public > lib/database.types.ts`

**Access:** a signed-in user sees data only if they have a row in `team_members`. To add someone, create the user in Supabase Authentication, then insert their id into `team_members`.

## Leads and business cards

On the Leads page, "Upload business cards" sends each photo to Claude, which reads it and creates the lead. Photos are kept in the private `business-cards` storage bucket. Details Claude found hard to read are marked "Check details" until someone saves the lead. A person who is already a lead is not added twice.

Claude can be reached in two ways, set in `.env.local`:

- `ANTHROPIC_API_KEY`: for teammates and hosting. Billed to your Console account.
- `CARD_READER=claude-code`: uses the Claude Code sign-in on this computer. Anthropic's terms allow a subscription only for its owner's own use, so the app refuses this mode for anyone on another computer.

## What is not connected yet

The app schedules and records messages, but nothing sends them. A worker still has to:

- send `messages` rows with status `scheduled` once `occurs_at` has passed (skip paused campaigns and leads), then update their status
- insert replies as `inbound` rows; a trigger then cancels the rest of that sequence when `stop_on_reply` is on
- write auto-replies when `auto_reply` is on, and move leads between stages using `qualify_score`
- fill `linkedin_posts` and `job_listings`, and log its work in `agent_events` (open dashboards refresh on each new event)

## Where things are

- `lib/brand.ts`: product name, agent name and time zone
- `app/globals.css`: theme colours
- `lib/templates.json`: outreach messages
- `lib/read-card.ts`: what Claude is told when it reads a card
- `lib/score.ts`: lead scoring
- `lib/leads.ts`: every number shown on the dashboards
