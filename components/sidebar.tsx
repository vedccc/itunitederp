"use client";

import {
  Bot, ChartColumn, ChevronDown, FileText, FolderKanban, LayoutDashboard, Mail, Megaphone, Menu, MessageCircle,
  MessageSquare, Settings, UserCheck, UserPlus, Users, X, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { Logo } from "./logo";
import { cx } from "./ui";

type Item = { href: string; label: string; icon: LucideIcon };
const TOP: Item[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/prospects", label: "Prospects", icon: Users },
  { href: "/clients", label: "Clients", icon: UserCheck },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/leads", label: "Leads", icon: UserPlus },
  { href: "/reports", label: "Reports", icon: ChartColumn },
];
const CAMPAIGNS: Item[] = [
  { href: "/campaigns/whatsapp-inbox", label: "WhatsApp Inbox", icon: MessageSquare },
  { href: "/campaigns/email", label: "Email Campaign", icon: Mail },
  { href: "/campaigns/whatsapp", label: "WhatsApp Campaign", icon: MessageCircle },
  { href: "/campaigns/lead-qualification", label: "Lead Qualification", icon: Bot },
];

function Brand() {
  return (
    <span className="flex items-end gap-2">
      <Logo className="w-[118px]" />
      <span className="text-[10px] leading-none tracking-wide text-dim">{BRAND.product}</span>
    </span>
  );
}

export function Sidebar({ footer }: { footer: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const inCampaigns = path.startsWith("/campaigns");

  const link = ({ href, label, icon: Icon }: Item, nested = false) => {
    const on = path === href || path.startsWith(`${href}/`);
    return (
      <li key={href}>
        <Link href={href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined}
          className={cx("flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13px]", on ? "bg-raised font-medium text-ink" : "text-dim hover:bg-raised/60 hover:text-ink")}>
          <Icon aria-hidden className={cx(nested ? "size-3.5" : "size-4", on && "text-brand")} />{label}
        </Link>
      </li>
    );
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-line bg-rail px-4 py-3 lg:hidden">
        <Brand />
        <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-9 place-items-center rounded-lg hover:bg-raised">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      <aside className={cx("z-20 flex-col border-r border-line bg-rail lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[220px] lg:shrink-0", open ? "flex" : "hidden")}>
        <div className="hidden border-b border-line px-5 py-5 lg:block"><Brand /></div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 py-4">
          <ul className="space-y-0.5">
            {TOP.map((i) => link(i))}
            <li>
              <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
                className={cx("flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13px]", inCampaigns ? "bg-raised font-medium text-ink" : "text-dim hover:bg-raised/60 hover:text-ink")}>
                <Megaphone aria-hidden className={cx("size-4", inCampaigns && "text-brand")} />Campaigns
                <ChevronDown aria-hidden className={cx("ml-auto size-3.5 transition-transform", expanded && "rotate-180")} />
              </button>
              {expanded && <ul className="ml-4 mt-1 space-y-0.5 border-l border-line pl-2">{CAMPAIGNS.map((i) => link(i, true))}</ul>}
            </li>
            {link({ href: "/settings", label: "Settings", icon: Settings })}
          </ul>
        </nav>
        <div className="border-t border-line px-4 py-4">{footer}</div>
      </aside>
    </>
  );
}
