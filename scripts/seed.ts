// Fills the Supabase project with sample campaigns and creates the first admin.
//   npm run seed
// Safe to run again: it replaces only rows marked is_sample, so the dashboards
// get fresh dates and campaigns you created yourself are kept.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import templates from "../lib/templates.json" with { type: "json" };
import { scoreLead } from "../lib/score.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const { SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME = "Admin" } = process.env;
if (!url || !SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env.local");
}

// The secret key bypasses row level security, so it is never written to disk:
// pass it as SUPABASE_SECRET_KEY, or let the signed-in Supabase CLI supply it.
function secretKey(): string {
  if (process.env.SUPABASE_SECRET_KEY) return process.env.SUPABASE_SECRET_KEY;
  const ref = new URL(url!).hostname.split(".")[0];
  const out = execFileSync("supabase", ["projects", "api-keys", "--project-ref", ref, "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return JSON.parse(out).find((k: { name: string }) => k.name === "service_role").api_key;
}
const db = createClient(url, secretKey(), { auth: { persistSession: false } });

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const IST = 5.5 * HOUR;
const NOW = Date.now();
const today = Math.floor((NOW + IST) / DAY) * DAY - IST;

let state = 20261;
const rnd = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const shuffle = <T,>(a: readonly T[]) =>
  a.map((v) => [rnd(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const uuid = (name: string) => {
  const h = createHash("sha256").update(`itunited:${name}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const iso = (t: number) => new Date(t).toISOString();

async function insert(table: string, rows: object[], upsert = false) {
  for (let i = 0; i < rows.length; i += 400) {
    const part = rows.slice(i, i + 400);
    const { error } = upsert ? await db.from(table).upsert(part) : await db.from(table).insert(part);
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

// ------------------------------------------------------------------ people

type Company = { id: string; name: string; industry: string; employees: string; roles: string[]; indeed: boolean };
const COMPANIES: Company[] = (
  [
    ["CloudNest", "SaaS", "1-10", ["Python Developer", "QA Automation Engineer", "Flutter Developer"], true],
    ["Zestify Foods", "FoodTech", "51-200", ["React Developer", "Node.js Developer"], true],
    ["Logiq Freight", "Logistics", "201-500", ["Backend Engineer", "DevOps Engineer"], true],
    ["TrueNorth Legal", "Legal Tech", "11-50", ["Full Stack Developer"], true],
    ["FitPulse", "Health & Fitness", "11-50", ["iOS Developer", "Flutter Developer"], false],
    ["Kinetic Motors", "Automotive", "501-1000", ["Embedded Engineer", "Data Engineer"], true],
    ["Apex Robotics", "Robotics", "51-200", [], false],
    ["PayLoop", "FinTech", "51-200", [], false],
    ["BrightPath HR", "HR Tech", "11-50", ["React Developer", "UI/UX Designer"], true],
    ["Homely Realty", "Real Estate", "51-200", [], false],
    ["EduSpark", "EdTech", "11-50", ["Flutter Developer", "Node.js Developer"], false],
    ["Lumen Energy", "CleanTech", "201-500", [], false],
    ["Orbit Travel", "Travel", "51-200", [], false],
    ["UrbanKart", "E-commerce", "201-500", ["Shopify Developer", "Data Engineer"], true],
    ["Nimbus Analytics", "SaaS", "11-50", [], false],
    ["MediTrack", "HealthTech", "51-200", ["Full Stack Developer", "QA Automation Engineer"], true],
  ] as const
).map(([name, industry, employees, roles, indeed]) => ({
  id: uuid(`co:${name}`), name, industry, employees, roles: [...roles], indeed,
}));

const FIRST = ["Aditya", "Ananya", "Emma", "Karan", "Yash", "Kavya", "Arjun", "Amit", "Daniel", "Michael", "Harsh",
  "David", "Olivia", "Sarah", "James", "Aisha", "Priya", "Rohan", "Sofia", "Neha", "Lucas", "Meera", "Vikram", "Grace"];
const LAST = ["Singh", "Joshi", "Sharma", "Reddy", "Gupta", "Nair", "Wilson", "Desai", "Brown", "Iyer", "Johnson",
  "Mehta", "Bose", "Malhotra", "Clarke", "Kapoor", "Patel", "Menon"];
const TITLES = ["Co-Founder", "CTO", "Head of Product", "Engineering Manager", "HR Manager", "Director of Technology",
  "Head of Talent", "Product Manager", "VP Engineering", "Founder"];
const PLACES = [["Bengaluru", "India"], ["Hyderabad", "India"], ["Mumbai", "India"], ["Pune", "India"], ["Delhi", "India"],
  ["Toronto", "Canada"], ["London", "United Kingdom"], ["Austin", "United States"]] as const;

type Person = {
  id: string; company: Company; name: string; title: string; hiringPosts: number; active: boolean; relevantJobs: number;
};
const names = shuffle(FIRST.flatMap((f) => LAST.map((l) => `${f} ${l}`))).slice(0, 80);

const NEUTRAL_POSTS = [
  "Three things I got wrong in my first year of running {co}. Number one: saying yes to every feature request.",
  "Spent the morning with customers instead of dashboards. Best two hours of the week.",
  "Our team shipped the new onboarding flow today. Proud of how calm the release was.",
  "Hot take: most {ind} roadmaps are just a list of the loudest requests.",
  "Heading to a conference next week. If you work in {ind}, come and say hello.",
  "We cut our weekly meetings in half this quarter. Nobody has asked for them back.",
  "Reading recommendations for a long flight? Looking for something that is not a business book.",
];
const HIRING_POSTS = [
  "If you're a {r} who wants ownership from day one, {co} is the place. Applications open this week. #NowHiring",
  "Now scaling the team at {co}. We are hiring a {r} and a {r2} immediately.",
  "We're hiring! 🚀 Looking for a {r} to join our growing team at {co}. Remote-friendly. DM me or apply via the link.",
  "Know a great {r}? We have an open role at {co} and I read every application myself.",
];

const jobs: object[] = [];
const relevantByCompany = new Map<string, number>();
for (const c of COMPANIES) {
  if (!c.indeed) continue;
  const listings = [...c.roles, ...shuffle(["Sales Executive", "Office Administrator", "Support Specialist"]).slice(0, int(1, 2))];
  relevantByCompany.set(c.id, c.roles.length + (c.roles.length < 3 ? 1 : 0));
  if (c.roles.length < 3) listings.push(`Senior ${c.roles[0]}`);
  for (const title of listings) {
    jobs.push({
      id: uuid(`job:${c.name}:${title}`), company_id: c.id, title, location: pick(["Remote", "Hybrid", "On-site"]),
      is_relevant: /Developer|Engineer|Designer/.test(title), posted_at: iso(NOW - int(1, 24) * DAY - int(0, 600) * MIN),
    });
  }
}

const posts: object[] = [];
const prospects: object[] = [];
const people: Person[] = names.map((name, i) => {
  const company = COMPANIES[i % COMPANIES.length];
  const title = TITLES[(i * 7 + Math.floor(i / 16)) % TITLES.length];
  const [city, country] = pick(PLACES);
  const id = uuid(`person:${i}`);
  // Phone numbers use ranges that are not assigned to subscribers.
  const phone =
    country === "India" ? `+91 50000 ${String(10000 + i)}`
    : country === "United Kingdom" ? `+44 7700 900${String(100 + i)}`
    : `+1 555 555 01${String(i).padStart(2, "0")}`;
  prospects.push({
    id, company_id: company.id, full_name: name, job_title: title, city, country, phone,
    email: `${name.toLowerCase().replace(" ", ".")}@${company.name.toLowerCase().replace(/\W/g, "")}.example`,
    followers: int(180, 9400), is_sample: true,
  });

  const active = rnd() < 0.68;
  const hiringPosts = active && company.roles.length ? int(0, 3) : 0;
  const slots = shuffle([0, 1, 2, 3, 4]).slice(0, hiringPosts);
  const hiring = shuffle(HIRING_POSTS);
  const neutral = shuffle(NEUTRAL_POSTS);
  let at = NOW - (active ? int(2, 20) : int(70, 160)) * DAY - int(0, 700) * MIN;
  for (let n = 0; n < 5; n++) {
    const isHiring = slots.includes(n);
    const [r, r2] = shuffle(company.roles);
    const second = r2 ?? `Senior ${r}`;
    const body = (isHiring ? hiring : neutral)[n % (isHiring ? hiring.length : neutral.length)]
      .replaceAll("{co}", company.name).replaceAll("{ind}", company.industry)
      .replaceAll("{r2}", second).replaceAll("{r}", r);
    posts.push({
      prospect_id: id, body, is_hiring: isHiring,
      roles: isHiring ? [r, second].filter((x) => body.includes(x)) : [],
      likes: int(12, 420), comments: int(0, 60), reposts: int(0, 32), posted_at: iso(at),
    });
    at -= int(3, 12) * DAY + int(0, 600) * MIN;
  }
  return { id, company, name, title, hiringPosts, active, relevantJobs: relevantByCompany.get(company.id) ?? 0 };
});

// --------------------------------------------------------------- campaigns

type Stage = "queued" | "contacting" | "engaged" | "nurturing" | "qualified" | "disqualified";
type Spec = {
  name: string; description: string; goal: string; context: string; channels: string[]; created: number;
  pausedDaysAgo?: number; qualify: number; stages: Record<Stage, number>;
};
const SPECS: Spec[] = [
  {
    name: "Hiring Signals, Q4 Outreach",
    description: "Qualify founders and tech leads who are actively hiring developers.",
    goal: "Book discovery calls with companies hiring tech roles",
    context: "We provide dedicated React, Node and Flutter developers.",
    channels: ["whatsapp", "email", "linkedin", "indeed"], created: 18, qualify: 70,
    stages: { queued: 8, contacting: 38, engaged: 4, nurturing: 3, qualified: 9, disqualified: 2 },
  },
  {
    name: "Tech Leaders, Winter Outreach",
    description: "WhatsApp and email outreach to technical decision makers.",
    goal: "Book discovery calls with technical decision makers",
    context: "We provide developers who join your existing team.",
    channels: ["whatsapp", "email", "linkedin"], created: 14, qualify: 60,
    stages: { queued: 3, contacting: 24, engaged: 3, nurturing: 3, qualified: 3, disqualified: 2 },
  },
  {
    name: "Email-first Hiring Signals",
    description: "Email outreach guided by LinkedIn and Indeed listings.",
    goal: "Find companies with open engineering roles",
    context: "We provide engineers on short notice.",
    channels: ["email", "linkedin", "indeed"], created: 22, pausedDaysAgo: 4, qualify: 70,
    stages: { queued: 5, contacting: 19, engaged: 2, nurturing: 1, qualified: 0, disqualified: 0 },
  },
];

const REPLIES: Record<string, { sentiment: string; body: string[] }> = {
  qualified: { sentiment: "positive", body: [
    "Sure, let's talk. Please send a calendar invite for next week.",
    "Good timing, we have two open roles right now. Can you share profiles?",
    "Yes, interested. What are your rates for a full-time developer?",
  ] },
  engaged: { sentiment: "neutral", body: [
    "Which technologies does your team cover?",
    "Can you send some more information about how you work?",
    "Do your developers work in our time zone?",
  ] },
  nurturing: { sentiment: "neutral", body: [
    "Not right now. Please check back next quarter.",
    "Budget is closed for this year, try me in February.",
  ] },
  disqualified: { sentiment: "negative", body: ["We don't work with agencies, thanks.", "Not interested, please remove me from your list."] },
};
const AUTO: Record<string, string> = {
  qualified: "Great to hear, {first}! I can do Thursday 11:00 AM or 4:00 PM. Which works better for you?",
  engaged: "Thanks for asking, {first}. We cover React, Node.js, Flutter and Python, and our developers overlap at least four hours with your day. Want me to send example profiles?",
  nurturing: "Understood, {first}. I'll check back then. Good luck with the rest of the quarter.",
};

type Msg = {
  id: string; lead_id: string; channel: "whatsapp" | "email"; direction: string; kind: string; step: number | null;
  subject: string | null; body: string; sentiment: string | null; status: string; occurs_at: string; opened_at: string | null;
};

const campaigns: object[] = [];
const leads: object[] = [];
const messages: Msg[] = [];
const events: object[] = [];

for (const spec of SPECS) {
  const cid = uuid(`campaign:${spec.name}`);
  const start = today - spec.created * DAY + 11 * HOUR;
  // A paused campaign stopped sending at this point.
  const end = spec.pausedDaysAgo ? today - spec.pausedDaysAgo * DAY + 17 * HOUR : NOW;
  const total = Object.values(spec.stages).reduce((a, b) => a + b, 0);
  const wa = spec.channels.includes("whatsapp");
  campaigns.push({
    id: cid, name: spec.name, description: spec.description, goal: spec.goal, context: spec.context, channels: spec.channels,
    qualify_score: spec.qualify, status: spec.pausedDaysAgo ? "paused" : "running",
    paused_at: spec.pausedDaysAgo ? iso(end) : null, created_by_name: SEED_ADMIN_NAME, is_sample: true, created_at: iso(start),
  });
  const add = (lead: string | null, kind: string, detail: string, at: number) =>
    at <= NOW && events.push({ campaign_id: cid, lead_id: lead, kind, detail, created_at: iso(at) });
  add(null, "team", `Campaign launched with ${total} prospects`, start);
  if (spec.pausedDaysAgo) add(null, "team", "Campaign paused", end);

  // The strongest hiring signals become the qualified leads, so score and stage agree.
  const strength = (p: Person) =>
    scoreLead({
      channels: spec.channels, jobTitle: p.title, sentiment: null, hiringPosts: p.hiringPosts,
      linkedinActive: p.active, relevantJobs: p.relevantJobs, opens: 0,
    }).score;
  const pool = shuffle(people).slice(0, total).sort((a, b) => strength(b) - strength(a));
  const rest = shuffle(pool.slice(spec.stages.qualified));
  const staged: [Person, Stage][] = pool.slice(0, spec.stages.qualified).map((p) => [p, "qualified"]);
  for (const s of ["disqualified", "nurturing", "engaged", "contacting", "queued"] as const) {
    for (let n = 0; n < spec.stages[s]; n++) staged.push([rest.pop()!, s]);
  }

  staged.forEach(([p, stage], idx) => {
    const lid = uuid(`lead:${spec.name}:${p.id}`);
    const first = p.name.split(" ")[0];
    const fill = (s: string) =>
      s.replaceAll("{first}", first).replaceAll("{company}", p.company.name).replaceAll("{industry}", p.company.industry);
    leads.push({ id: lid, campaign_id: cid, prospect_id: p.id, stage, created_at: iso(start) });

    const replied = stage in REPLIES;
    const firstDay = today - (spec.created - 7) * DAY;
    const span = Math.max(1, Math.floor((end - firstDay) / DAY));
    const day0 = stage === "queued" ? Math.max(today, end) + DAY : firstDay + int(0, span - 1) * DAY;
    const base = Math.floor((day0 + IST) / DAY) * DAY - IST;

    const seq: (Msg & { at: number })[] = [];
    const queue = (channel: "whatsapp" | "email", gap: number) =>
      templates[channel].forEach((t, i) => {
        const at = base + i * gap * DAY + int(9 * 60, 17 * 60 + 50) * MIN;
        seq.push({
          id: uuid(`msg:${lid}:${channel}:${i}`), lead_id: lid, channel, direction: "outbound", kind: "sequence", step: i + 1,
          subject: "subject" in t ? fill(t.subject as string) : null, body: fill(t.body), sentiment: null,
          status: at <= end ? "sent" : "scheduled", occurs_at: iso(at), opened_at: null, at,
        });
      });
    if (wa) queue("whatsapp", 2);
    queue("email", 3);
    seq.sort((a, b) => a.at - b.at);

    let kept = seq;
    let replyAt = 0;
    if (replied) {
      const options = seq.filter((m) => m.at + 6 * MIN < end);
      // The first few reply to their latest message, so there is always news from today.
      const target = idx % 4 === 0 ? options.at(-1)! : options[int(Math.floor(options.length / 3), options.length - 1)];
      replyAt = Math.min(target.at + int(5, 240) * MIN, end - int(1, 5) * MIN);
      kept = seq.filter((m) => m.at < replyAt);
      const r = REPLIES[stage];
      const reply = {
        ...target, id: uuid(`reply:${lid}`), direction: "inbound", kind: "reply", step: null, body: pick(r.body),
        subject: target.subject && `Re: ${target.subject.replace(/^Re: /, "")}`, sentiment: r.sentiment, status: "received",
        occurs_at: iso(replyAt), at: replyAt,
      };
      kept.push(reply);
      add(lid, "reply", `Replied on ${target.channel === "whatsapp" ? "WhatsApp" : "email"}, ${r.sentiment}`, replyAt);
      const autoAt = replyAt + 1 * MIN;
      if (AUTO[stage] && autoAt < end) {
        kept.push({ ...reply, id: uuid(`auto:${lid}`), direction: "outbound", kind: "auto_reply", sentiment: null,
          body: fill(AUTO[stage]), status: "delivered", occurs_at: iso(autoAt), at: autoAt });
        add(lid, target.channel, "Answered the reply automatically", autoAt);
      }
    }

    let opens = 0;
    for (const m of kept) {
      if (m.kind === "sequence" && m.status === "sent") {
        const seen = rnd() < (replied ? 0.85 : 0.42) && m.at + 90 * MIN < NOW;
        m.status = seen ? "read" : rnd() < 0.92 ? "delivered" : "sent";
        const label = m.step === 1 ? "intro" : `follow-up ${m.step! - 1}`;
        add(lid, m.channel, m.channel === "whatsapp" ? `Sent WhatsApp ${label}` : `Sent email "${m.subject}"`, m.at);
        if (seen) {
          opens++;
          const openedAt = m.at + int(4, 90) * MIN;
          m.opened_at = iso(openedAt);
          if (m.channel === "email") add(lid, "email", `Opened email "${m.subject}"`, openedAt);
        }
      }
      const row: Partial<typeof m> = { ...m };
      delete row.at;
      messages.push(row as Msg);
    }

    const scan = (spec.pausedDaysAgo ? end : NOW) - int(1, 22 * 60) * MIN;
    if (spec.channels.includes("linkedin")) {
      add(lid, "linkedin", p.hiringPosts ? `Hiring detected on LinkedIn: ${p.hiringPosts} of 5 recent posts`
        : `Analyzed last 5 LinkedIn posts: ${p.active ? "active" : "inactive"}, no hiring signal`, scan);
    }
    if (spec.channels.includes("indeed")) {
      add(lid, "indeed", p.relevantJobs ? `Found ${p.relevantJobs} relevant roles on Indeed`
        : "Checked Indeed: no relevant roles", scan + 20_000);
    }
    const { score } = scoreLead({
      channels: spec.channels, jobTitle: p.title, sentiment: replied ? (REPLIES[stage].sentiment as "positive") : null,
      hiringPosts: p.hiringPosts, linkedinActive: p.active, relevantJobs: p.relevantJobs, opens,
    });
    add(lid, "score", `Lead score recalculated: ${score}/100`, scan + 40_000);
    if (stage === "qualified" && score < spec.qualify) console.warn(`${p.name}: qualified with only ${score}`);
  });
}

// ------------------------------------------------------------------- write

console.log(`Writing to ${url}`);
let adminId: string;
{
  const { data, error } = await db.auth.admin.createUser({
    email: SEED_ADMIN_EMAIL, password: SEED_ADMIN_PASSWORD, email_confirm: true,
  });
  if (data.user) {
    adminId = data.user.id;
    console.log(`Created login ${SEED_ADMIN_EMAIL}`);
  } else if (error?.code === "email_exists") {
    const { data: list, error: e } = await db.auth.admin.listUsers({ perPage: 1000 });
    const user = list?.users.find((u) => u.email === SEED_ADMIN_EMAIL.toLowerCase());
    if (e || !user) throw e ?? new Error("Could not find the admin user");
    adminId = user.id;
    console.log(`Login ${SEED_ADMIN_EMAIL} already exists, password unchanged`);
  } else throw error;
}
await insert("team_members", [{ user_id: adminId, full_name: SEED_ADMIN_NAME, role: "admin" }], true);

await insert("companies", COMPANIES.map(({ id, name, industry, employees }) => ({ id, name, industry, employees, is_sample: true })), true);
await insert("prospects", prospects, true);
for (const [table, column, ids] of [
  ["job_listings", "company_id", COMPANIES.map((c) => c.id)],
  ["linkedin_posts", "prospect_id", people.map((p) => p.id)],
] as const) {
  const { error } = await db.from(table).delete().in(column, ids);
  if (error) throw error;
}
{
  const { error } = await db.from("campaigns").delete().eq("is_sample", true);
  if (error) throw error;
}
await insert("job_listings", jobs);
await insert("linkedin_posts", posts);
await insert("campaigns", campaigns);
await insert("campaign_leads", leads);
await insert("messages", messages);
await insert("agent_events", events);
{
  const { error } = await db.from("leads").delete().eq("is_sample", true);
  if (error) throw error;
}
const STATUSES = ["new", "contacted", "qualified", "new", "won", "contacted", "lost"];
await insert("leads", people.slice(0, 14).map((p, i) => {
  const { city, country, phone, email } = prospects[i] as Record<string, string>;
  return {
    id: uuid(`crm:${p.id}`), full_name: p.name, job_title: p.title, company: p.company.name, industry: p.company.industry,
    email, phone, website: `${email.split("@")[1]}`, city, country, status: STATUSES[i % STATUSES.length],
    created_by: adminId, created_at: iso(NOW - (i * 31 + 3) * HOUR), is_sample: true,
  };
}));
console.log(`Done: ${campaigns.length} campaigns, ${leads.length} leads, ${messages.length} messages, ${events.length} events`);
