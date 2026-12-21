"use client";

import { Building2, Check, CheckCheck, Clock, Heart, MapPin, MessageSquareText, Pause, Play, Repeat2, Send, Sparkles, UserRoundCheck, Users } from "lucide-react";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { queueFollowUp, setHandedOver, setLeadPaused, type Result } from "@/lib/actions";
import { ago, dateTime, DAY, fullDate, plural, until } from "@/lib/format";
import { nextLabel, stepName, wasSent, type Campaign, type Channel, type Lead, type Message, type Outreach, type Post } from "@/lib/leads";
import { ReplyPill } from "./campaign-tables";
import { Drawer } from "./drawer";
import { EventFeed } from "./event-feed";
import { toast } from "./toast";
import { Avatar, Button, CHANNEL, cx, Empty, HeatPill, HiringPill, inputClass, Pill, ScoreRing, Segmented, StagePill, Steps, Tile } from "./ui";

export type LeadTab = "overview" | "timeline" | Channel;

export function LeadDrawer({ lead, campaign, now, initialTab, onClose }: { lead: Lead; campaign: Campaign; now: number; initialTab: LeadTab; onClose: () => void }) {
  const [tab, setTab] = useState<LeadTab>(initialTab);
  const [composing, setComposing] = useState(false);
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, done: string, after?: () => void) => start(async () => {
    const { error } = await action();
    toast(error ?? done, !!error);
    if (!error) after?.();
  });
  const outreach = campaign.channels.filter((c): c is Outreach => c === "whatsapp" || c === "email");
  const tabs: { id: LeadTab; label: string; icon?: ReactNode }[] = [
    { id: "overview", label: "Overview" }, { id: "timeline", label: "Timeline" },
    ...campaign.channels.map((c) => ({ id: c, label: CHANNEL[c].label, icon: CHANNEL[c].icon({ className: cx("size-3.5", CHANNEL[c].text) }) })),
  ];

  return (
    <Drawer label={lead.name} onClose={onClose} className="w-[660px]">
      <header className="flex items-start gap-4 px-4 pb-4 pr-12 pt-4">
        <Avatar name={lead.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5"><h2 className="mr-1 font-display text-base font-semibold">{lead.name}</h2><StagePill stage={lead.stage} /><HeatPill heat={lead.heat} />{lead.hiring && <HiringPill />}{lead.handedOverAt && <Pill className="border-line bg-raised text-ink">With sales</Pill>}</div>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dim">
            <li className="flex items-center gap-1"><Building2 aria-hidden className="size-3.5" />{lead.title}, {lead.company.name}</li>
            <li className="flex items-center gap-1"><MapPin aria-hidden className="size-3.5" />{lead.city}, {lead.country}</li>
            <li className="flex items-center gap-1"><Users aria-hidden className="size-3.5" />{lead.company.employees} employees, {lead.company.industry}</li>
          </ul>
        </div>
        <ScoreRing score={lead.score} />
      </header>

      <div role="tablist" aria-label="Lead details" className="flex shrink-0 overflow-x-auto border-y border-line px-3">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cx("-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] -outline-offset-2", tab === t.id ? "border-brand font-semibold" : "border-transparent text-dim hover:text-ink")}>{t.icon}{t.label}</button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4" role="tabpanel" aria-label={tabs.find((t) => t.id === tab)?.label}>
        {tab === "overview" && <LeadOverview lead={lead} campaign={campaign} now={now} />}
        {tab === "timeline" && <div className="rounded-xl border border-line bg-panel">{lead.events.length ? <EventFeed items={lead.events} now={now} /> : <Empty title="Nothing has happened yet">Messages, replies and signal checks will be listed here.</Empty>}</div>}
        {(tab === "whatsapp" || tab === "email") && <Conversation channel={tab} lead={lead} campaign={campaign} now={now} />}
        {tab === "linkedin" && <LinkedInPanel lead={lead} now={now} />}
        {tab === "indeed" && <IndeedPanel lead={lead} now={now} />}
      </div>

      {composing && <Composer lead={lead} channels={outreach} initial={tab === "email" || tab === "whatsapp" ? tab : outreach[0]} pending={pending} onCancel={() => setComposing(false)}
        onSend={(ch, subject, body) => run(() => queueFollowUp(lead.id, ch, subject, body), "Follow-up queued", () => { setComposing(false); setTab(ch); })} />}

      <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">
        <Button disabled={pending} onClick={() => run(() => setLeadPaused(lead.id, !lead.pausedAt), lead.pausedAt ? "Agent resumed for this lead" : "Agent paused for this lead")}>
          {lead.pausedAt ? <><Play aria-hidden className="size-3.5" />Resume agent for this lead</> : <><Pause aria-hidden className="size-3.5" />Pause agent for this lead</>}
        </Button>
        <Button disabled={pending} aria-expanded={composing} onClick={() => setComposing(!composing)}><Send aria-hidden className="size-3.5" />Send manual follow-up</Button>
        {lead.handedOverAt
          ? <Button disabled={pending} onClick={() => run(() => setHandedOver(lead.id, false), "Taken back from sales")}><UserRoundCheck aria-hidden className="size-3.5" />Take back from sales</Button>
          : <Button kind="primary" disabled={pending} onClick={() => run(() => setHandedOver(lead.id, true), "Handed over to sales")}><UserRoundCheck aria-hidden className="size-3.5" />Hand over to sales</Button>}
      </footer>
    </Drawer>
  );
}

