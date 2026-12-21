import { ArrowLeft, Rocket, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { useState, useTransition, type ReactNode } from "react";
import { launchCampaign, type CampaignInput } from "@/lib/actions";
import type { ProspectOption } from "@/lib/data";
import { plural } from "@/lib/format";
import type { Channel } from "@/lib/leads";
import templates from "@/lib/templates.json";
import { SearchInput } from "./search-input";
import { toast } from "./toast";
import { Avatar, Button, buttonClass, CHANNEL, CheckDot, cx, Empty, inputClass, Panel } from "./ui";

const LIST = "/campaigns/lead-qualification";
const CHANNELS: { id: Channel; role: string; about: string; on: string }[] = [
  { id: "whatsapp", role: "outreach", about: "Personalised WhatsApp intro and follow-ups.", on: "border-whatsapp/40 bg-whatsapp/10" },
  { id: "email", role: "outreach", about: "Personalised email sequence that tracks opens.", on: "border-email/40 bg-email/10" },
  { id: "linkedin", role: "signal", about: "Checks if the prospect is active and reads their last 5 posts for hiring intent.", on: "border-linkedin/40 bg-linkedin/10" },
  { id: "indeed", role: "signal", about: "Looks for relevant job listings from the prospect's company.", on: "border-indeed/40 bg-indeed/10" },
];

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <Panel className="p-4">
      <h2 className="mb-4 flex items-center gap-2.5 font-display text-[15px] font-semibold"><span className="grid size-5 place-items-center rounded-full bg-brand/20 text-[11px] text-brand">{n}</span>{title}</h2>
      {children}
    </Panel>
  );
}
const Label = ({ text, children, required }: { text: string; children: ReactNode; required?: boolean }) => (
  <label className="block text-[13px] font-medium"><span className="mb-1.5 block">{text}{required && <span className="text-brand"> *</span>}</span>{children}</label>
);

