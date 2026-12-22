import { Check, Copy, ExternalLink, Loader2, Mail, PhoneCall, Reply, RotateCw, TriangleAlert } from "lucide-react";
import { useTransition } from "react";
import { Link } from "react-router";
import type { Result } from "@/lib/actions";
import { BRAND } from "@/lib/brand";
import { closeTask, markReplied, retryEmail, type FlowTask } from "@/lib/flow-data";
import { STEPS, whatsappNumber } from "@/lib/flows";
import { ago, clock } from "@/lib/format";
import { StepIcon } from "./flow-canvas";
import { toast } from "./toast";
import { Avatar, Button, buttonClass, cx, Empty } from "./ui";

/** Everything that is due. Emails send by themselves; the rest the team does by hand. */
export function FlowTasks({ tasks, now, showFlow }: { tasks: FlowTask[]; now: number; showFlow?: boolean }) {
  if (!tasks.length) return <div className="rounded-xl border border-dashed border-line"><Empty title="Nothing to do right now">Messages, calls and reminders appear here when a campaign reaches them.</Empty></div>;
  return (
    <>
      <p className="mb-3 text-[13px] text-dim">Emails send by themselves from {BRAND.mailFrom}. WhatsApp messages, calls and reminders are done by hand: open one, do it, then mark it. The campaign carries on from there.</p>
      <ul className="grid items-start gap-3.5 lg:grid-cols-2">{tasks.map((t) => <TaskCard key={t.id} t={t} now={now} showFlow={showFlow} />)}</ul>
    </>
  );
}

