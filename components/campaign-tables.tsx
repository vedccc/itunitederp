"use client";

import { ChevronLeft, ChevronRight, CornerDownLeft } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ago, dateTime, plural, until } from "@/lib/format";
import { nextLabel, STAGE_LABEL, STAGES, stepName, threadStatus, wasSent, type Campaign, type EventKind, type Lead, type Outreach, type Stage, type Thread } from "@/lib/leads";
import type { OpenLead, OpenList } from "./campaign-view";
import { EventFeed, type FeedItem } from "./event-feed";
import { SearchInput } from "./search-input";
import { Avatar, cx, Empty, HeatPill, HiringPill, Panel, Pill, ScoreBar, Segmented, StagePill, Steps } from "./ui";

const matches = (l: Lead, q: string) => `${l.name} ${l.company.name}`.toLowerCase().includes(q.trim().toLowerCase());

function Pager({ page, pages, total, size, onPage }: { page: number; pages: number; total: number; size: number; onPage: (n: number) => void }) {
  const near = Array.from({ length: pages }, (_, i) => i).filter((i) => i === 0 || i === pages - 1 || Math.abs(i - page) < 2);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-dim">
      <span>Showing <b className="text-ink">{page * size + 1}–{Math.min(total, (page + 1) * size)}</b> of <b className="text-ink">{total}</b></span>
      <nav aria-label="Pages" className="flex items-center gap-1">
        <button type="button" aria-label="Previous page" disabled={!page} onClick={() => onPage(page - 1)} className="grid size-7 place-items-center rounded-lg enabled:hover:bg-raised disabled:opacity-40"><ChevronLeft aria-hidden className="size-4" /></button>
        {near.map((i, n) => (
          <span key={i} className="flex items-center gap-1">
            {n > 0 && near[n - 1] !== i - 1 && <span aria-hidden>…</span>}
            <button type="button" aria-current={i === page ? "page" : undefined} onClick={() => onPage(i)} className={cx("grid size-7 place-items-center rounded-lg text-xs font-semibold", i === page ? "bg-brand text-on-brand" : "hover:bg-raised")}>{i + 1}</button>
          </span>
        ))}
        <button type="button" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} className="grid size-7 place-items-center rounded-lg enabled:hover:bg-raised disabled:opacity-40"><ChevronRight aria-hidden className="size-4" /></button>
      </nav>
    </div>
  );
}