export function NewCampaignForm({ prospects }: { prospects: ProspectOption[] }) {
  const [form, setForm] = useState<CampaignInput>({
    name: "", goal: "Book discovery calls with companies hiring tech roles", context: "", channels: ["whatsapp", "email", "linkedin", "indeed"],
    whatsapp_steps: 4, whatsapp_gap: 2, email_steps: 5, email_gap: 3, qualify_score: 70, stop_on_reply: true, auto_reply: true, send_from: "09:00", send_to: "18:00",
  });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const navigate = useNavigate();
  const set = <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const shown = prospects.filter((p) => `${p.name} ${p.company} ${p.industry} ${p.title}`.toLowerCase().includes(q.trim().toLowerCase()));
  const allPicked = shown.length > 0 && shown.every((p) => picked.has(p.id));
  const toggle = (ids: string[], on: boolean) => setPicked((s) => { const n = new Set(s); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const has = (c: Channel) => form.channels.includes(c);
  const problem = !form.name.trim() ? "Enter a campaign name" : !has("whatsapp") && !has("email") ? "Turn on WhatsApp or Email"
    : form.send_from >= form.send_to ? "Sending hours must end after they start" : !picked.size ? "Select at least one prospect" : null;

  const launch = () => {
    if (problem) return toast(`${problem}.`, true);
    start(async () => {
      const { id, error } = await launchCampaign(form, [...picked]);
      if (error) toast(error, true);
      else await navigate(`${LIST}/${id}`);
    });
  };

  const sequence = (ch: "whatsapp" | "email") => {
    const steps = form[`${ch}_steps`];
    const gap = form[`${ch}_gap`];
    const max = templates[ch].length;
    return (
      <div key={ch} className="rounded-xl border border-line bg-rail p-3.5">
        <h3 className="text-[13px] font-semibold">{CHANNEL[ch].label} sequence</h3>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {([["Messages", `${ch}_steps`, steps, max], ["Gap (days)", `${ch}_gap`, gap, 30]] as const).map(([text, key, value, hi]) => (
            <label key={key} className="text-xs text-dim">{text}
              <input type="number" min={1} max={hi} value={value} onChange={(e) => set(key, Math.min(hi, Math.max(1, Math.round(Number(e.target.value)) || 1)))} className={cx(inputClass, "mt-1")} />
            </label>
          ))}
        </div>
        <ol className="mt-3 flex flex-wrap gap-1.5">{Array.from({ length: steps }, (_, i) => <li key={i} className="rounded-md bg-raised px-2 py-0.5 text-[11px] font-medium">{i ? `+${i * gap}d` : "Day 0"}</li>)}</ol>
        <details className="mt-3 text-[13px]">
          <summary className="text-dim hover:text-ink">Preview messages</summary>
          <ol className="mt-2 space-y-3">{templates[ch].slice(0, steps).map((t, i) => <li key={i}><p className="text-xs text-dim">{i ? `Follow-up #${i}` : "Intro"}</p>{"subject" in t && <p className="font-semibold">{t.subject as string}</p>}<p className="whitespace-pre-line leading-5">{t.body}</p></li>)}</ol>
        </details>
      </div>
    );
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); launch(); }} className="pb-20">
      <header className="mb-5 flex gap-3">
        <Link to={LIST} aria-label="All campaigns" className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg hover:bg-raised"><ArrowLeft aria-hidden className="size-4" /></Link>
        <div><h1 className="font-display text-xl font-bold">New Lead Qualification Campaign</h1><p className="mt-0.5 text-[13px] text-dim">Pick prospects and channels. The agent connects, follows up and qualifies them for you.</p></div>
      </header>

      <div className="grid items-start gap-4 xl:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <Section n={1} title="Campaign details">
            <div className="space-y-4">
              <Label text="Campaign name" required><input value={form.name} maxLength={120} onChange={(e) => set("name", e.target.value)} placeholder="SaaS founders, Q1 qualification" className={inputClass} /></Label>
              <Label text="Agent goal"><input value={form.goal} onChange={(e) => set("goal", e.target.value)} className={inputClass} /></Label>
              <Label text="Context for the agent (pitch / offer)"><textarea value={form.context} onChange={(e) => set("context", e.target.value)} rows={3} placeholder="We provide dedicated React, Node and Flutter developers…" className={inputClass} /></Label>
            </div>
          </Section>

          <Section n={2} title="Channels and signals">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {CHANNELS.map((c) => (
                <button key={c.id} type="button" role="checkbox" aria-checked={has(c.id)} onClick={() => set("channels", CHANNELS.map((x) => x.id).filter((x) => (x === c.id ? !has(x) : has(x))))}
                  className={cx("rounded-xl border p-3.5 text-left transition-colors", has(c.id) ? c.on : "border-line bg-rail")}>
                  <span className="flex items-center gap-2 text-[13px] font-semibold">{CHANNEL[c.id].icon({ className: cx("size-4", CHANNEL[c.id].text) })}{CHANNEL[c.id].label}<span className="text-[11px] font-normal text-dim">{c.role}</span><span className="ml-auto"><CheckDot on={has(c.id)} /></span></span>
                  <span className="mt-1.5 block text-xs leading-4 text-dim">{c.about}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">{(["whatsapp", "email"] as const).filter(has).map(sequence)}</div>
          </Section>

          <Section n={3} title="Qualification rules">
            <label className="block text-[13px] font-medium"><span className="flex justify-between">Score needed to qualify<span className="font-bold tabular-nums text-brand">{form.qualify_score}</span></span>
              <input type="range" min={30} max={95} step={5} value={form.qualify_score} onChange={(e) => set("qualify_score", Number(e.target.value))} className="mt-2 w-full accent-brand" />
            </label>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Label text="Send from"><input type="time" required value={form.send_from} onChange={(e) => set("send_from", e.target.value)} className={inputClass} /></Label>
              <Label text="Send until"><input type="time" required value={form.send_to} onChange={(e) => set("send_to", e.target.value)} className={inputClass} /></Label>
            </div>
            <div className="mt-4 space-y-2.5">
              {([["stop_on_reply", "Stop every channel when the prospect replies"], ["auto_reply", "Let the agent answer replies"]] as const).map(([k, text]) => (
                <label key={k} className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" checked={form[k]} onChange={(e) => set(k, e.target.checked)} className="size-4 accent-brand" />{text}</label>
              ))}
            </div>
          </Section>
        </div>

        <Panel className="xl:sticky xl:top-5">
          <div className="p-4 pb-3">
            <h2 className="flex items-center gap-2.5 font-display text-[15px] font-semibold"><span className="grid size-5 place-items-center rounded-full bg-brand/20 text-[11px] text-brand">4</span>Prospects</h2>
            <SearchInput label="Search name, company, industry" value={q} onChange={setQ} className="mt-3" />
            <div className="mt-3 flex items-center justify-between text-[13px]">
              <button type="button" role="checkbox" aria-checked={allPicked} disabled={!shown.length} onClick={() => toggle(shown.map((p) => p.id), !allPicked)} className="flex items-center gap-2.5 rounded"><CheckDot on={allPicked} />Select all ({shown.length})</button>
              <span className="font-medium text-brand">{picked.size} selected</span>
            </div>
          </div>
          <ul className="max-h-[440px] divide-y divide-line overflow-y-auto border-t border-line">
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" role="checkbox" aria-checked={picked.has(p.id)} onClick={() => toggle([p.id], !picked.has(p.id))} className={cx("flex w-full items-center gap-2.5 px-4 py-2 text-left -outline-offset-2 hover:bg-raised/50", picked.has(p.id) && "bg-brand/5")}>
                  <CheckDot on={picked.has(p.id)} /><Avatar name={p.name} size="sm" />
                  <span className="min-w-0"><span className="block truncate text-[13px] font-medium">{p.name}</span><span className="block truncate text-[11px] text-dim">{p.title}, {p.company}, {p.industry}</span></span>
                </button>
              </li>
            ))}
            {!shown.length && <li><Empty title={prospects.length ? "No prospects match" : "No prospects yet"}>{prospects.length ? "Try a different name, company or industry." : "Add prospects before launching a campaign."}</Empty></li>}
          </ul>
        </Panel>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-line bg-rail px-4 py-3 sm:px-6 lg:left-[220px]">
        <p className="mr-auto flex items-center gap-2 text-[13px] text-dim"><Sparkles aria-hidden className="size-3.5 shrink-0 text-brand" /><span>{problem ? `${problem} to launch` : <>Agent will qualify <b className="text-ink">{plural(picked.size, "prospect")}</b> via <b className="text-ink">{form.channels.map((c) => CHANNEL[c as Channel].label).join(", ")}</b></>}</span></p>
        <Link to={LIST} className={buttonClass("plain")}>Cancel</Link>
        <Button type="submit" kind="primary" disabled={pending}><Rocket aria-hidden className="size-3.5" />{pending ? "Launching…" : "Launch agent"}</Button>
      </div>
    </form>
  );
}
