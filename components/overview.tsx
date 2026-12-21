"use client";

import { BadgeCheck, Bot, BriefcaseBusiness, CalendarClock, Gauge, Mail, MessageCircle, Reply, Send, Users } from "lucide-react";
import type { ReactNode } from "react";
import { plural, shortDay, weekday } from "@/lib/format";
import { dailyActivity, share, STAGE_LABEL, STAGES, todayCount, type Campaign, type Lead } from "@/lib/leads";
import type { OpenLead, OpenList } from "./campaign-view";
import { EventFeed, type FeedItem } from "./event-feed";
import { OutreachChart } from "./outreach-chart";
import { Avatar, Empty, HeatPill, Panel, PanelHead, ScoreBar, Tile } from "./ui";

export function Overview({ campaign, leads, feed, now, openLead, openList, showLog }: {
  campaign: Campaign; leads: Lead[]; feed: FeedItem[]; now: number; openLead: OpenLead; openList: OpenList; showLog: () => void;
}) {
  const running = campaign.status === "running";
  const by = (f: (l: Lead) => boolean) => leads.filter(f);
  const contacted = by((l) => l.contacted);
  const replied = by((l) => l.replied);
  const qualified = by((l) => l.stage === "qualified");
  const hiring = by((l) => l.hiring);
  const queued = by((l) => l.stage === "queued").length;
  const avg = leads.length ? Math.round(leads.reduce((s, l) => s + l.score, 0) / leads.length) : 0;
  const signals = campaign.channels.filter((c) => c === "linkedin" || c === "indeed").map((c) => (c === "linkedin" ? "LinkedIn" : "Indeed"));

  const strip = (["email", "whatsapp"] as const).filter((ch) => campaign.channels.includes(ch)).flatMap((ch) => {
    const name = ch === "email" ? "Email" : "WhatsApp";
    return [
      { label: ch === "email" ? "Emails sent" : "WhatsApp sent", what: "sent" as const, icon: ch === "email" ? <Mail aria-hidden className="size-4 text-email" /> : <MessageCircle aria-hidden className="size-4 text-whatsapp" />, cls: ch === "email" ? "text-email" : "text-whatsapp" },
      { label: `${name} replies`, what: "replies" as const, icon: <Reply aria-hidden className="size-4 text-reply" />, cls: "text-reply" },
      { label: ch === "email" ? "Emails still due" : "WhatsApp still due", what: "due" as const, icon: <CalendarClock aria-hidden className="size-4 text-brand" />, cls: "text-brand" },
    ].map((x) => ({ ...x, ...todayCount(leads, now, ch, x.what, running) }));
  });

  const roles = new Map<string, Set<string>>();
  for (const l of leads) {
    const add = (r: string) => roles.set(r, (roles.get(r) ?? new Set()).add(l.company.id));
    if (campaign.channels.includes("linkedin")) l.linkedin.roles.forEach(add);
    if (campaign.channels.includes("indeed")) l.jobs.filter((j) => j.relevant).forEach((j) => add(j.title));
  }
  const topRoles = [...roles].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0])).slice(0, 7);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Prospects" value={leads.length} sub={`${queued} queued`} icon={<Users aria-hidden className="size-4" />} onClick={() => openList("All prospects", leads)} />
        <Tile label="Contacted" value={contacted.length} sub={`${share(contacted.length, leads.length)}% of list`} valueClass="text-email" icon={<Send aria-hidden className="size-4 text-email" />} onClick={() => openList("Contacted prospects", contacted)} />
        <Tile label="Replied" value={replied.length} sub={`${share(replied.length, contacted.length)}% response rate`} valueClass="text-reply" icon={<Reply aria-hidden className="size-4 text-reply" />} onClick={() => openList("Prospects who replied", replied)} />
        <Tile label="Qualified" value={qualified.length} sub="ready for sales" valueClass="text-whatsapp" icon={<BadgeCheck aria-hidden className="size-4 text-whatsapp" />} onClick={() => openList("Qualified prospects", qualified)} className="border-brand/40" />
        <Tile label="Hiring detected" value={hiring.length} sub={signals.join(" + ") || "No signal channels"} valueClass="text-hiring" icon={<BriefcaseBusiness aria-hidden className="size-4 text-hiring" />} onClick={() => openList("Prospects at hiring companies", hiring)} />
        <Tile label="Avg. lead score" value={avg} sub="out of 100" valueClass="text-indeed" icon={<Gauge aria-hidden className="size-4 text-indeed" />} />
      </div>

      <Panel className="p-3.5">
        <h2 className="label-caps flex items-center gap-2"><CalendarClock aria-hidden className="size-3.5 text-brand" />Today, {weekday(now)} {shortDay(now)}</h2>
        <div className="mt-3 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-flow-col xl:auto-cols-fr xl:grid-cols-none">
          {strip.map((s) => (
            <button key={s.label} type="button" onClick={() => openList(`${s.label} today`, s.leads)} className="flex items-center gap-3 rounded-lg border border-line bg-rail px-3 py-2 text-left transition-colors hover:border-brand/60">
              {s.icon}
              <span><span className={`block text-lg font-bold leading-6 tabular-nums ${s.cls}`}>{s.count}</span><span className="block text-xs text-dim">{s.label}</span></span>
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid gap-3.5 xl:grid-cols-[2fr_1fr]">
        <OutreachChart data={dailyActivity(leads, now)} />
        <Panel className="flex flex-col">
          <PanelHead icon={<Bot aria-hidden className="size-4 text-brand" />} title="Live agent activity"><button type="button" onClick={showLog} className="text-xs font-medium text-brand hover:underline">View all</button></PanelHead>
          <div className="max-h-[284px] overflow-y-auto"><EventFeed items={feed.slice(0, 20)} now={now} onOpen={openLead} /></div>
        </Panel>
      </div>

      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        <Panel>
          <PanelHead title="Pipeline by stage" />
          <ul className="p-2">
            {STAGES.map((s) => {
              const ls = by((l) => l.stage === s);
              return <BarRow key={s} label={STAGE_LABEL[s]} n={ls.length} max={leads.length} onClick={() => openList(`${STAGE_LABEL[s]} prospects`, ls)} />;
            })}
          </ul>
        </Panel>
        <Panel>
          <PanelHead title="Roles companies are hiring for" />
          {topRoles.length ? <ul className="p-2">{topRoles.map(([r, cos]) => (
            <BarRow key={r} label={r} n={cos.size} suffix={cos.size === 1 ? "company" : "companies"} max={topRoles[0][1].size} onClick={() => openList(`Hiring: ${r}`, by((l) => cos.has(l.company.id)))} />
          ))}</ul> : <Empty title="No open roles found">Roles appear here once LinkedIn or Indeed shows a hiring signal.</Empty>}
        </Panel>
        <Panel>
          <PanelHead title="Top leads"><span className="text-xs text-dim">{plural(qualified.length, "qualified lead")}</span></PanelHead>
          <ul className="p-2">
            {leads.filter((l) => l.stage !== "disqualified").slice(0, 5).map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => openLead(l)} className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-raised/60">
                  <Avatar name={l.name} size="sm" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{l.name}</span><span className="block truncate text-xs text-dim">{l.company.name}</span></span>
                  <HeatPill heat={l.heat} /><ScoreBar score={l.score} className="w-20" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

function BarRow({ label, n, max, suffix, onClick }: { label: ReactNode; n: number; max: number; suffix?: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} disabled={!n} className="grid w-full grid-cols-[9.5rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 text-left text-[13px] enabled:hover:bg-raised/60">
        <span className="truncate text-dim">{label}</span>
        <span className="h-2 rounded-full bg-line"><span className="block h-full rounded-full bg-brand" style={{ width: `${share(n, max)}%` }} /></span>
        <span className="text-right tabular-nums"><span className="font-semibold">{n}</span>{suffix && <span className="text-xs text-dim"> {suffix}</span>}</span>
      </button>
    </li>
  );
}
