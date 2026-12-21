import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { buildLead, type AgentEvent, type Campaign, type Lead, type LeadBase } from "./leads";
import type { LeadRecord } from "./lead-fields";
import { serverClient } from "./supabase/server";
import type { Tables } from "./database.types";

const ms = (s: string) => Date.parse(s);
const msOrNull = (s: string | null) => (s ? Date.parse(s) : null);

/** The signed-in teammate. Accounts that are not on the team cannot continue. */
export const requireMember = cache(async () => {
  const db = await serverClient();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) redirect("/login");
  const { data, error } = await db.from("team_members").select("full_name, role").eq("user_id", auth.claims.sub).maybeSingle();
  if (error) throw new Error(`Could not load your account: ${error.message}`);
  if (!data) redirect("/login?error=not-a-member");
  return { id: auth.claims.sub, email: String(auth.claims.email ?? ""), name: data.full_name, role: data.role };
});

function toCampaign(r: Tables<"campaigns">): Campaign {
  return {
    id: r.id, name: r.name, description: r.description, goal: r.goal, context: r.context, channels: r.channels as Campaign["channels"],
    whatsappSteps: r.whatsapp_steps, emailSteps: r.email_steps, qualifyScore: r.qualify_score,
    status: r.status as Campaign["status"], pausedAt: msOrNull(r.paused_at), createdBy: r.created_by_name, createdAt: ms(r.created_at),
  };
}

const LEAD_QUERY = `
  id, campaign_id, stage, paused_at, handed_over_at,
  prospect:prospects!inner (
    full_name, job_title, city, country, phone, email, followers,
    company:companies!inner (id, name, industry, employees, jobs:job_listings (id, title, location, is_relevant, posted_at)),
    posts:linkedin_posts (id, body, is_hiring, roles, likes, comments, reposts, posted_at)
  ),
  messages (id, channel, direction, kind, step, subject, body, sentiment, status, occurs_at, opened_at),
  events:agent_events (id, kind, detail, created_at)
` as const;

const PAGE = 500;

async function loadLeads(campaigns: Campaign[], now: number): Promise<Map<string, Lead[]>> {
  const out = new Map<string, Lead[]>(campaigns.map((c) => [c.id, []]));
  if (!campaigns.length) return out;
  const db = await serverClient();
  const byId = new Map(campaigns.map((c) => [c.id, c]));
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("campaign_leads").select(LEAD_QUERY)
      .in("campaign_id", campaigns.map((c) => c.id)).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`Could not load leads: ${error.message}`);
    for (const r of data) {
      const p = r.prospect;
      const base: LeadBase = {
        id: r.id, stage: r.stage as LeadBase["stage"], pausedAt: msOrNull(r.paused_at), handedOverAt: msOrNull(r.handed_over_at),
        name: p.full_name, title: p.job_title, city: p.city, country: p.country, phone: p.phone, email: p.email, followers: p.followers,
        company: { id: p.company.id, name: p.company.name, industry: p.company.industry, employees: p.company.employees },
        jobs: p.company.jobs.map((j) => ({ id: j.id, title: j.title, location: j.location, relevant: j.is_relevant, at: ms(j.posted_at) })),
        posts: p.posts.map((x) => ({
          id: x.id, body: x.body, hiring: x.is_hiring, roles: x.roles, likes: x.likes, comments: x.comments, reposts: x.reposts, at: ms(x.posted_at),
        })),
        messages: r.messages.map((m) => ({
          id: m.id, channel: m.channel as "email", inbound: m.direction === "inbound", kind: m.kind as "sequence", step: m.step,
          subject: m.subject, body: m.body, sentiment: m.sentiment as "positive" | null, status: m.status as "sent",
          at: ms(m.occurs_at), openedAt: msOrNull(m.opened_at),
        })),
        events: r.events.map((e) => ({ id: e.id, kind: e.kind as AgentEvent["kind"], detail: e.detail, at: ms(e.created_at) })),
      };
      const c = byId.get(r.campaign_id)!;
      out.get(c.id)!.push(buildLead(base, c, now));
    }
    if (data.length < PAGE) break;
  }
  for (const list of out.values()) list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return out;
}

export async function getCampaigns() {
  await requireMember();
  const now = Date.now();
  const db = await serverClient();
  const { data, error } = await db.from("campaigns").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load campaigns: ${error.message}`);
  const campaigns = data.map(toCampaign);
  const leads = await loadLeads(campaigns, now);
  return { now, campaigns: campaigns.map((c) => ({ campaign: c, leads: leads.get(c.id)! })) };
}

export async function getCampaign(id: string) {
  await requireMember();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const now = Date.now();
  const db = await serverClient();
  const [row, own] = await Promise.all([
    db.from("campaigns").select("*").eq("id", id).maybeSingle(),
    db.from("agent_events").select("id, kind, detail, created_at").eq("campaign_id", id).is("lead_id", null)
      .order("created_at", { ascending: false }).limit(100),
  ]);
  if (row.error) throw new Error(`Could not load the campaign: ${row.error.message}`);
  if (own.error) throw new Error(`Could not load the agent log: ${own.error.message}`);
  if (!row.data) return null;
  const campaign = toCampaign(row.data);
  const leads = (await loadLeads([campaign], now)).get(campaign.id)!;
  const events: AgentEvent[] = own.data.map((e) => ({ id: e.id, kind: e.kind as AgentEvent["kind"], detail: e.detail, at: ms(e.created_at) }));
  return { now, campaign, leads, events };
}

export async function getProspects() {
  await requireMember();
  const db = await serverClient();
  const { data, error } = await db.from("prospects").select("id, full_name, job_title, company:companies!inner (name, industry)").order("full_name");
  if (error) throw new Error(`Could not load prospects: ${error.message}`);
  return data.map((p) => ({ id: p.id, name: p.full_name, title: p.job_title, company: p.company.name, industry: p.company.industry }));
}
export type ProspectOption = Awaited<ReturnType<typeof getProspects>>[number];

export async function getLeads() {
  await requireMember();
  const now = Date.now();
  const db = await serverClient();
  const { data, error } = await db.from("leads").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`Could not load leads: ${error.message}`);
  const paths = [...new Set(data.flatMap((l) => l.card_path ?? []))];
  // Card photos are private; these links stop working after an hour.
  const signed = paths.length ? (await db.storage.from("business-cards").createSignedUrls(paths, 3600)).data : [];
  const urls = new Map(signed?.map((s) => [s.path, s.signedUrl]));
  const leads = data.map(({ card_path, unclear_fields, created_at, ...l }) => ({
    ...l, status: l.status as LeadRecord["status"], source: l.source as LeadRecord["source"],
    unclear: unclear_fields as LeadRecord["unclear"], cardUrl: (card_path && urls.get(card_path)) || null, createdAt: ms(created_at),
  }));
  return { now, leads: leads satisfies LeadRecord[] as LeadRecord[] };
}
