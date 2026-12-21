"use client";

import { ArrowRight, BadgeCheck, BriefcaseBusiness, Mail, MessageCircle, Pause, Plus, Reply, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ago, plural } from "@/lib/format";
import type { Campaign } from "@/lib/leads";
import { AgentBanner, type NamedEvent } from "./agent-banner";
import { LiveRefresh } from "./live-refresh";
import { SearchInput } from "./search-input";
import { buttonClass, ChannelPill, cx, Empty, Pill, Tile } from "./ui";

export type CampaignCard = {
  campaign: Campaign; prospects: number; contacted: number; replied: number; qualified: number; hiring: number;
  progress: number; emailsToday: number; whatsappToday: number; repliesToday: number; spark: number[];
};
const BASE = "/campaigns/lead-qualification";

export function StatusPill({ status, prefix = "" }: { status: Campaign["status"]; prefix?: string }) {
  return status === "running" ? (
    <Pill className="border-whatsapp/30 bg-whatsapp/10 text-whatsapp"><span className="size-1.5 rounded-full bg-whatsapp" />{prefix ? `${prefix} running` : "Running"}</Pill>
  ) : (
    <Pill className="border-reply/30 bg-reply/10 text-reply"><Pause aria-hidden className="size-3" />{prefix ? `${prefix} paused` : "Paused"}</Pill>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 400, 44 - (v / max) * 40] as const);
  const line = pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const mid = (px + x) / 2;
    return `C${mid},${py} ${mid},${y} ${x},${y}`;
  }).join("");
  return (
    <svg viewBox="0 0 400 46" preserveAspectRatio="none" className="h-12 w-full" role="img" aria-label={`Messages sent per day, last 14 days: ${values.join(", ")}`}>
      <path d={`${line}L400,46L0,46Z`} fill="var(--color-brand)" opacity="0.12" />
      <path d={line} fill="none" stroke="var(--color-brand)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function CampaignList({ cards, recent, now }: { cards: CampaignCard[]; recent: NamedEvent[]; now: number }) {
  const [q, setQ] = useState("");
  const sum = (k: "prospects" | "qualified" | "hiring" | "emailsToday" | "whatsappToday" | "repliesToday") => cards.reduce((s, c) => s + c[k], 0);
  const running = cards.filter((c) => c.campaign.status === "running");
  const shown = cards.filter(({ campaign: c }) => `${c.name} ${c.description}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="space-y-5">
      <LiveRefresh />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Lead Qualification</h1>
          <p className="mt-0.5 text-[13px] text-dim">AI agent that connects, follows up and qualifies your prospects across WhatsApp, Email, LinkedIn and Indeed</p>
        </div>
        <Link href={`${BASE}/new`} className={buttonClass("primary")}><Plus aria-hidden className="size-4" />New Qualification Campaign</Link>
      </header>

      <AgentBanner online={running.length > 0} idleText="No campaign is running" recent={recent} now={now}>
        <div className="text-right text-[13px]">
          <p className="text-xs text-dim">Working on</p>
          <p className="mt-0.5 font-semibold">{plural(running.length, "running campaign")}, {plural(running.reduce((s, c) => s + c.prospects, 0), "prospect")}</p>
        </div>
      </AgentBanner>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="Prospects in agent" value={sum("prospects")} icon={<Users aria-hidden className="size-4" />} />
        <Tile label="Emails sent today" value={sum("emailsToday")} valueClass="text-email" icon={<Mail aria-hidden className="size-4 text-email" />} />
        <Tile label="WhatsApp sent today" value={sum("whatsappToday")} valueClass="text-whatsapp" icon={<MessageCircle aria-hidden className="size-4 text-whatsapp" />} />
        <Tile label="Replies today" value={sum("repliesToday")} valueClass="text-reply" icon={<Reply aria-hidden className="size-4 text-reply" />} />
        <Tile label="Qualified leads" value={sum("qualified")} valueClass="text-whatsapp" icon={<BadgeCheck aria-hidden className="size-4 text-whatsapp" />} />
        <Tile label="Hiring detected" value={sum("hiring")} valueClass="text-hiring" icon={<BriefcaseBusiness aria-hidden className="size-4 text-hiring" />} />
      </div>

      <div className="flex items-center gap-3">
        <SearchInput label="Search campaigns" value={q} onChange={setQ} className="w-full max-w-80" />
        <span className="whitespace-nowrap text-[13px] text-dim">{plural(shown.length, "campaign")}</span>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line">
          {cards.length ? <Empty title="No campaigns match your search">Try part of the campaign name or description.</Empty>
            : <Empty title="No campaigns yet">Create one to start qualifying your prospects.</Empty>}
        </div>
      ) : (
        <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((c) => (
            <li key={c.campaign.id} className="relative flex flex-col rounded-xl border border-line bg-panel p-4 transition-colors hover:border-brand/50">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-[15px] font-semibold">{c.campaign.name}</h2>
                <StatusPill status={c.campaign.status} />
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-dim">{c.campaign.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{c.campaign.channels.map((ch) => <ChannelPill key={ch} channel={ch} />)}</div>
              <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                {([["Prospects", c.prospects, ""], ["Contacted", c.contacted, ""], ["Replied", c.replied, "text-reply"], ["Qualified", c.qualified, "text-whatsapp"]] as const).map(([k, v, cls]) => (
                  <div key={k} className="flex flex-col-reverse rounded-lg bg-raised/50 py-2">
                    <dt className="text-[10px] uppercase tracking-wide text-dim">{k}</dt>
                    <dd className={cx("text-base font-bold tabular-nums", cls)}>{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mb-3 mt-auto pt-3"><Sparkline values={c.spark} /></div>
              <div className="flex justify-between text-xs text-dim"><span>Prospects with a result</span><span className="tabular-nums">{c.progress}%</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${c.progress}%` }} /></div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                <span className="text-dim">Created {ago(c.campaign.createdAt, now)} by {c.campaign.createdBy}</span>
                <Link href={`${BASE}/${c.campaign.id}`} className="flex items-center gap-1 font-medium text-brand after:absolute after:inset-0 after:rounded-xl">
                  Open dashboard<ArrowRight aria-hidden className="size-3" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