function Composer({ lead, channels, initial, pending, onCancel, onSend }: {
  lead: Lead; channels: Outreach[]; initial: Outreach; pending: boolean; onCancel: () => void; onSend: (c: Outreach, subject: string, body: string) => void;
}) {
  const [channel, setChannel] = useState(initial);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    onSend(channel, String(f.get("subject") ?? ""), String(f.get("body")));
  };
  return (
    <form onSubmit={submit} className="space-y-2.5 border-t border-line bg-panel px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold">Follow up with {lead.name.split(" ")[0]}</h3>
        {channels.length > 1 && <Segmented label="Channel" value={channel} onChange={setChannel} options={channels.map((c) => ({ value: c, label: CHANNEL[c].label }))} />}
      </div>
      {channel === "email" && <input name="subject" aria-label="Subject" placeholder="Subject" required className={inputClass} />}
      <textarea name="body" aria-label="Message" placeholder={`Hi ${lead.name.split(" ")[0]}, …`} required autoFocus rows={3} className={inputClass} />
      <div className="flex justify-end gap-2"><Button kind="plain" onClick={onCancel}>Cancel</Button><Button type="submit" kind="primary" disabled={pending}>{pending ? "Queuing…" : "Queue follow-up"}</Button></div>
    </form>
  );
}

const Tiles = ({ children }: { children: ReactNode }) => <div className="mb-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">{children}</div>;
const Small = (p: { label: string; value: ReactNode; sub?: ReactNode; valueClass?: string; className?: string }) => <Tile {...p} valueClass={cx("!text-sm !leading-5", p.valueClass)} className={cx("!p-2.5", p.className)} />;

