// Sends the flow emails that are due, through the team's mailbox. Called every minute by pg_cron.
// Anyone may call it: it takes no input and sends only what is already due, so a call can only make it earlier.
import { database, explain, mailbox, NOT_SET_UP, PER_DAY, type MailError } from "../_shared/mail.ts";

const BATCH = 20;

type Due = { task: string; subject: string | null; body: string; to_email: string; to_name: string; in_reply_to: string | null };

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Use POST." }, { status: 405 });
  const box = mailbox();
  if (!box) return Response.json({ error: NOT_SET_UP }, { status: 503 });

  const sql = database();
  try {
    const due = await sql<Due[]>`select * from private.claim_emails(${BATCH}, ${PER_DAY})`;
    if (!due.length) return Response.json({ sent: 0, failed: 0 });

    const mail = box.transport;
    let sent = 0, failed = 0;
    for (const t of due) {
      let info;
      try {
        info = await mail.sendMail({
          from: box.from,
          to: { name: t.to_name, address: t.to_email },
          subject: t.subject ?? "", text: t.body,
          // The next email to the same person joins the thread.
          ...(t.in_reply_to && { inReplyTo: t.in_reply_to, references: t.in_reply_to }),
        });
      } catch (e) {
        const { text, final } = explain(e as MailError);
        await sql`select private.email_failed(${t.task}, ${text}, ${final})`;
        failed++;
        // A refused password fails every email the same way.
        if ((e as MailError).code === "EAUTH") {
          for (const rest of due.slice(due.indexOf(t) + 1)) await sql`select private.email_failed(${rest.task}, ${text}, true)`;
          break;
        }
        continue;
      }
      // Outside the try on purpose: the email is out, so a failure here must never
      // lead to a second send. The task stays marked as sending, and the clean-up
      // in claim_emails turns it into "interrupted" for a person to check.
      sent++;
      try {
        await sql`select private.email_sent(${t.task}, ${info.messageId})`;
      } catch (e) {
        console.error(`Sent ${t.task} but could not record it:`, e);
      }
    }
    mail.close();
    return Response.json({ sent, failed });
  } finally {
    await sql.end();
  }
});
