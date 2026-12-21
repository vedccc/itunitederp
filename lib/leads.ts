// View models and the numbers derived from them. Every stat on screen is counted
// from the same lead list its drill-down shows, so the two cannot disagree.
import { DAY, ago, plural, startOfDay } from "./format";
import { ACTIVE_DAYS, scoreLead, type ScorePart } from "./score";

export type Channel = "whatsapp" | "email" | "linkedin" | "indeed";
export type Outreach = "whatsapp" | "email";
export type Stage = "queued" | "contacting" | "engaged" | "nurturing" | "qualified" | "disqualified";
export type Sentiment = "positive" | "neutral" | "negative";
export const STAGES: Stage[] = ["queued", "contacting", "engaged", "nurturing", "qualified", "disqualified"];
export const STAGE_LABEL: Record<Stage, string> = {
  queued: "Queued", contacting: "Contacting", engaged: "Engaged",
  nurturing: "Nurturing", qualified: "Qualified", disqualified: "Disqualified",
};

export type Campaign = {
  id: string; name: string; description: string; goal: string; context: string; channels: Channel[];
  whatsappSteps: number; emailSteps: number; qualifyScore: number;
  status: "running" | "paused"; pausedAt: number | null; createdBy: string; createdAt: number;
};
export type Message = {
  id: string; channel: Outreach; inbound: boolean; kind: "sequence" | "auto_reply" | "manual" | "reply";
  step: number | null; subject: string | null; body: string; sentiment: Sentiment | null;
  status: "scheduled" | "sent" | "delivered" | "read" | "received" | "cancelled"; at: number; openedAt: number | null;
};
export type Post = {
  id: string; body: string; hiring: boolean; roles: string[]; likes: number; comments: number; reposts: number; at: number;
};
export type Job = { id: string; title: string; location: string; relevant: boolean; at: number };
export type EventKind = "whatsapp" | "email" | "reply" | "linkedin" | "indeed" | "score" | "team";
export type AgentEvent = { id: string; kind: EventKind; detail: string; at: number };

export type LeadBase = {
  id: string; stage: Stage; pausedAt: number | null; handedOverAt: number | null;
  name: string; title: string; city: string; country: string; phone: string | null; email: string | null; followers: number;
  company: { id: string; name: string; industry: string; employees: string };
  jobs: Job[]; posts: Post[]; messages: Message[]; events: AgentEvent[];
};
export type Thread = {
  total: number; done: number; lastSentAt: number | null; nextAt: number | null;
  repliedAt: number | null; sentiment: Sentiment | null; opened: boolean;
};
export type Lead = LeadBase & {
  threads: Partial<Record<Outreach, Thread>>;
  contacted: boolean; replied: boolean; sentiment: Sentiment | null; repliedAt: number | null;
  linkedin: { active: boolean; lastPostAt: number | null; hiringPosts: number; roles: string[]; checkedAt: number | null };
  indeed: { open: number; relevant: number; checkedAt: number | null };
  hiring: boolean; score: number; parts: ScorePart[]; heat: "hot" | "warm" | "cold";
  next: { at: number; label: string; channel: Outreach } | null;
  summary: string;
};

export const wasSent = (m: Message) => !m.inbound && m.status !== "scheduled" && m.status !== "cancelled";
const latest = (xs: number[]) => (xs.length ? Math.max(...xs) : null);
export const stepName = (m: Pick<Message, "kind" | "step">) =>
  m.kind === "auto_reply" ? "AI auto-reply" : m.kind === "manual" ? "From your team"
  : m.kind === "reply" ? "Reply" : m.step === 1 ? "Intro" : `Follow-up #${(m.step ?? 2) - 1}`;

