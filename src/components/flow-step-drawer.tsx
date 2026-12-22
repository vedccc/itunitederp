import { Info, Send, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { BRAND } from "@/lib/brand";
import { FIELDS, fillIn, hasMessage, STEPS, stepProblem, type Person, type Placed, type Step } from "@/lib/flows";
import { sendTestEmail, type FlowLead } from "@/lib/flow-data";
import { db } from "@/lib/supabase";
import { toast } from "./toast";
import { LEAD_STATUSES, STATUS_LABEL, type LeadStatus } from "@/lib/lead-fields";
import { Drawer } from "./drawer";
import { StepIcon } from "./flow-canvas";
import { Button, cx, inputClass } from "./ui";

/** A message with this person's details filled in. Stand-ins for missing ones are marked. */
export function Filled({ text, person }: { text: string; person: Person }) {
  return <>{fillIn(text, person).map((p, i) => (p.field
    ? <mark key={i} title={p.missing ? `${p.field} is not known` : p.field} className={cx("rounded px-0.5", p.missing ? "bg-reply/20 text-reply" : "bg-brand/15 text-brand")}>{p.text}</mark>
    : p.text))}</>;
}
export function MessageBubble({ step, person }: { step: Pick<Step, "type" | "subject" | "body">; person: Person }) {
  return (
    <div className={cx("rounded-xl px-3.5 py-2.5 text-[13px] leading-5", step.type === "whatsapp" ? "bg-bubble-whatsapp" : step.type === "email" ? "bg-bubble-email" : "border border-line bg-panel")}>
      {step.type === "email" && <p className="mb-1.5 font-semibold"><Filled text={step.subject ?? ""} person={person} /></p>}
      <p className="whitespace-pre-line break-words"><Filled text={step.body ?? ""} person={person} /></p>
    </div>
  );
}

const BODY = {
  whatsapp: { label: "Message", hint: "Hi {first}, …" }, email: { label: "Message", hint: "Hi {first},\n\n…" },
  call: { label: "What to talk about", hint: "Ask {first} about …" }, task: { label: "What to do", hint: "Send {first} the price list" },
};
const EXAMPLE: Person = { full_name: "Alex Example", company: "Example Ltd", job_title: "CTO", city: "Pune", industry: "Software", phone: null, email: null };

export function FlowStepDrawer({ flowId, placed, leads, onChange, onRemove, onClose }: { flowId: string; placed: Placed; leads: FlowLead[]; onChange: (c: Partial<Step>) => void; onRemove: () => void; onClose: () => void }) {
  const { step } = placed;
  const body = useRef<HTMLTextAreaElement>(null);
  const subject = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<"subject" | "body">("body");
  const [unit, setUnit] = useState<1 | 24>(step.wait % 24 ? 1 : 24);
  const [person, setPerson] = useState(leads[0]?.id ?? "");
  const lead = leads.find((l) => l.id === person) ?? EXAMPLE;
  const problem = stepProblem(placed);

  const insert = (key: string) => {
    const el = target === "subject" ? subject.current : body.current;
    if (!el) return;
    el.focus();
    el.setRangeText(`{${key}}`, el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, "end");
    onChange({ [target]: el.value });
  };
  const setWait = (n: number, u: 1 | 24) => { setUnit(u); onChange({ wait: Math.min(24 * 90, Math.max(0, Math.round(n) || 0) * u) }); };

  return (
    <Drawer label={STEPS[step.type].label} onClose={onClose} className="w-[520px]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4 pr-12">
        <span className="grid size-9 place-items-center rounded-lg border border-line bg-panel"><StepIcon type={step.type} /></span>
        <div><h2 className="font-display text-base font-semibold">{STEPS[step.type].label}</h2><p className="text-xs text-dim">{STEPS[step.type].about}</p></div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Wait before this step</legend>
          <div className="flex gap-2">
            <input type="number" min={0} max={unit === 24 ? 90 : 2160} aria-label="How long" value={step.wait / unit} onChange={(e) => setWait(Number(e.target.value), unit)} className={cx(inputClass, "!w-24")} />
            <select aria-label="Hours or days" value={unit} onChange={(e) => setWait(step.wait / unit, Number(e.target.value) as 1 | 24)} className={cx(inputClass, "!w-28")}><option value={1}>hours</option><option value={24}>days</option></select>
          </div>
          <p className="mt-1.5 text-xs text-dim">Counted from the step before. 0 means no delay.</p>
        </fieldset>

        {step.type === "email" && (
          <label className="block text-[13px] font-medium">Subject
            <input ref={subject} value={step.subject ?? ""} maxLength={200} onFocus={() => setTarget("subject")} onChange={(e) => onChange({ subject: e.target.value })} placeholder="Developers for {company}" className={cx(inputClass, "mt-1.5")} />
          </label>
        )}
        {hasMessage(step.type) && (
          <div>
            <label className="block text-[13px] font-medium">{BODY[step.type as keyof typeof BODY].label}
              <textarea ref={body} rows={step.type === "email" ? 9 : 5} maxLength={4000} value={step.body ?? ""} onFocus={() => setTarget("body")} onChange={(e) => onChange({ body: e.target.value })} placeholder={BODY[step.type as keyof typeof BODY].hint} className={cx(inputClass, "mt-1.5 leading-5")} />
            </label>
            <div role="group" aria-label="Add a lead detail" className="mt-2 flex flex-wrap gap-1.5">
              {FIELDS.map((f) => <button key={f.key} type="button" onClick={() => insert(f.key)} className="rounded-lg border border-line bg-rail px-2.5 py-1 text-xs text-dim hover:border-brand/60 hover:text-ink">{f.label}</button>)}
            </div>
          </div>
        )}
        {step.type === "status" && (
          <label className="block text-[13px] font-medium">New status
            <select value={step.status} onChange={(e) => onChange({ status: e.target.value as LeadStatus })} className={cx(inputClass, "mt-1.5")}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
          </label>
        )}
        {step.type === "email" && <Note>{`Sent by itself from ${BRAND.mailFrom} when the step is reached. A follow-up email to the same person lands in the same thread.`}</Note>}
        {step.type === "opened" && <Note>Opens are not counted yet, so for now everyone takes the “Not opened” branch.</Note>}
        {step.type === "handover" && <Note>The campaign ends here for this person, and they are marked “With sales”.</Note>}
        {problem && <p className="flex items-center gap-2 rounded-lg border border-reply/30 bg-reply/10 px-3 py-2 text-[13px] text-reply"><TriangleAlert aria-hidden className="size-4 shrink-0" />{problem}.</p>}

        {hasMessage(step.type) && (step.body?.trim() || step.subject?.trim()) && (
          <section aria-label="Preview" className="border-t border-line pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h3 className="text-[13px] font-medium">Preview</h3>
              {leads.length > 0
                ? <select aria-label="Preview for" value={person} onChange={(e) => setPerson(e.target.value)} className={cx(inputClass, "!w-52 !py-1.5")}>{leads.map((l) => <option key={l.id} value={l.id}>{l.full_name}</option>)}</select>
                : <span className="text-xs text-dim">For an example lead</span>}
            </div>
            <MessageBubble step={step} person={lead} />
            {step.type === "email" && <TestSend flowId={flowId} step={step} person={lead} leadId={leads.some((l) => l.id === person) ? person : null} />}
          </section>
        )}
      </div>
      <footer className="flex justify-between gap-2 border-t border-line px-5 py-3">
        <Button kind="plain" onClick={onRemove}><Trash2 aria-hidden className="size-3.5" />Remove step</Button>
        <Button kind="primary" onClick={onClose}>Done</Button>
      </footer>
    </Drawer>
  );
}
const plain = (text: string, person: Person) => fillIn(text, person).map((p) => p.text).join("");

/** Sends this email, filled in for the previewed lead, to an address of the teammate's choosing. */
function TestSend({ flowId, step, person, leadId }: { flowId: string; step: Step; person: Person; leadId: string | null }) {
  const [to, setTo] = useState("");
  const [pending, start] = useTransition();
  // Starts as the signed-in teammate's own address.
  useEffect(() => {
    let live = true;
    void db.auth.getSession().then(({ data }) => { if (live && data.session?.user.email) setTo((t) => t || data.session!.user.email!); });
    return () => { live = false; };
  }, []);
  const send = () => start(async () => {
    const { error } = await sendTestEmail({ to: to.trim(), subject: plain(step.subject ?? "", person), body: plain(step.body ?? "", person), lead: leadId, flow: flowId });
    toast(error ?? `Test sent to ${to.trim()}. It is under Sent on the Email campaigns page.`, !!error);
  });
  return (
    <form className="mt-3.5 rounded-xl border border-line bg-rail p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label className="block text-[13px] font-medium" htmlFor="test-to">Send a test</label>
      <p className="mt-0.5 text-xs text-dim">{`This email, filled in for ${person.full_name}, with “[Test]” before the subject. The lead does not get it.`}</p>
      <div className="mt-2.5 flex gap-2">
        <input id="test-to" type="email" required autoComplete="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@theitunited.com" className={cx(inputClass, "!py-1.5")} />
        <Button type="submit" className="shrink-0 !h-[34px] !px-3" disabled={pending || !to.trim()}><Send aria-hidden className="size-3.5" />{pending ? "Sending…" : "Send test"}</Button>
      </div>
    </form>
  );
}

const Note = ({ children }: { children: string }) => <p className="flex gap-2.5 rounded-lg border border-brand/25 bg-brand/5 px-3 py-2.5 text-[13px]"><Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />{children}</p>;
