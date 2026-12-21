"use client";

import { IdCard, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { ago, fullDate, plural } from "@/lib/format";
import { LEAD_STATUSES, STATUS_LABEL, type LeadRecord, type LeadStatus } from "@/lib/lead-fields";
import { RowTable } from "./campaign-tables";
import { CardUpload } from "./card-upload";
import { LeadForm } from "./lead-form";
import { SearchInput } from "./search-input";
import { Avatar, Button, cx, Empty, Panel, Pill, Segmented } from "./ui";

const STATUS_STYLE: Record<LeadStatus, string> = {
  new: "border-brand/35 bg-brand/10 text-brand",
  contacted: "border-email/30 bg-email/10 text-email",
  qualified: "border-whatsapp/30 bg-whatsapp/10 text-whatsapp",
  won: "border-whatsapp/50 bg-whatsapp/20 text-whatsapp",
  lost: "border-line bg-raised text-dim",
};
const Blank = () => <span className="text-faint">Not known</span>;

export function LeadsView({ leads, now }: { leads: LeadRecord[]; now: number }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<LeadStatus | "all">("all");
  const [source, setSource] = useState<"all" | LeadRecord["source"]>("all");
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState<string | "new" | null>(null);

  const needle = q.trim().toLowerCase();
  const base = leads.filter((l) => (source === "all" || l.source === source)
    && [l.full_name, l.company, l.job_title, l.industry, l.email, l.phone, l.city, l.country].some((v) => v?.toLowerCase().includes(needle) || !needle));
  const rows = base.filter((l) => status === "all" || l.status === status);
  const current = leads.find((l) => l.id === open);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold">Leads</h1>
          <p className="mt-0.5 text-[13px] text-dim">Upload business cards and Claude creates the leads, or add them by hand</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setOpen("new")}><Plus aria-hidden className="size-4" />Add lead</Button>
          <Button kind="primary" onClick={() => setUploading(true)}><IdCard aria-hidden className="size-4" />Upload business cards</Button>
        </div>
      </header>

      <Panel>
        <div className="space-y-3 border-b border-line p-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchInput label="Search name, company, email or city" value={q} onChange={setQ} className="mr-auto w-full max-w-80" />
            <Segmented label="Added from" value={source} onChange={setSource} options={[{ value: "all", label: "All" }, { value: "business_card", label: "Business cards" }, { value: "manual", label: "Added by hand" }]} />
          </div>
          <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
            {(["all", ...LEAD_STATUSES] as const).map((s) => (
              <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={cx("rounded-full border px-2.5 py-1 text-xs", status === s ? "border-brand/60 bg-brand/15 text-brand" : "border-line text-dim hover:text-ink")}>
                {s === "all" ? "All leads" : STATUS_LABEL[s]} <span className="tabular-nums">{s === "all" ? base.length : base.filter((l) => l.status === s).length}</span>
              </button>
            ))}
          </div>
        </div>
        {leads.length === 0 ? <Empty title="No leads yet">Upload a photo of a business card to create your first one.</Empty> : (
          <RowTable key={`${q}|${status}|${source}`} rows={rows} size={12} onOpen={(l) => setOpen(l.id)} empty="No leads match" columns={[
            { head: "Lead", cell: (l) => <button type="button" className="flex items-center gap-2.5 rounded text-left"><Avatar name={l.full_name} /><span><span className="block font-semibold">{l.full_name}</span><span className="block text-xs text-dim">{l.job_title ?? "No job title"}</span></span></button> },
            { head: "Company", cell: (l) => l.company ? <>{l.company}<span className="block text-xs text-dim">{l.industry}</span></> : <Blank /> },
            { head: "Phone", cell: (l) => l.phone ? <span className="whitespace-nowrap tabular-nums">{l.phone}{l.other_phone && <span className="block text-xs text-dim">{l.other_phone}</span>}</span> : <Blank /> },
            { head: "Email and website", className: "max-w-64", cell: (l) => l.email || l.website ? <><span className="block truncate">{l.email ?? "No email"}</span><span className="block truncate text-xs text-dim">{l.website}</span></> : <Blank /> },
            { head: "Location", cell: (l) => l.city || l.country ? <>{l.city ?? l.country}<span className="block text-xs text-dim">{l.city && l.country}</span></> : <Blank /> },
            { head: "Status", cell: (l) => <span className="flex flex-col items-start gap-1"><Pill className={STATUS_STYLE[l.status]}>{STATUS_LABEL[l.status]}</Pill>{l.unclear.length > 0 && <Pill className="border-reply/30 bg-reply/10 text-reply"><TriangleAlert aria-hidden className="size-3" />Check details</Pill>}</span> },
            { head: "Added", cell: (l) => <span className="whitespace-nowrap" title={fullDate(l.createdAt)}>{ago(l.createdAt, now)}<span className="flex items-center gap-1 text-xs text-dim">{l.source === "business_card" ? <><IdCard aria-hidden className="size-3" />Business card</> : "By hand"}</span></span> },
          ]} />
        )}
      </Panel>
      <p className="text-right text-xs text-faint">{plural(leads.length, "lead")} in total</p>

      {uploading && <CardUpload onClose={() => setUploading(false)} onOpen={(id) => { setUploading(false); setOpen(id); }} />}
      {(open === "new" || current) && <LeadForm key={open} lead={current} onClose={() => setOpen(null)} />}
    </div>
  );
}
