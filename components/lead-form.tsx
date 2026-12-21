"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { deleteLead, saveLead } from "@/lib/actions";
import { LEAD_FIELDS, LEAD_STATUSES, STATUS_LABEL, type LeadRecord, type LeadStatus, type LeadValues } from "@/lib/lead-fields";
import { Drawer } from "./drawer";
import { toast } from "./toast";
import { Button, cx, inputClass } from "./ui";

const TYPES: Partial<Record<keyof LeadValues, string>> = { email: "email", phone: "tel", other_phone: "tel" };
const WIDE = new Set(["full_name", "address", "notes"]);

export function LeadForm({ lead, onClose }: { lead?: LeadRecord; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const values = Object.fromEntries(LEAD_FIELDS.map(({ key }) => [key, String(f.get(key) ?? "")])) as LeadValues;
    start(async () => {
      const { error } = await saveLead(lead?.id ?? null, values, f.get("status") as LeadStatus);
      toast(error ?? (lead ? "Lead saved" : "Lead added"), !!error);
      if (!error) onClose();
    });
  };
  const remove = () => start(async () => {
    const { error } = await deleteLead(lead!.id);
    toast(error ?? "Lead deleted", !!error);
    if (!error) onClose();
  });

  return (
    <Drawer label={lead?.full_name ?? "Add lead"} onClose={onClose} className="w-[560px]">
      <div className="border-b border-line px-4 pb-4 pr-12 pt-5">
        <h2 className="font-display text-base font-semibold">{lead?.full_name ?? "Add lead"}</h2>
        {lead && <p className="mt-1 text-[13px] text-dim">{[lead.job_title, lead.company].filter(Boolean).join(", ") || "No job title or company yet"}</p>}
      </div>
      <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {lead?.cardUrl && (
            <a href={lead.cardUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line bg-panel">
              {/* A signed link that expires, so the image optimizer must not cache it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lead.cardUrl} alt={`Business card of ${lead.full_name}. Opens full size.`} className="mx-auto max-h-56 object-contain" />
            </a>
          )}
          {!!lead?.unclear.length && <p className="rounded-lg border border-reply/30 bg-reply/10 px-3 py-2 text-[13px] text-reply">Claude found the highlighted details hard to read. Compare them with the card, then save.</p>}
          <label className="block text-[13px] font-medium">Status
            <select name="status" defaultValue={lead?.status ?? "new"} className={cx(inputClass, "mt-1.5")}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
          </label>
          <div className="grid gap-3.5 sm:grid-cols-2">
            {LEAD_FIELDS.map(({ key, label }) => {
              const unsure = lead?.unclear.includes(key);
              const cls = cx(inputClass, "mt-1.5", unsure && "!border-reply/70");
              return (
                <label key={key} className={cx("block text-[13px] font-medium", WIDE.has(key) && "sm:col-span-2")}>
                  {label}{key === "full_name" && <span className="text-brand"> *</span>}{unsure && <span className="font-normal text-reply"> (check this)</span>}
                  {key === "notes" ? <textarea name={key} rows={3} maxLength={2000} defaultValue={lead?.[key] ?? ""} className={cls} />
                    : <input name={key} type={TYPES[key] ?? "text"} maxLength={300} required={key === "full_name"} defaultValue={lead?.[key] ?? ""} className={cls} />}
                </label>
              );
            })}
          </div>
        </div>
        <footer className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
          {lead && (confirming
            ? <span className="mr-auto flex items-center gap-2 text-[13px]">Delete this lead?<Button kind="ghost" disabled={pending} onClick={remove} className="!text-bad">Delete</Button><Button kind="plain" onClick={() => setConfirming(false)}>Keep</Button></span>
            : <Button kind="plain" onClick={() => setConfirming(true)} className="mr-auto"><Trash2 aria-hidden className="size-3.5" />Delete</Button>)}
          {!confirming && <><Button kind="plain" onClick={onClose} className={lead ? "" : "ml-auto"}>Cancel</Button><Button type="submit" kind="primary" disabled={pending}>{pending ? "Saving…" : lead ? "Save lead" : "Add lead"}</Button></>}
        </footer>
      </form>
    </Drawer>
  );
}
