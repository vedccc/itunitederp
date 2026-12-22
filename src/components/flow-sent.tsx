import { useState } from "react";
import { Link } from "react-router";
import { BRAND } from "@/lib/brand";
import type { SentEmail } from "@/lib/flow-data";
import { ago, dateTime, HOUR } from "@/lib/format";
import { Empty, Panel, Pill, Segmented } from "./ui";

type Show = "all" | "campaigns" | "tests" | "bounced";

// Most refusals come back within minutes. After this long without one, the email counts as delivered.
const SETTLED = HOUR;
// The mailbox is read every 10 minutes; older than this means the checks have stopped.
const CHECKS_STOPPED = HOUR;

/** Every email that left the mailbox, newest first. */
export function SentEmails({ sent, bounceCheck, now }: { sent: SentEmail[]; bounceCheck: number | null; now: number }) {
  const [show, setShow] = useState<Show>("all");
  if (!sent.length) return <div className="rounded-xl border border-dashed border-line"><Empty title="No emails sent yet">Emails appear here once a campaign sends one, or when you send a test from an email step.</Empty></div>;
  const bounced = sent.filter((e) => e.bounced).length;
  const checking = bounceCheck !== null && now - bounceCheck < CHECKS_STOPPED;
  // Delivered only when a check ran after the email settled, and nothing came back.
  const delivered = (e: SentEmail) => checking && !e.bounced && now - e.at >= SETTLED && bounceCheck! - e.at >= SETTLED;
  const rows = sent.filter((e) => show === "all" || (show === "tests" ? e.test : show === "bounced" ? e.bounced : !e.test));
  return (
    <div className="space-y-3">
      <p className="text-[13px] text-dim">{`Sent from ${BRAND.mailFrom}. “Sent” means GoDaddy accepted it. “Delivered” means an hour has passed and the receiving server did not send it back. Whether it then lands in the inbox or in spam is up to the recipient's email provider, and no sender can see that.`}</p>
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
              <tr key={e.id} className="border-b border-line align-top last:border-0">
                <td className="px-4 py-2.5"><span className="block font-semibold">{e.toName ?? e.to}</span>{e.toName && <span className="block text-xs text-dim">{e.to}</span>}</td>
                <td className="max-w-72 px-4 py-2.5"><span className="line-clamp-2 break-words">{e.subject || <span className="text-faint">No subject</span>}</span></td>
                <td className="px-4 py-2.5">
                  {e.flow?.id ? <Link to={`/campaigns/email/${e.flow.id}`} className="text-brand hover:underline">{e.flow.name}</Link> : <span>{e.flow?.name ?? "Deleted campaign"}</span>}
                  {e.test && <span className="block text-xs text-dim">{e.as ? `Test, filled in for ${e.as}` : "Test"}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5"><span title={dateTime(e.at)}>{ago(e.at, now)}</span><span className="block text-xs text-dim">{dateTime(e.at)}</span></td>
                <td className="px-4 py-2.5">
                  {e.bounced
                    ? <><Pill className="border-bad/30 bg-bad/10 text-bad">Bounced</Pill>{e.bounced.reason && <span className="mt-1 block max-w-64 break-words text-xs text-dim">{e.bounced.reason}</span>}</>
                    : delivered(e) ? <Pill className="border-whatsapp/30 bg-whatsapp/10 text-whatsapp">Delivered</Pill>
                      : <Pill className="border-line bg-raised text-ink">Sent</Pill>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title="Nothing here">No emails match this filter.</Empty>}
      </Panel>
    </div>
  );
}
