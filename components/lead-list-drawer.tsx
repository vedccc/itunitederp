"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { plural } from "@/lib/format";
import type { Lead } from "@/lib/leads";
import type { OpenLead } from "./campaign-view";
import { Drawer } from "./drawer";
import { SearchInput } from "./search-input";
import { Avatar, Empty, HeatPill, ScoreBar, StagePill } from "./ui";

export function LeadListDrawer({ title, leads, onClose, openLead }: { title: string; leads: Lead[]; onClose: () => void; openLead: OpenLead }) {
  const [q, setQ] = useState("");
  const shown = leads.filter((l) => `${l.name} ${l.company.name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Drawer label={title} onClose={onClose} className="w-[480px]">
      <div className="border-b border-line px-4 pb-4 pt-5">
        <h2 className="font-display text-base font-semibold">{title}</h2>
        <p className="mt-1 text-[13px] text-dim">{shown.length === leads.length ? plural(leads.length, "prospect") : `${shown.length} of ${plural(leads.length, "prospect")}`}</p>
        <SearchInput label="Filter by name or company" value={q} onChange={setQ} className="mt-3" />
      </div>
      <ul className="flex-1 divide-y divide-line overflow-y-auto">
        {shown.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => openLead(l)} className="flex w-full items-start gap-3 px-4 py-3 text-left -outline-offset-2 hover:bg-panel">
              <Avatar name={l.name} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5"><span className="text-[13px] font-semibold">{l.name}</span><span className="text-xs text-dim">{l.company.name}</span><StagePill stage={l.stage} /><HeatPill heat={l.heat} /></span>
                <span className="mt-1 line-clamp-2 text-[13px] leading-5">{l.summary}</span>
                <span className="mt-0.5 block text-xs text-dim">{l.title}, {l.company.industry}, {l.city}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-3"><ScoreBar score={l.score} className="w-20" /><ChevronRight aria-hidden className="size-4 text-dim" /></span>
            </button>
          </li>
        ))}
        {!shown.length && <li><Empty title={leads.length ? "No one matches that filter" : "No prospects here yet"} /></li>}
      </ul>
    </Drawer>
  );
}