export type Column<T> = { head: string; cell: (row: T) => ReactNode; className?: string };
/** A paged table. The first cell's button opens the row; clicking anywhere else on it does too. */
export function RowTable<T extends { id: string }>({ rows, columns, onOpen, empty, size = 10 }: { rows: T[]; columns: Column<T>[]; onOpen: (r: T) => void; empty: string; size?: number }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(page, pages - 1);
  if (!rows.length) return <Empty title={empty}>Change the filters or search for someone else.</Empty>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-[13px]">
          <thead><tr className="border-b border-line">{columns.map((c) => <th key={c.head} scope="col" className="label-caps whitespace-nowrap px-4 py-2 font-medium">{c.head}</th>)}</tr></thead>
          <tbody>
            {rows.slice(at * size, (at + 1) * size).map((r) => (
              <tr key={r.id} onClick={() => onOpen(r)} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised/40">
                {columns.map((c) => <td key={c.head} className={cx("px-4 py-2.5 align-middle", c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={at} pages={pages} total={rows.length} size={size} onPage={setPage} />
    </>
  );
}

const who: Column<Lead> = {
  head: "Prospect",
  cell: (l) => (
    <button type="button" className="flex items-center gap-2.5 rounded text-left">
      <Avatar name={l.name} />
      <span><span className="block font-semibold">{l.name}</span><span className="block text-xs text-dim">{l.title}, {l.company.name}</span></span>
    </button>
  ),
};
function ThreadCell({ thread, now }: { thread?: Thread; now: number }) {
  if (!thread) return <span className="text-dim">Not used</span>;
  return (
    <>
      <Steps thread={thread} />
      <span className={cx("mt-1 flex items-center gap-1 whitespace-nowrap text-[11px]", thread.repliedAt ? "text-whatsapp" : thread.opened ? "text-email" : "text-dim")}>
        {thread.repliedAt && <CornerDownLeft aria-hidden className="size-3" />}{threadStatus(thread, now)}
      </span>
    </>
  );
}
function NextCell({ lead, campaign, now }: { lead: Lead; campaign: Campaign; now: number }) {
  const label = nextLabel(lead, campaign);
  if (lead.next && !lead.handedOverAt) return <span className="whitespace-nowrap">{until(lead.next.at, now)}<span className="block text-[11px] text-dim">{lead.next.label}</span></span>;
  return <span className="text-dim">{label ?? "None"}</span>;
}

type Hiring = "all" | "yes" | "no";
type Sort = "score" | "recent" | "next";
export function ProspectsTable({ campaign, leads, now, openLead }: { campaign: Campaign; leads: Lead[]; now: number; openLead: OpenLead }) {
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<Stage | "all">("all");
  const [hiring, setHiring] = useState<Hiring>("all");
  const [sort, setSort] = useState<Sort>("score");
  const base = leads.filter((l) => matches(l, q) && (hiring === "all" || l.hiring === (hiring === "yes")));
  const rows = base.filter((l) => stage === "all" || l.stage === stage).sort((a, b) =>
    sort === "score" ? b.score - a.score
    : sort === "recent" ? (b.events[0]?.at ?? 0) - (a.events[0]?.at ?? 0)
    : (a.next?.at ?? Infinity) === (b.next?.at ?? Infinity) ? 0 : (a.next?.at ?? Infinity) - (b.next?.at ?? Infinity));
  const has = (c: Campaign["channels"][number]) => campaign.channels.includes(c);

  const columns: Column<Lead>[] = [
    who,
    { head: "Stage", cell: (l) => <span className="flex flex-col items-start gap-1"><StagePill stage={l.stage} /><HeatPill heat={l.heat} /></span> },
    { head: "Score", cell: (l) => <ScoreBar score={l.score} className="w-32" /> },
    ...(has("whatsapp") ? [{ head: "WhatsApp", cell: (l: Lead) => <ThreadCell thread={l.threads.whatsapp} now={now} /> }] : []),
    ...(has("email") ? [{ head: "Email", cell: (l: Lead) => <ThreadCell thread={l.threads.email} now={now} /> }] : []),
    ...(has("linkedin") ? [{ head: "LinkedIn", cell: (l: Lead) => <Activeness lead={l} /> }] : []),
    ...(has("indeed") ? [{ head: "Indeed", cell: (l: Lead) => l.indeed.relevant
      ? <span className="whitespace-nowrap text-hiring">{plural(l.indeed.open, "open role")}<span className="block text-[11px] text-dim">{l.indeed.relevant} relevant</span></span>
      : <span className="text-dim">Not hiring</span> }] : []),
    { head: "Next action", cell: (l) => <NextCell lead={l} campaign={campaign} now={now} /> },
  ];
  return (
    <Panel>
      <div className="space-y-3 border-b border-line p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput label="Search prospect or company" value={q} onChange={setQ} className="mr-auto w-full max-w-72" />
          <Segmented label="Hiring" value={hiring} onChange={setHiring} options={[{ value: "all", label: "All" }, { value: "yes", label: "Hiring" }, { value: "no", label: "Not hiring" }]} />
          <Segmented label="Sort by" value={sort} onChange={setSort} options={[{ value: "score", label: "Top score" }, { value: "recent", label: "Recent activity" }, { value: "next", label: "Next action" }]} />
        </div>
        <div role="group" aria-label="Stage" className="flex flex-wrap gap-1.5">
          {(["all", ...STAGES] as const).map((s) => (
            <button key={s} type="button" aria-pressed={stage === s} onClick={() => setStage(s)} className={cx("rounded-full border px-2.5 py-1 text-xs", stage === s ? "border-brand/60 bg-brand/15 text-brand" : "border-line text-dim hover:text-ink")}>
              {s === "all" ? "All stages" : STAGE_LABEL[s]} <span className="tabular-nums">{s === "all" ? base.length : base.filter((l) => l.stage === s).length}</span>
            </button>
          ))}
        </div>
      </div>
      <RowTable key={`${q}|${stage}|${hiring}|${sort}`} rows={rows} columns={columns} onOpen={(l) => openLead(l)} empty="No prospects match" />
    </Panel>
  );
}

function Activeness({ lead: { linkedin: li } }: { lead: Lead }) {
  return (
    <span className="whitespace-nowrap">
      <span className={cx("flex items-center gap-1.5", li.active ? "text-whatsapp" : "text-dim")}><span className={cx("size-1.5 rounded-full", li.active ? "bg-whatsapp" : "border border-dim")} />{li.active ? "Active" : "Inactive"}</span>
      <span className={cx("block text-[11px]", li.hiringPosts ? "text-hiring" : "text-dim")}>{li.hiringPosts ? `${li.hiringPosts} of 5 hiring posts` : "No hiring posts"}</span>
    </span>
  );
}

type Filter = "all" | "replied" | "waiting" | "none";
export function OutreachTable({ channel, campaign, leads, now, openLead }: { channel: Outreach; campaign: Campaign; leads: Lead[]; now: number; openLead: OpenLead }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const rows = leads.filter((l) => {
    const t = l.threads[channel]!;
    return matches(l, q) && (filter === "all" || (filter === "replied" ? t.repliedAt : filter === "none" ? !t.lastSentAt : t.lastSentAt && !t.repliedAt));
  }).sort((a, b) => (b.threads[channel]!.repliedAt ?? 0) - (a.threads[channel]!.repliedAt ?? 0) || (b.threads[channel]!.lastSentAt ?? 0) - (a.threads[channel]!.lastSentAt ?? 0));
  const last = (l: Lead) => l.messages.findLast((m) => m.channel === channel && (m.inbound || wasSent(m)));
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-3.5">
        <SearchInput label="Search prospect or company" value={q} onChange={setQ} className="mr-auto w-full max-w-72" />
        <Segmented label="Status" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "replied", label: "Replied" }, { value: "waiting", label: "Awaiting reply" }, { value: "none", label: "Not started" }]} />
      </div>
      <RowTable key={`${q}|${filter}`} rows={rows} onOpen={(l) => openLead(l, channel)} empty="No conversations match" columns={[
        who,
        { head: "Steps done", cell: (l) => <Steps thread={l.threads[channel]!} /> },
        { head: "Last message", className: "max-w-72", cell: (l) => { const m = last(l); return m ? <><span className="block truncate">{m.subject ?? m.body}</span><span className="text-[11px] text-dim">{m.inbound ? "From prospect" : stepName(m)}, {dateTime(m.at)}</span></> : <span className="text-dim">Nothing sent yet</span>; } },
        { head: "Reply", cell: (l) => <ReplyPill thread={l.threads[channel]!} now={now} /> },
        { head: "Next message", cell: (l) => { const t = l.threads[channel]!; return <span className={t.nextAt ? "" : "text-dim"}>{t.nextAt ? until(t.nextAt, now) : nextLabel(l, campaign) ?? (l.replied ? "Stopped (replied)" : "Sequence finished")}</span>; } },
      ]} />
    </Panel>
  );
}
export function ReplyPill({ thread: t, now }: { thread: Thread; now: number }) {
  if (!t.repliedAt) return <span className="text-dim">No reply</span>;
  const cls = t.sentiment === "positive" ? "border-whatsapp/30 bg-whatsapp/10 text-whatsapp" : t.sentiment === "negative" ? "border-bad/30 bg-bad/10 text-bad" : "border-reply/30 bg-reply/10 text-reply";
  return <span className="flex flex-col items-start gap-1"><Pill className={cls}>Replied{t.sentiment && `, ${t.sentiment}`}</Pill><span className="text-[11px] font-normal text-dim">{ago(t.repliedAt, now)}</span></span>;
}

export function LinkedInTable({ leads, now, openLead }: { leads: Lead[]; now: number; openLead: OpenLead }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "hiring" | "active" | "inactive">("all");
  const rows = leads.filter((l) => matches(l, q) && (filter === "all" || (filter === "hiring" ? l.linkedin.hiringPosts > 0 : l.linkedin.active === (filter === "active"))))
    .sort((a, b) => b.linkedin.hiringPosts - a.linkedin.hiringPosts || (b.linkedin.lastPostAt ?? 0) - (a.linkedin.lastPostAt ?? 0));
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-3.5">
        <SearchInput label="Search prospect or company" value={q} onChange={setQ} className="mr-auto w-full max-w-72" />
        <Segmented label="Show" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "hiring", label: "Hiring" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
      </div>
      <RowTable key={`${q}|${filter}`} rows={rows} onOpen={(l) => openLead(l, "linkedin")} empty="No profiles match" columns={[
        who,
        { head: "Activity", cell: (l) => <Activeness lead={l} /> },
        { head: "Last post", cell: (l) => (l.linkedin.lastPostAt ? ago(l.linkedin.lastPostAt, now) : "None") },
        { head: "Roles mentioned", cell: (l) => l.linkedin.roles.length ? <span className="flex flex-wrap gap-1">{l.linkedin.roles.map((r) => <HiringPill key={r}>{r}</HiringPill>)}</span> : <span className="text-dim">None</span> },
        { head: "Followers", cell: (l) => <span className="tabular-nums">{l.followers.toLocaleString("en-US")}</span> },
        { head: "Analyzed", cell: (l) => (l.linkedin.checkedAt ? ago(l.linkedin.checkedAt, now) : <span className="text-dim">Not yet</span>) },
      ]} />
    </Panel>
  );
}

export function IndeedTable({ leads, now, openList }: { leads: Lead[]; now: number; openList: OpenList }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "hiring" | "none">("all");
  // Job listings belong to the company, so prospects are grouped by employer here.
  const groups = new Map<string, Lead[]>();
  for (const l of leads) groups.set(l.company.id, [...(groups.get(l.company.id) ?? []), l]);
  const rows = [...groups.values()].map((ls) => ({ id: ls[0].company.id, company: ls[0].company, jobs: [...ls[0].jobs].sort((a, b) => Number(b.relevant) - Number(a.relevant)), relevant: ls[0].indeed.relevant, leads: ls, checkedAt: ls[0].indeed.checkedAt }))
    .filter((g) => `${g.company.name} ${g.jobs.map((j) => j.title).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()) && (filter === "all" || (g.relevant > 0) === (filter === "hiring")))
    .sort((a, b) => b.relevant - a.relevant || a.company.name.localeCompare(b.company.name));
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line p-3.5">
        <SearchInput label="Search company or role" value={q} onChange={setQ} className="mr-auto w-full max-w-72" />
        <Segmented label="Show" value={filter} onChange={setFilter} options={[{ value: "all", label: "All" }, { value: "hiring", label: "Relevant roles" }, { value: "none", label: "Not hiring" }]} />
      </div>
      <RowTable key={`${q}|${filter}`} rows={rows} onOpen={(g) => openList(`Prospects at ${g.company.name}`, g.leads)} empty="No companies match" columns={[
        { head: "Company", cell: (g) => <button type="button" className="flex items-center gap-2.5 rounded text-left"><Avatar name={g.company.name} /><span><span className="block font-semibold">{g.company.name}</span><span className="block text-xs text-dim">{g.company.industry}, {g.company.employees} employees</span></span></button> },
        { head: "Open roles", cell: (g) => g.jobs.length ? <span className={g.relevant ? "text-hiring" : "text-dim"}>{g.jobs.length} open, {g.relevant} relevant</span> : <span className="text-dim">No listings</span> },
        { head: "Listings", className: "max-w-md", cell: (g) => <span className="flex flex-wrap gap-1">{g.jobs.map((j) => j.relevant ? <HiringPill key={j.id}>{j.title}</HiringPill> : <Pill key={j.id} className="border-line text-dim">{j.title}</Pill>)}</span> },
        { head: "Prospects", cell: (g) => plural(g.leads.length, "prospect") },
        { head: "Checked", cell: (g) => (g.checkedAt ? ago(g.checkedAt, now) : <span className="text-dim">Not yet</span>) },
      ]} />
    </Panel>
  );
}

const KINDS: { value: EventKind | "all"; label: string }[] = [
  { value: "all", label: "All" }, { value: "whatsapp", label: "WhatsApp" }, { value: "email", label: "Email" }, { value: "reply", label: "Replies" },
  { value: "linkedin", label: "LinkedIn" }, { value: "indeed", label: "Indeed" }, { value: "score", label: "Scores" }, { value: "team", label: "Team" },
];
export function AgentLog({ feed, now, openLead }: { feed: FeedItem[]; now: number; openLead: OpenLead }) {
  const [kind, setKind] = useState<EventKind | "all">("all");
  const [limit, setLimit] = useState(50);
  const items = kind === "all" ? feed : feed.filter((e) => e.kind === kind);
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line p-3.5">
        <span className="text-[13px] text-dim">{plural(items.length, "event")}</span>
        <div className="max-w-full overflow-x-auto"><Segmented label="Event type" value={kind} onChange={(k) => { setKind(k); setLimit(50); }} options={KINDS} /></div>
      </div>
      {items.length ? <EventFeed items={items.slice(0, limit)} now={now} onOpen={openLead} /> : <Empty title="No events of this type yet" />}
      {items.length > limit && <button type="button" onClick={() => setLimit(limit + 50)} className="w-full border-t border-line py-3 text-[13px] font-medium text-brand hover:bg-raised/40">Show 50 more</button>}
    </Panel>
  );
}
