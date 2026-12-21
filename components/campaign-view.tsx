"use client";

import { Activity, ArrowLeft, Gauge, Pause, Play, RefreshCw, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { setCampaignPaused } from "@/lib/actions";
import { ago, dateTime, fullDate, plural, until } from "@/lib/format";
import { share, todayCount, type AgentEvent, type Campaign, type Channel, type Lead } from "@/lib/leads";
import { AgentBanner } from "./agent-banner";
import { AgentLog, IndeedTable, LinkedInTable, OutreachTable, ProspectsTable } from "./campaign-tables";
import { StatusPill } from "./campaign-list";
import { LeadDrawer, type LeadTab } from "./lead-drawer";
import { LeadListDrawer } from "./lead-list-drawer";
import { LiveRefresh } from "./live-refresh";
import { Overview } from "./overview";
import { toast } from "./toast";
import { Button, CHANNEL, ChannelPill, cx } from "./ui";
import type { FeedItem } from "./event-feed";

type Tab = "overview" | "prospects" | Channel | "log";
export type OpenLead = (l: Lead, tab?: LeadTab) => void;
export type OpenList = (title: string, leads: Lead[]) => void;

export function CampaignView({ campaign, leads, events, now }: { campaign: Campaign; leads: Lead[]; events: AgentEvent[]; now: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<Tab>("overview");
  const [list, setList] = useState<{ title: string; ids: string[] } | null>(null);
  const [open, setOpen] = useState<{ id: string; tab: LeadTab } | null>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const running = campaign.status === "running";
  const openLead: OpenLead = (l, t = "overview") => setOpen({ id: l.id, tab: t });
  const openList: OpenList = (title, ls) => setList({ title, ids: ls.map((l) => l.id) });
  // Drawers hold ids, so they show fresh data after a save or a live update.
  const current = open && leads.find((l) => l.id === open.id);

  const feed: FeedItem[] = [...events, ...leads.flatMap((lead) => lead.events.map((e) => ({ ...e, lead })))].sort((a, b) => b.at - a.at);
  const today = (ch: "whatsapp" | "email", what: "sent" | "replies" | "due") => todayCount(leads, now, ch, what, running).count;
  const upcoming = leads.filter((l) => l.next).sort((a, b) => a.next!.at - b.next!.at)[0];
  const replied = leads.filter((l) => l.replied).length;
  const contacted = leads.filter((l) => l.contacted).length;

  const TABS: { id: Tab; label: string; icon: ReactNode; count?: number; hint?: string }[] = [
    { id: "overview", label: "Overview", icon: <Gauge aria-hidden className="size-3.5" /> },
    { id: "prospects", label: "Prospects", icon: <Users aria-hidden className="size-3.5" />, count: leads.length },
    ...campaign.channels.map((ch) => ({
      id: ch, label: CHANNEL[ch].label, icon: CHANNEL[ch].icon({ className: cx("size-3.5", CHANNEL[ch].text) }),
      count: ch === "linkedin" ? leads.filter((l) => l.linkedin.hiringPosts).length
        : ch === "indeed" ? leads.filter((l) => l.indeed.relevant).length : leads.filter((l) => l.threads[ch]?.repliedAt).length,
      hint: ch === "linkedin" ? "with hiring posts" : ch === "indeed" ? "with relevant roles" : "replied",
    })),
    { id: "log", label: "Agent log", icon: <Activity aria-hidden className="size-3.5" /> },
  ];
  const onTabKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length;
    setTab(TABS[i].id);
    tabs.current?.querySelectorAll<HTMLElement>('[role="tab"]')[i]?.focus();
  };

  const togglePause = () => start(async () => {
    const { error } = await setCampaignPaused(campaign.id, running);
    toast(error ?? (running ? "Agent paused. Nothing will be sent until you resume it." : "Agent resumed. The schedule moved forward by the length of the pause."), !!error);
  });

  return (
    <div className="space-y-4">
      <title>{campaign.name}</title>
      <LiveRefresh campaignId={campaign.id} />
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 gap-3">
          <Link href="/campaigns/lead-qualification" aria-label="All campaigns" className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg hover:bg-raised"><ArrowLeft aria-hidden className="size-4" /></Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5"><h1 className="font-display text-xl font-bold">{campaign.name}</h1><StatusPill status={campaign.status} prefix="Agent" /></div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {campaign.channels.map((ch) => <ChannelPill key={ch} channel={ch} />)}
              <span className="ml-1 text-xs text-dim">Created {fullDate(campaign.createdAt)} by {campaign.createdBy}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button disabled={pending} onClick={() => start(() => router.refresh())}><RefreshCw aria-hidden className={cx("size-3.5", pending && "animate-spin")} />Sync</Button>
          <Button disabled={pending} onClick={togglePause}>{running ? <><Pause aria-hidden className="size-3.5" />Pause agent</> : <><Play aria-hidden className="size-3.5" />Resume agent</>}</Button>
        </div>
      </header>

      <AgentBanner online={running} now={now} recent={feed.filter((e) => e.lead).slice(0, 6).map((e) => ({ ...e, who: e.lead!.name }))}
        idleText={running ? "Waiting for the first scheduled message" : `Paused ${campaign.pausedAt ? ago(campaign.pausedAt, now) : ""}. Nothing is being sent.`}>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {[
            { k: "Next action", v: upcoming?.next ? until(upcoming.next.at, now) : running ? "None" : "Paused", s: upcoming?.next ? `${upcoming.next.label} to ${upcoming.name.split(" ")[0]}` : "Nothing scheduled" },
            ...(["email", "whatsapp"] as const).filter((ch) => campaign.channels.includes(ch)).map((ch) => ({ k: `${ch === "email" ? "Emails" : "WhatsApp"} today`, v: today(ch, "sent"), s: `${today(ch, "due")} more due` })),
            { k: "Replies today", v: today("email", "replies") + today("whatsapp", "replies"), s: `${share(replied, contacted)}% overall response` },
          ].map(({ k, v, s }) => (
            <div key={k}><dt className="label-caps !text-[10px]">{k}</dt><dd className="mt-0.5 text-base font-bold leading-5">{v}<span className="block text-[11px] font-normal text-dim">{s}</span></dd></div>
          ))}
        </dl>
      </AgentBanner>

      <div className="overflow-x-auto">
        <div ref={tabs} role="tablist" aria-label="Campaign sections" onKeyDown={onTabKey} className="inline-flex rounded-xl border border-line bg-panel p-1">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="campaign-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}
              title={t.hint && `${plural(t.count ?? 0, "prospect")} ${t.hint}`}
              className={cx("flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] -outline-offset-2", tab === t.id ? "bg-bg font-semibold text-ink" : "text-dim hover:text-ink")}>
              {t.icon}{t.label}{t.count !== undefined && <span className="rounded-full bg-raised px-1.5 text-[11px] font-normal tabular-nums text-dim">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      <div role="tabpanel" id="campaign-panel" aria-labelledby={`tab-${tab}`}>
        {tab === "overview" && <Overview campaign={campaign} leads={leads} feed={feed} now={now} openLead={openLead} openList={openList} showLog={() => setTab("log")} />}
        {tab === "prospects" && <ProspectsTable campaign={campaign} leads={leads} now={now} openLead={openLead} />}
        {(tab === "whatsapp" || tab === "email") && <OutreachTable key={tab} channel={tab} campaign={campaign} leads={leads} now={now} openLead={openLead} />}
        {tab === "linkedin" && <LinkedInTable leads={leads} now={now} openLead={openLead} />}
        {tab === "indeed" && <IndeedTable leads={leads} now={now} openList={openList} />}
        {tab === "log" && <AgentLog feed={feed} now={now} openLead={openLead} />}
      </div>
      <p className="text-right text-xs text-faint">Updated {dateTime(now)}</p>

      {list && <LeadListDrawer title={list.title} leads={leads.filter((l) => list.ids.includes(l.id))} onClose={() => setList(null)} openLead={openLead} />}
      {current && <LeadDrawer key={current.id} lead={current} campaign={campaign} now={now} initialTab={open.tab} onClose={() => setOpen(null)} />}
    </div>
  );
}
