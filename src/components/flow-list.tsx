import { ArrowRight, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { createFlow, type FlowCard, type FlowStatus, type FlowTask, type SentEmail } from "@/lib/flow-data";
import { allSteps, TEMPLATES } from "@/lib/flows";
import { ago, plural } from "@/lib/format";
import { StatusPill } from "./campaign-list";
import { Drawer } from "./drawer";
import { StepIcon } from "./flow-canvas";
import { SentEmails } from "./flow-sent";
import { FlowTasks } from "./flow-tasks";
import { LiveRefresh } from "./live-refresh";
import { toast } from "./toast";
import { Button, cx, Empty, Pill, Segmented } from "./ui";

export function FlowStatusPill({ status }: { status: FlowStatus }) {
  return status === "draft" ? <Pill className="border-line bg-raised text-dim">Not started</Pill> : <StatusPill status={status} />;
}

export function FlowList({ flows, tasks, sent, bounceCheck, now }: { flows: FlowCard[]; tasks: FlowTask[]; sent: SentEmail[]; bounceCheck: number | null; now: number }) {
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const asked = params.get("tab");
  const tab = asked === "todo" || asked === "sent" ? asked : "flows";
  const open = tasks.filter((t) => !t.flow.paused);
  return (
    <div className="space-y-5">
      <LiveRefresh table="flow_people" />
      <LiveRefresh table="sent_emails" />
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="font-display text-xl font-bold">Email campaigns</h1><p className="mt-0.5 text-[13px] text-dim">Email your leads and design every follow-up, step by step</p></div>
        <Button kind="primary" onClick={() => setCreating(true)}><Plus aria-hidden className="size-4" />New email campaign</Button>
      </header>
      <div className="flex"><Segmented label="Show" value={tab} onChange={(t) => setParams(t === "flows" ? {} : { tab: t }, { replace: true })} options={[{ value: "flows", label: `Campaigns (${flows.length})` }, { value: "todo", label: `To do (${open.length})` }, { value: "sent", label: `Sent (${sent.length})` }]} /></div>

      {tab === "sent" ? <SentEmails sent={sent} bounceCheck={bounceCheck} now={now} /> : tab === "todo" ? <FlowTasks tasks={open} now={now} showFlow /> : !flows.length ? (
        <div className="rounded-xl border border-dashed border-line pb-10 text-center"><Empty title="No email campaigns yet">Create one and design its flow, or start from a template.</Empty><Button onClick={() => setCreating(true)}>New email campaign</Button></div>
      ) : (
        <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {flows.map((f) => {
            const steps = allSteps(f.steps);
            return (
              <li key={f.id} className="relative flex flex-col rounded-xl border border-line bg-panel p-4 transition-colors hover:border-brand/50">
                <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 break-words font-display text-[15px] font-semibold">{f.name}</h2><FlowStatusPill status={f.status} /></div>
                <div className="mt-3 flex min-h-7 flex-wrap items-center gap-1.5">
                  {steps.slice(0, 7).map(({ step }) => <span key={step.id} className="grid size-7 place-items-center rounded-lg border border-line bg-rail"><StepIcon type={step.type} className="size-3.5" /></span>)}
                  <span className="text-xs text-dim">{plural(steps.length, "step")}</span>
                </div>
                <dl className="mb-4 mt-4 grid grid-cols-4 gap-1.5 text-center">
                  {([["People", f.people, ""], ["To do", f.due, "text-brand"], ["Replied", f.replied, "text-reply"], ["Sales", f.sales, "text-whatsapp"]] as const).map(([k, v, cls]) => (
                    <div key={k} className="flex flex-col-reverse rounded-lg bg-raised/50 py-2"><dt className="text-[11px] text-dim">{k}</dt><dd className={cx("text-base font-bold tabular-nums", v > 0 && cls)}>{v}</dd></div>
                  ))}
                </dl>
                <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs"><span className="text-dim">Created {ago(f.createdAt, now)}</span>
                  <Link to={`/campaigns/email/${f.id}`} className="flex items-center gap-1 font-medium text-brand after:absolute after:inset-0 after:rounded-xl">Open campaign<ArrowRight aria-hidden className="size-3" /></Link></div>
              </li>
            );
          })}
        </ul>
      )}
      {creating && <NewFlow onClose={() => setCreating(false)} />}
    </div>
  );
}

export function TemplateChoice({ value, onChange, templates = TEMPLATES }: { value: string; onChange: (name: string) => void; templates?: typeof TEMPLATES }) {
  return (
    <div role="radiogroup" aria-label="Start from" className="space-y-2">
      {templates.map((t) => (
        <button key={t.name} type="button" role="radio" aria-checked={value === t.name} onClick={() => onChange(t.name)} className={cx("block w-full rounded-xl border p-3.5 text-left", value === t.name ? "border-brand/60 bg-brand/5" : "border-line bg-panel hover:border-brand/40")}>
          <span className="block text-[13px] font-semibold">{t.name}</span><span className="mt-0.5 block text-xs text-dim">{t.about}</span>
        </button>
      ))}
    </div>
  );
}

function NewFlow({ onClose }: { onClose: () => void }) {
  const [template, setTemplate] = useState(TEMPLATES[0].name);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const navigate = useNavigate();
  const create = () => start(async () => {
    const t = TEMPLATES.find((x) => x.name === template)!;
    const { id, error } = await createFlow(name.trim() || (t === TEMPLATES[0] ? "Untitled campaign" : t.name), t.steps());
    if (error) toast(error, true);
    else await navigate(`/campaigns/email/${id}`);
  });
  return (
    <Drawer label="New email campaign" onClose={onClose} className="w-[440px]">
      <div className="border-b border-line px-5 py-4 pr-12"><h2 className="font-display text-base font-semibold">New email campaign</h2></div>
      <form onSubmit={(e) => { e.preventDefault(); create(); }} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <label className="block text-[13px] font-medium">Name<input autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Trade show follow-up" className="mt-1.5 w-full rounded-lg border border-line bg-rail px-3 py-2 placeholder:text-faint focus:border-brand/70 focus:outline-none" /></label>
          <div><p className="mb-1.5 text-[13px] font-medium">Start from</p><TemplateChoice value={template} onChange={setTemplate} /></div>
        </div>
        <footer className="flex justify-end gap-2 border-t border-line px-5 py-3"><Button kind="plain" onClick={onClose}>Cancel</Button><Button type="submit" kind="primary" disabled={pending}>{pending ? "Creating…" : "Create and design flow"}</Button></footer>
      </form>
    </Drawer>
  );
}
