import { Bot, Gauge, Reply, UserRoundCheck } from "lucide-react";
import type { ReactNode } from "react";
import { ago, dateTime } from "@/lib/format";
import type { AgentEvent, EventKind, Lead } from "@/lib/leads";
import { CHANNEL, cx } from "./ui";

export type FeedItem = AgentEvent & { lead?: Lead };

const ICON: Record<EventKind, { icon: ReactNode; cls: string }> = {
  whatsapp: { icon: CHANNEL.whatsapp.icon({ className: "size-3.5" }), cls: CHANNEL.whatsapp.pill },
  email: { icon: CHANNEL.email.icon({ className: "size-3.5" }), cls: CHANNEL.email.pill },
  linkedin: { icon: CHANNEL.linkedin.icon({ className: "size-3.5" }), cls: CHANNEL.linkedin.pill },
  indeed: { icon: CHANNEL.indeed.icon({ className: "size-3.5" }), cls: CHANNEL.indeed.pill },
  reply: { icon: <Reply aria-hidden className="size-3.5" />, cls: "border-reply/30 bg-reply/10 text-reply" },
  score: { icon: <Gauge aria-hidden className="size-3.5" />, cls: "border-brand/30 bg-brand/10 text-brand" },
  team: { icon: <UserRoundCheck aria-hidden className="size-3.5" />, cls: "border-line bg-raised text-ink" },
};

export function EventFeed({ items, now, onOpen }: { items: FeedItem[]; now: number; onOpen?: (l: Lead) => void }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((e) => {
        const { icon, cls } = ICON[e.kind];
        const body = (
          <>
            <span className={cx("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border", cls)}>{icon ?? <Bot className="size-3.5" />}</span>
            <span className="min-w-0 flex-1">
              {onOpen && <span className="block truncate text-[13px] font-semibold">{e.lead ? <>{e.lead.name} <span className="font-normal text-dim">{e.lead.company.name}</span></> : "Whole campaign"}</span>}
              <span className="block text-[13px] text-dim">{e.detail}</span>
            </span>
            <time dateTime={new Date(e.at).toISOString()} title={dateTime(e.at)} className="shrink-0 text-[11px] text-faint">{ago(e.at, now)}</time>
          </>
        );
        return (
          <li key={e.id}>
            {onOpen && e.lead
              ? <button type="button" onClick={() => onOpen(e.lead!)} className="flex w-full gap-3 px-4 py-2.5 text-left hover:bg-raised/50">{body}</button>
              : <div className="flex gap-3 px-4 py-2.5">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}
