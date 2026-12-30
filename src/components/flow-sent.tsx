import { useState } from "react";
import { Link } from "react-router";
import { BRAND } from "@/lib/brand";
import type { SentEmail } from "@/lib/flow-data";
import { ago, dateTime, HOUR } from "@/lib/format";
import { Drawer } from "./drawer";
import { Empty, Panel, Pill, Segmented } from "./ui";

type Show = "all" | "campaigns" | "tests" | "bounced";

// Most refusals come back within minutes. After this long without one, the email counts as delivered.
const SETTLED = HOUR;
// The mailbox is read every 10 minutes; older than this means the checks have stopped.
const CHECKS_STOPPED = HOUR;

/** Every email that left the mailbox, newest first. */
export function SentEmails({ sent, bounceCheck, now }: { sent: SentEmail[]; bounceCheck: number | null; now: number }) {
  const [show, setShow] = useState<Show>("all");
  const [openId, setOpen] = useState<string | null>(null);
  if (!sent.length) return <div className="rounded-xl border border-dashed border-line"><Empty title="No emails sent yet">Emails appear here once a campaign sends one, or when you send a test from an email step.</Empty></div>;
  const bounced = sent.filter((e) => e.bounced).length;
  const checking = bounceCheck !== null && now - bounceCheck < CHECKS_STOPPED;
  // Delivered only when a check ran after the email settled, and nothing came back.
  const delivered = (e: SentEmail) => checking && !e.bounced && now - e.at >= SETTLED && bounceCheck! - e.at >= SETTLED;
  const status = (e: SentEmail) => e.bounced ? "bounced" : delivered(e) ? "delivered" : "sent";
  const opened = sent.find((e) => e.id === openId);
  const rows = sent.filter((e) => show === "all" || (show === "tests" ? e.test : show === "bounced" ? e.bounced : !e.test));
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-dim">{`Sent from ${BRAND.mailFrom}. Click an email to read it. “Sent” means GoDaddy accepted it. “Delivered” means an hour has passed and the receiving server did not send it back. Whether it then lands in the inbox or in spam is up to the recipient's email provider, and no sender can see that.`}</p>
      {!checking && <p className="text-xs text-reply">{bounceCheck === null ? "The mailbox has not been checked for bounces yet, so emails show as “Sent”." : `The last check for bounces was ${ago(bounceCheck, now)}, so emails show as “Sent” until checks run again.`}</p>}
      <div className="flex"><Segmented label="Show" value={show} onChange={setShow} options={[
        { value: "all", label: `All (${sent.length})` },
        { value: "campaigns", label: "Campaigns" },
        { value: "tests", label: "Tests" },
        ...(bounced ? [{ value: "bounced" as const, label: `Bounced (${bounced})` }] : []),
      ]} /></div>
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead><tr className="border-b border-line text-xs text-dim">{["To", "Subject", "Campaign", "Sent", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} onClick={() => setOpen(e.id)} className="cursor-pointer border-b border-line align-top last:border-0 hover:bg-raised/40">
                <td className="px-4 py-2.5">
                  <button type="button" onClick={(ev) => { ev.stopPropagation(); setOpen(e.id); }} className="block text-left font-semibold hover:text-brand focus-visible:text-brand">{e.toName ?? e.to}</button>
                  {e.toName && <span className="block text-xs text-dim">{e.to}</span>}
                </td>
                <td className="max-w-72 px-4 py-2.5"><span className="line-clamp-2 break-words">{e.subject || <span className="text-faint">No subject</span>}</span></td>
                <td className="px-4 py-2.5">
                  {e.flow?.id ? <Link to={`/campaigns/email/${e.flow.id}`} onClick={(ev) => ev.stopPropagation()} className="text-brand hover:underline">{e.flow.name}</Link> : <span>{e.flow?.name ?? "Deleted campaign"}</span>}
                  {e.test && <span className="block text-xs text-dim">{e.as ? `Test, filled in for ${e.as}` : "Test"}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5"><span title={dateTime(e.at)}>{ago(e.at, now)}</span><span className="block text-xs text-dim">{dateTime(e.at)}</span></td>
                <td className="px-4 py-2.5">
                  <StatusPill status={status(e)} />
                  {e.bounced?.reason && <span className="mt-1 block max-w-64 break-words text-xs text-dim">{e.bounced.reason}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title="Nothing here">No emails match this filter.</Empty>}
      </Panel>
      {opened && <SentEmailDrawer email={opened} status={status(opened)} onClose={() => setOpen(null)} />}
    </div>
  );
}

type Status = "sent" | "delivered" | "bounced";

function StatusPill({ status }: { status: Status }) {
  if (status === "bounced") return <Pill className="border-bad/30 bg-bad/10 text-bad">Bounced</Pill>;
  if (status === "delivered") return <Pill className="border-whatsapp/30 bg-whatsapp/10 text-whatsapp">Delivered</Pill>;
  return <Pill className="border-line bg-raised text-ink">Sent</Pill>;
}

/** The email exactly as it went out. */
function SentEmailDrawer({ email: e, status, onClose }: { email: SentEmail; status: Status; onClose: () => void }) {
  const to = e.toName ? `${e.toName} <${e.to}>` : e.to;
  return (
    <Drawer label={`Email to ${e.toName ?? e.to}`} onClose={onClose} className="w-[640px]">
      <div className="border-b border-line px-5 py-4 pr-12">
        <h2 className="font-display text-base font-semibold break-words">{e.subject || "No subject"}</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
          <dt className="text-dim">From</dt><dd className="break-all">{BRAND.mailFrom}</dd>
          <dt className="text-dim">To</dt><dd className="break-all">{to}</dd>
          <dt className="text-dim">Sent</dt><dd>{dateTime(e.at)}</dd>
          <dt className="text-dim">{e.test ? "Test of" : "Campaign"}</dt>
          <dd>{e.flow?.name ?? "Deleted campaign"}{e.test && e.as ? `, filled in for ${e.as}` : ""}</dd>
          <dt className="text-dim">Status</dt>
          <dd><StatusPill status={status} />{e.bounced?.reason && <span className="mt-1 block break-words text-xs text-dim">{e.bounced.reason}</span>}</dd>
        </dl>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {e.body === null
          ? <p className="text-[13px] text-dim">The text of this email was not kept. Test emails sent before 30 December 2026 were saved without it.</p>
          : e.body.trim()
            ? <div className="whitespace-pre-wrap break-words rounded-xl bg-bubble-email px-4 py-3 text-[14px] leading-6">{e.body}</div>
            : <p className="text-[13px] text-dim">This email had no message, only a subject.</p>}
      </div>
    </Drawer>
  );
}
