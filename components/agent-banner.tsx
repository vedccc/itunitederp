"use client";

import { Bot, Sparkles } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { ago } from "@/lib/format";
import type { AgentEvent } from "@/lib/leads";
import { cx, Pill } from "./ui";

export type NamedEvent = AgentEvent & { who: string };

/** Cycles through what the agent most recently recorded. */
export function AgentBanner({ online, idleText, recent, now, children }: {
  online: boolean; idleText: string; recent: NamedEvent[]; now: number; children?: ReactNode;
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!online || recent.length < 2) return;
    const t = setInterval(() => setI((n) => n + 1), 4500);
    return () => clearInterval(t);
  }, [online, recent.length]);
  const e = online ? recent[i % (recent.length || 1)] : undefined;

  return (
    <section className="agent-tint flex flex-wrap items-center gap-x-8 gap-y-4 rounded-xl border p-4">
      <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
        <span className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-brand/40 bg-brand/20 text-brand">
          <Bot aria-hidden className="size-5" />
          <span className={cx("absolute -right-1 -top-1 size-2.5 rounded-full ring-2 ring-panel", online ? "bg-whatsapp" : "bg-faint")} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-[15px] font-semibold">
            {BRAND.agent}
            <Pill className={online ? "border-whatsapp/30 bg-whatsapp/10 text-whatsapp" : "border-reply/30 bg-reply/10 text-reply"}>{online ? "Online" : "Paused"}</Pill>
          </p>
          <p key={e?.id ?? "idle"} className="swap-in mt-1 flex items-center gap-1.5 text-[13px] text-dim">
            <Sparkles aria-hidden className="size-3.5 shrink-0 text-brand" />
            <span className="truncate">{e ? `${e.detail} (${e.who}), ${ago(e.at, now)}` : idleText}</span>
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}
