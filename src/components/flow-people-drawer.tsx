import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { FlowLead } from "@/lib/flow-data";
import { hasMessage, missingFor, STEPS, type Placed } from "@/lib/flows";
import { plural } from "@/lib/format";
import { Drawer } from "./drawer";
import { StepIcon } from "./flow-canvas";
import { MessageBubble } from "./flow-step-drawer";
import { SearchInput } from "./search-input";
import { Avatar, Button, buttonClass, CheckDot, cx, Empty } from "./ui";

/** Choose people and see exactly what each one will get. */
export function FlowPeopleDrawer({ leads, inFlow, steps, starting, busy, onAdd, onClose }: {
  leads: FlowLead[]; inFlow: Set<string>; steps: Placed[]; starting: boolean; busy: boolean; onAdd: (ids: string[]) => void; onClose: () => void;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [shownId, setShown] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const free = leads.filter((l) => !inFlow.has(l.id));
  const rows = free.filter((l) => `${l.full_name} ${l.company ?? ""} ${l.job_title ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const all = rows.length > 0 && rows.every((l) => picked.has(l.id));
  const shown = free.find((l) => l.id === shownId) ?? rows[0];
  const toggle = (ids: string[], on: boolean) => setPicked((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const messages = steps.filter((p) => hasMessage(p.step.type) && p.step.type !== "task");
  const missing = shown ? missingFor(steps, shown) : [];

  return (
    <Drawer label={starting ? "Launch campaign" : "Add people"} onClose={onClose} className="w-[880px]">
      <div className="border-b border-line px-5 py-4 pr-12"><h2 className="font-display text-base font-semibold">{starting ? "Launch campaign" : "Add people"}</h2><p className="mt-0.5 text-[13px] text-dim">Choose who gets this campaign. Click a name to read what they will get.</p></div>
      {!free.length ? (
        <div className="flex-1 text-center">
          <Empty title={leads.length ? "Every lead is already in this campaign" : "You have no leads yet"}>{leads.length ? "Add more on the Leads page first." : "Add one by hand or upload a business card."}</Empty>
          <Link to="/leads" className={buttonClass("primary")}>Open Leads</Link>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-rows-2 md:grid-cols-[320px_1fr] md:grid-rows-1">
          <div className="flex min-h-0 flex-col border-b border-line md:border-b-0 md:border-r">
            <div className="space-y-3 border-b border-line p-3">
              <SearchInput label="Search leads" value={q} onChange={setQ} />
              <button type="button" role="checkbox" aria-checked={all} disabled={!rows.length} onClick={() => toggle(rows.map((l) => l.id), !all)} className="flex items-center gap-2.5 text-[13px]"><CheckDot on={all} />Select all ({rows.length})</button>
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {rows.map((l) => {
                const lacks = missingFor(steps, l);
                return (
                  <li key={l.id} className={cx("flex items-center gap-1 border-b border-line pl-3", shown?.id === l.id && "bg-raised/60")}>
                    <button type="button" role="checkbox" aria-checked={picked.has(l.id)} aria-label={`Choose ${l.full_name}`} onClick={() => toggle([l.id], !picked.has(l.id))} className="grid size-8 place-items-center rounded-lg"><CheckDot on={picked.has(l.id)} /></button>
                    <button type="button" aria-pressed={shown?.id === l.id} onClick={() => setShown(l.id)} className="flex min-w-0 flex-1 items-center gap-2.5 py-2.5 pr-3 text-left -outline-offset-2">
                      <Avatar name={l.full_name} size="sm" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{l.full_name}</span><span className="block truncate text-[11px] text-dim">{l.company ?? "No company"}</span></span>
                      {lacks.length > 0 && <TriangleAlert aria-label={`Missing: ${lacks.join(", ")}`} className="size-3.5 shrink-0 text-reply" />}
                    </button>
                  </li>
                );
              })}
              {!rows.length && <li><Empty title="No leads match">Try another name or company.</Empty></li>}
            </ul>
          </div>
          <div className="min-h-0 space-y-4 overflow-y-auto p-4">
            {shown && <>
              <h3 className="text-[13px] font-semibold">What {shown.full_name} gets</h3>
              {missing.length > 0 && <p className="flex gap-2 rounded-lg border border-reply/30 bg-reply/10 px-3 py-2 text-[13px] text-reply"><TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" /><span>Missing on this lead: {missing.join(", ")}. Add it on the <Link to="/leads" className="underline">Leads page</Link>, or a general word is used and messages without a number or address must be skipped.</span></p>}
              {messages.map(({ step, path }) => (
                <div key={step.id}>
                  <p className="mb-1.5 flex items-center gap-2 text-xs text-dim"><StepIcon type={step.type} className="size-3.5" />{STEPS[step.type].label}{path.length > 0 && <span>, only after: {path.join(", then ")}</span>}</p>
                  {step.body?.trim() ? <MessageBubble step={step} person={shown} /> : <p className="text-[13px] text-dim">No notes.</p>}
                </div>
              ))}
              {!messages.length && <p className="text-[13px] text-dim">This campaign has no messages.</p>}
            </>}
          </div>
        </div>
      )}
      {free.length > 0 && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
          <span className="mr-auto text-[13px] text-dim">{plural(picked.size, "person", "people")} chosen</span>
          <Button kind="plain" onClick={onClose}>Cancel</Button>
          <Button kind="primary" disabled={!picked.size || busy} onClick={() => onAdd([...picked])}>{starting ? "Launch campaign" : "Add to campaign"}</Button>
        </footer>
      )}
    </Drawer>
  );
}