export function buildLead(b: LeadBase, c: Campaign, now: number): Lead {
  const messages = [...b.messages].sort((x, y) => x.at - y.at);
  const posts = [...b.posts].sort((x, y) => y.at - x.at).slice(0, 5);
  const events = [...b.events].sort((x, y) => y.at - x.at);
  const sending = c.status === "running" && !b.pausedAt;

  const threads: Lead["threads"] = {};
  for (const ch of ["whatsapp", "email"] as const) {
    if (!c.channels.includes(ch)) continue;
    const list = messages.filter((m) => m.channel === ch);
    const reply = list.findLast((m) => m.inbound);
    threads[ch] = {
      total: ch === "whatsapp" ? c.whatsappSteps : c.emailSteps,
      done: list.filter((m) => m.kind === "sequence" && wasSent(m)).length,
      lastSentAt: list.findLast(wasSent)?.at ?? null,
      nextAt: sending ? (list.find((m) => m.status === "scheduled")?.at ?? null) : null,
      repliedAt: reply?.at ?? null,
      sentiment: reply?.sentiment ?? null,
      opened: list.some((m) => m.openedAt !== null),
    };
  }

  const reply = messages.findLast((m) => m.inbound);
  const lastPostAt = posts[0]?.at ?? null;
  const active = lastPostAt !== null && now - lastPostAt < ACTIVE_DAYS * DAY;
  const hiringPosts = posts.filter((p) => p.hiring).length;
  const relevant = b.jobs.filter((j) => j.relevant).length;
  const li = c.channels.includes("linkedin");
  const ind = c.channels.includes("indeed");
  const { score, parts } = scoreLead({
    channels: c.channels, jobTitle: b.title, sentiment: reply?.sentiment ?? null, hiringPosts,
    linkedinActive: active, relevantJobs: relevant, opens: messages.filter((m) => !m.inbound && m.openedAt).length,
  });

  const first = b.name.split(" ")[0];
  const facts: string[] = [];
  if (li && lastPostAt) {
    facts.push(
      active ? `${first} is active on LinkedIn (last post ${Math.floor((now - lastPostAt) / DAY)}d ago)`
        : `${first} hasn't posted on LinkedIn in the last ${ACTIVE_DAYS} days`,
    );
    if (hiringPosts) facts.push(`${hiringPosts} of the last 5 posts mention hiring`);
  }
  if (ind) facts.push(relevant ? `${b.company.name} has ${plural(relevant, "relevant open role")}` : `no relevant open roles at ${b.company.name}`);
  if (reply) facts.push(`replied on ${reply.channel === "whatsapp" ? "WhatsApp" : "email"} (${reply.sentiment ?? "unclassified"})`);

  const up = sending ? messages.find((m) => m.status === "scheduled") : undefined;
  return {
    ...b, messages, posts, events, threads,
    contacted: messages.some(wasSent), replied: !!reply, sentiment: reply?.sentiment ?? null, repliedAt: reply?.at ?? null,
    linkedin: {
      active, lastPostAt, hiringPosts, roles: [...new Set(posts.flatMap((p) => p.roles))],
      checkedAt: latest(events.filter((e) => e.kind === "linkedin").map((e) => e.at)),
    },
    indeed: { open: b.jobs.length, relevant, checkedAt: latest(events.filter((e) => e.kind === "indeed").map((e) => e.at)) },
    hiring: (li && hiringPosts > 0) || (ind && relevant > 0),
    score, parts,
    heat: b.stage === "disqualified" ? "cold" : score >= 70 ? "hot" : score >= 40 ? "warm" : "cold",
    next: up ? { at: up.at, channel: up.channel, label: `${up.channel === "whatsapp" ? "WhatsApp" : "Email"} ${stepName(up).toLowerCase()}` } : null,
    summary: facts.length ? facts.join("; ").replace(/^./, (s) => s.toUpperCase()) + "." : "No signals collected yet.",
  };
}

export type DayPoint = { at: number; whatsapp: number; email: number; replies: number };
export function dailyActivity(leads: LeadBase[], now: number, days = 14): DayPoint[] {
  const first = startOfDay(now) - (days - 1) * DAY;
  const out = Array.from({ length: days }, (_, i) => ({ at: first + i * DAY, whatsapp: 0, email: 0, replies: 0 }));
  for (const l of leads) for (const m of l.messages) {
    const p = out[Math.floor((m.at - first) / DAY)];
    if (!p) continue;
    if (m.inbound) p.replies++;
    else if (wasSent(m)) p[m.channel]++;
  }
  return out;
}

/** Messages of one type that happened, or are still due, today. */
export function todayCount(leads: Lead[], now: number, ch: Outreach, what: "sent" | "replies" | "due", running: boolean) {
  const from = startOfDay(now);
  const to = from + DAY;
  const match = (l: Lead) => (m: Message) => {
    if (m.channel !== ch) return false;
    if (what === "due") return running && !l.pausedAt && m.status === "scheduled" && m.at < to;
    return m.at >= from && m.at < to && (what === "sent" ? wasSent(m) : m.inbound);
  };
  const hits = leads.map((l) => [l, l.messages.filter(match(l)).length] as const).filter(([, n]) => n);
  return { count: hits.reduce((s, [, n]) => s + n, 0), leads: hits.map(([l]) => l) };
}

export const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

export const nextLabel = (l: Lead, c: Campaign) =>
  l.handedOverAt ? "With sales" : c.status === "paused" ? "Campaign paused" : l.pausedAt ? "Agent paused"
  : l.stage === "qualified" ? "Hand over to sales" : null;

export const threadStatus = (t: Thread, now: number) =>
  t.repliedAt ? `Replied ${ago(t.repliedAt, now)}` : !t.lastSentAt ? "Not started"
  : t.opened ? "Opened, no reply" : `Sent ${ago(t.lastSentAt, now)}`;