function TaskCard({ t, now, showFlow }: { t: FlowTask; now: number; showFlow?: boolean }) {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, done: string) => start(async () => { const { error } = await action(); toast(error ?? done, !!error); });
  const number = whatsappNumber(t.lead.phone);
  const lacks = t.kind === "whatsapp" && !number ? (t.lead.phone ? "The phone number has no country code" : "This lead has no phone number")
    : t.kind === "call" && !t.lead.phone ? "This lead has no phone number" : t.kind === "email" && !t.lead.email ? "This lead has no email address" : null;
  const first = t.lead.full_name.split(" ")[0];
  // An email with an address sends itself. A person only steps in when the
  // sender gave up on it.
  const auto = t.kind === "email" && !lacks;
  const reason = (t.sendError ?? "unknown error").replace(/\.$/, "");
  const gaveUp = auto && t.retryAt === Infinity;
  const mail = !auto ? null
    : gaveUp ? { tone: "bad", text: `Not sent: ${reason}.` }
      : t.sending ? { tone: "busy", text: "Sending now…" }
        : t.retryAt !== null && t.retryAt > now ? { tone: "wait", text: `Not sent yet: ${reason}. Trying again at ${clock(t.retryAt)}.` }
          : { tone: "ok", text: `Sends by itself from ${BRAND.mailFrom} within a minute.` };
  const byHand = !auto || gaveUp;
  const copy = async () => {
    try { await navigator.clipboard.writeText(t.body); toast("Message copied"); } catch { toast("Your browser did not allow copying.", true); }
  };
  const open = lacks || !byHand ? null : t.kind === "whatsapp" ? { href: `https://wa.me/${number}?text=${encodeURIComponent(t.body)}`, text: "Open in WhatsApp" }
    : t.kind === "email" ? { href: `mailto:${encodeURIComponent(t.lead.email!)}?subject=${encodeURIComponent(t.subject ?? "")}&body=${encodeURIComponent(t.body.replace(/\n/g, "\r\n"))}`, text: "Open in email" }
      : t.kind === "call" ? { href: `tel:${t.lead.phone!.replace(/[^\d+]/g, "")}`, text: `Call ${t.lead.phone}` } : null;

  return (
    <li className="rounded-xl border border-line bg-panel">
      <div className="flex items-center gap-2.5 px-4 pb-3 pt-3.5">
        <Avatar name={t.lead.full_name} />
        <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{t.lead.full_name}</p><p className="truncate text-xs text-dim">{t.lead.company ?? "No company"}{showFlow && <> in <Link to={`/campaigns/email/${t.flow.id}`} className="text-brand hover:underline">{t.flow.name}</Link></>}</p></div>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-xs"><span className="flex items-center gap-1.5 font-medium"><StepIcon type={t.kind} className="size-3.5" />{STEPS[t.kind].label}</span><span className="text-dim">Due {ago(t.at, now)}</span></span>
      </div>
      {(t.body || t.subject) && (
        <div className={cx("mx-4 max-h-52 overflow-y-auto rounded-xl px-3.5 py-2.5 text-[13px] leading-5", t.kind === "whatsapp" ? "bg-bubble-whatsapp" : t.kind === "email" ? "bg-bubble-email" : "border border-line bg-rail")}>
          {t.subject && <p className="mb-1.5 font-semibold">{t.subject}</p>}<p className="whitespace-pre-line break-words">{t.body}</p>
        </div>
      )}
      {mail && (
        <p role="status" className={cx("mx-4 mt-2.5 flex items-start gap-1.5 text-xs", mail.tone === "bad" ? "text-bad" : mail.tone === "wait" ? "text-reply" : "text-dim")}>
          {mail.tone === "busy" ? <Loader2 aria-hidden className="mt-px size-3.5 shrink-0 animate-spin" /> : mail.tone === "ok" ? <Mail aria-hidden className="mt-px size-3.5 shrink-0" /> : <TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />}
          <span className="break-words">{mail.text}{gaveUp && " Fix it and try again, or send it yourself and mark it as sent."}</span>
        </p>
      )}
      {lacks && <p className="mx-4 mt-2.5 flex items-center gap-1.5 text-xs text-reply"><TriangleAlert aria-hidden className="size-3.5 shrink-0" /><span>{lacks}. <Link to="/leads" className="underline">Add it on the Leads page</Link>, or skip.</span></p>}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3.5 pt-3">
        {open && <a href={open.href} target={t.kind === "whatsapp" ? "_blank" : undefined} rel="noreferrer" className={buttonClass("ghost", "!h-8 !px-3")}>{t.kind === "call" ? <PhoneCall aria-hidden className="size-3.5" /> : <ExternalLink aria-hidden className="size-3.5" />}{open.text}</a>}
        {(gaveUp || (t.retryAt !== null && t.retryAt > now)) && <Button kind={gaveUp ? "primary" : "ghost"} className="!h-8 !px-3" disabled={pending} onClick={() => run(() => retryEmail(t.id), "Sending again within a minute")}><RotateCw aria-hidden className="size-3.5" />{gaveUp ? "Try again" : "Try now"}</Button>}
        {(t.kind === "whatsapp" || (t.kind === "email" && byHand)) && <button type="button" aria-label="Copy message" title="Copy message" onClick={() => void copy()} className={buttonClass("ghost", "!h-8 !w-8 !px-0")}><Copy aria-hidden className="size-3.5" /></button>}
        {t.kind === "call" ? <>
          <Button kind="primary" className="!h-8 !px-3" disabled={pending} onClick={() => run(() => closeTask(t.id, "answered"), `${first} answered`)}><Check aria-hidden className="size-3.5" />Answered</Button>
          <Button className="!h-8 !px-3" disabled={pending} onClick={() => run(() => closeTask(t.id, "done"), "Marked as no answer")}>No answer</Button>
        </> : byHand && <Button kind={gaveUp ? "ghost" : "primary"} className="!h-8 !px-3" disabled={pending} onClick={() => run(() => closeTask(t.id, "done"), t.kind === "task" ? "Done" : "Marked as sent")}><Check aria-hidden className="size-3.5" />{t.kind === "task" ? "Done" : "Mark as sent"}</Button>}
        <Button kind="plain" className="ml-auto !h-8 !px-3" disabled={pending || t.sending} onClick={() => run(() => closeTask(t.id, "skipped"), "Skipped")}>Skip</Button>
      </div>
      {t.canReply && <button type="button" disabled={pending} onClick={() => run(() => markReplied(t.personId), `${first} moved to the replied branch`)} className="flex w-full items-center gap-2 rounded-b-xl border-t border-line px-4 py-2 text-xs text-dim hover:bg-raised/50 hover:text-ink"><Reply aria-hidden className="size-3.5" />{first} already replied to the last message</button>}
    </li>
  );
}