function LeadOverview({ lead, campaign, now }: { lead: Lead; campaign: Campaign; now: number }) {
  return (
    <div className="space-y-3.5">
      <section className="agent-tint rounded-xl border p-3.5">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Sparkles aria-hidden className="size-3.5 text-brand" />Summary</h3>
        <p className="mt-1.5 text-[13px] leading-5">{lead.summary}</p>
      </section>
      <section className="rounded-xl border border-line bg-panel p-3.5">
        <h3 className="flex justify-between text-[13px] font-semibold">Why this score<span className="font-normal text-dim">Qualifies at {campaign.qualifyScore}</span></h3>
        <ul className="mt-3 space-y-3">
          {lead.parts.map((p) => (
            <li key={p.label}>
              <div className="flex justify-between gap-3 text-[13px]"><span>{p.label} <span className="text-xs text-dim">{p.reason}</span></span><span className="shrink-0 tabular-nums"><b>{p.points}</b><span className="text-dim"> / {p.max}</span></span></div>
              <div className="mt-1 h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${(p.points / p.max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      </section>
      <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-line bg-panel p-3.5 text-[13px] sm:grid-cols-2">
        {([
          ["Phone", lead.phone ?? "Not known"], ["Email", lead.email ?? "Not known"],
          ["Next action", lead.next && !lead.handedOverAt ? `${lead.next.label}, ${until(lead.next.at, now)}` : nextLabel(lead, campaign) ?? "None"],
          ["Last reply", lead.repliedAt ? `${ago(lead.repliedAt, now)}, ${lead.sentiment ?? "unclassified"}` : "No reply yet"],
        ] as const).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-dim">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>)}
      </dl>
    </div>
  );
}

function Receipt({ m }: { m: Message }) {
  if (m.status === "scheduled") return <><Clock aria-hidden className="size-3" /><span className="sr-only">Queued</span></>;
  if (m.status === "read") return <><CheckCheck aria-hidden className="size-3.5 text-email" /><span className="sr-only">Read</span></>;
  if (m.status === "delivered") return <><CheckCheck aria-hidden className="size-3.5" /><span className="sr-only">Delivered</span></>;
  return <><Check aria-hidden className="size-3.5" /><span className="sr-only">Sent</span></>;
}
function Conversation({ channel, lead, campaign, now }: { channel: Outreach; lead: Lead; campaign: Campaign; now: number }) {
  const t = lead.threads[channel]!;
  const all = lead.messages.filter((m) => m.channel === channel);
  const shown = all.filter((m) => m.inbound || wasSent(m) || (m.kind === "manual" && m.status === "scheduled"));
  const upcoming = all.filter((m) => m.kind === "sequence" && m.status === "scheduled");
  const wa = channel === "whatsapp";
  return (
    <>
      <Tiles>
        <Small label="Steps done" value={<Steps thread={t} />} />
        <Small label="Last sent" value={t.lastSentAt ? ago(t.lastSentAt, now) : "Not started"} sub={t.lastSentAt && dateTime(t.lastSentAt)} />
        <Small label="Next message" value={t.nextAt ? until(t.nextAt, now) : lead.replied ? "Stopped (replied)" : nextLabel(lead, campaign) ?? "Finished"} sub={t.nextAt && dateTime(t.nextAt)} />
        <Small label="Prospect reply" value={<ReplyPill thread={t} now={now} />} />
      </Tiles>
      <section className="overflow-hidden rounded-xl border border-line">
        <div className={cx("flex items-center gap-2 border-b border-line px-3.5 py-2.5", wa ? "bg-whatsapp/8" : "bg-email/8")}>
          <Avatar name={lead.name} size="sm" /><span className="text-[13px] font-semibold">{lead.name}</span><span className="truncate text-xs text-dim">{wa ? lead.phone : lead.email}</span>
        </div>
        <ol className={cx("space-y-2.5 p-3.5", wa && "chat-dots")}>
          {shown.map((m) => (
            <li key={m.id} className={cx("rounded-xl border px-3 py-2", wa && "w-fit max-w-[80%]", m.inbound ? "border-line bg-raised" : cx(wa ? "border-whatsapp/25 bg-bubble-whatsapp" : "border-email/25 bg-bubble-email", wa && "ml-auto"), m.status === "scheduled" && "border-dashed")}>
              <p className={cx("text-[11px] font-medium", m.inbound ? "text-dim" : wa ? "text-whatsapp" : "text-email")}>{m.inbound ? lead.name : stepName(m)}{m.status === "scheduled" && ", queued"}</p>
              {m.subject && <p className="mt-0.5 text-[13px] font-semibold">{m.subject}</p>}
              <p className="mt-0.5 whitespace-pre-line break-words text-[13px] leading-5">{m.body}</p>
              <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-dim">{!wa && m.openedAt && `Opened ${dateTime(m.openedAt)}, sent `}{dateTime(m.at)}{!m.inbound && <Receipt m={m} />}</p>
            </li>
          ))}
          {!shown.length && <li><Empty title="No messages yet">{upcoming.length ? `The intro is scheduled for ${dateTime(upcoming[0].at)}.` : "Nothing is scheduled on this channel."}</Empty></li>}
        </ol>
      </section>
      {upcoming.length > 0 && (
        <details className="mt-3 rounded-xl border border-line bg-panel px-3.5 py-2.5 text-[13px]">
          <summary className="font-medium">{plural(upcoming.length, "scheduled message")}</summary>
          <ol className="mt-2 space-y-3 pb-1">{upcoming.map((m) => <li key={m.id}><p className="text-xs text-dim">{stepName(m)}, {dateTime(m.at)}</p>{m.subject && <p className="mt-0.5 font-semibold">{m.subject}</p>}<p className="mt-0.5 whitespace-pre-line leading-5">{m.body}</p></li>)}</ol>
        </details>
      )}
    </>
  );
}

const Mark = ({ children }: { children: ReactNode }) => <mark className="rounded bg-hiring/25 px-0.5 text-hiring">{children}</mark>;
function Highlighted({ post }: { post: Post }) {
  if (!post.hiring) return post.body;
  const terms = [...post.roles.map((r) => r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length), "#NowHiring", "\\bhiring\\b", "\\bjoin\\b", "\\bopen role\\b"];
  // Splitting on a capture group puts every match at an odd index.
  return post.body.split(new RegExp(`(${terms.join("|")})`, "gi")).map((s, i) => (i % 2 ? <Mark key={i}>{s}</Mark> : s));
}
function LinkedInPanel({ lead, now }: { lead: Lead; now: number }) {
  const li = lead.linkedin;
  const nextScan = li.checkedAt && li.checkedAt + DAY;
  return (
    <>
      <Tiles>
        <Small label="Activity" value={li.active ? "Active" : "Inactive"} valueClass={li.active ? "text-whatsapp" : "text-dim"} sub={li.lastPostAt ? `Last post ${ago(li.lastPostAt, now)}` : "No posts found"} />
        <Small label="Hiring posts" value={`${li.hiringPosts} / ${lead.posts.length}`} valueClass={li.hiringPosts ? "text-hiring" : ""} sub={`in last ${lead.posts.length} posts`} className={li.hiringPosts ? "border-hiring/50" : ""} />
        <Small label="Followers" value={lead.followers.toLocaleString("en-US")} />
        <Small label="Analyzed" value={li.checkedAt ? ago(li.checkedAt, now) : "Not yet"} sub={nextScan && nextScan > now ? `Next scan ${until(nextScan, now)}` : undefined} />
      </Tiles>
      <section className={cx("rounded-xl border p-3.5", li.hiringPosts ? "hiring-tint" : "border-line bg-panel")}>
        <h3 className="flex items-center gap-2 text-[13px] font-semibold"><Sparkles aria-hidden className="size-3.5 text-hiring" />Hiring verdict: <span className={li.hiringPosts ? "text-hiring" : "text-dim"}>{li.hiringPosts > 1 ? "Actively hiring" : li.hiringPosts ? "Possibly hiring" : "No hiring signal"}</span></h3>
        {li.roles.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-dim">Roles mentioned: {li.roles.map((r) => <HiringPill key={r}>{r}</HiringPill>)}</p>}
      </section>
      <h3 className="label-caps mb-2 mt-4">Last {lead.posts.length} posts</h3>
      <ol className="space-y-2.5">
        {lead.posts.map((p) => (
          <li key={p.id} className={cx("rounded-xl border p-3.5", p.hiring ? "border-hiring/40 bg-hiring/5" : "border-line bg-panel")}>
            <div className="flex items-center gap-2"><Avatar name={lead.name} size="sm" /><div><p className="text-[13px] font-semibold leading-4">{lead.name}</p><p className="text-xs text-dim">{fullDate(p.at)}, {ago(p.at, now)}</p></div>{p.hiring && <span className="ml-auto"><HiringPill>Hiring related</HiringPill></span>}</div>
            <p className="mt-2.5 text-[13px] leading-5"><Highlighted post={p} /></p>
            <ul className="mt-2.5 flex gap-4 text-xs text-dim">
              {([[Heart, p.likes, "likes"], [MessageSquareText, p.comments, "comments"], [Repeat2, p.reposts, "reposts"]] as const).map(([Icon, n, label]) => <li key={label} className="flex items-center gap-1"><Icon aria-hidden className="size-3.5" />{n}<span className="sr-only"> {label}</span></li>)}
            </ul>
          </li>
        ))}
      </ol>
      {!lead.posts.length && <Empty title="No posts found" />}
    </>
  );
}

function IndeedPanel({ lead, now }: { lead: Lead; now: number }) {
  const jobs = [...lead.jobs].sort((a, b) => Number(b.relevant) - Number(a.relevant) || b.at - a.at);
  return (
    <>
      <Tiles>
        <Small label="Open roles" value={lead.indeed.open} /><Small label="Relevant" value={lead.indeed.relevant} valueClass={lead.indeed.relevant ? "text-hiring" : ""} className={lead.indeed.relevant ? "border-hiring/50" : ""} />
        <Small label="Company size" value={lead.company.employees} /><Small label="Checked" value={lead.indeed.checkedAt ? ago(lead.indeed.checkedAt, now) : "Not yet"} />
      </Tiles>
      <h3 className="label-caps mb-2">Listings at {lead.company.name}</h3>
      {jobs.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">
          {jobs.map((j) => <li key={j.id} className="flex items-center gap-3 px-3.5 py-3"><div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{j.title}</p><p className="text-xs text-dim">{j.location}, posted {ago(j.at, now)}</p></div>{j.relevant ? <HiringPill>Relevant</HiringPill> : <span className="text-xs text-dim">Not a tech role</span>}</li>)}
        </ul>
      ) : <div className="rounded-xl border border-line bg-panel"><Empty title="No open listings">{lead.company.name} has no jobs on Indeed right now.</Empty></div>}
    </>
  );
}
