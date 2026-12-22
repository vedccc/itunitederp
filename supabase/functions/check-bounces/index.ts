// Finds emails that came back. A receiving server that refuses an email sends a bounce notice
// to the mailbox; this reads only those notices (read-only, so nothing is marked as read), matches
// them to sent_emails by Message-ID and records the reason. Called every 10 minutes by pg_cron.
// Uses SMTP_USER and SMTP_PASS; IMAP_HOST if the mailbox is not at GoDaddy.
import { ImapFlow } from "imapflow";
import postgres from "postgres";

// Bounce notices come from the mail system, under a few well-known names and subjects.
const NOTICES = [{ from: "mailer-daemon" }, { from: "postmaster" }, { subject: "Undeliverable" }, { subject: "Delivery Status Notification" }, { subject: "failure notice" }, { subject: "Mail delivery failed" }, { subject: "Returned mail" }];
const DAYS = 7;
const MAX_SIZE = 2_000_000;

/** The receiving server's own words, as short as possible. */
function reason(source: string) {
  const line = (name: string) => source.match(new RegExp(`^${name}:\\s*(.+(?:\\r?\\n[ \\t].+)*)`, "mi"))?.[1]?.replace(/\s+/g, " ").trim();
  const text = line("Diagnostic-Code")?.replace(/^smtp;\s*/i, "") ?? (line("Status") && `Status ${line("Status")}`) ?? "The receiving mail server refused it.";
  return text.slice(0, 400);
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Use POST." }, { status: 405 });
  const user = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) return Response.json({ error: "Add SMTP_USER and SMTP_PASS to the function's secrets." }, { status: 503 });

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  const imap = new ImapFlow({ host: Deno.env.get("IMAP_HOST") ?? "imap.secureserver.net", port: 993, secure: true, auth: { user, pass }, logger: false });
  try {
    const open = await sql<{ message_id: string }[]>`
      select message_id from public.sent_emails where bounced_at is null and sent_at > now() - make_interval(days => ${DAYS})`;
    const waiting = new Set(open.map((r) => r.message_id));
    let found = 0;
    if (waiting.size) {
      await imap.connect();
      const since = new Date(Date.now() - DAYS * 864e5);
      const boxes = (await imap.list()).filter((b) => b.specialUse === "\\Inbox" || b.specialUse === "\\Junk" || b.path.toUpperCase() === "INBOX");
      for (const box of boxes) {
        const lock = await imap.getMailboxLock(box.path, { readOnly: true });
        try {
          const uids = new Set<number>();
          for (const q of NOTICES) for (const u of (await imap.search({ since, ...q }, { uid: true })) || []) uids.add(u);
          for (const uid of uids) {
            const m = await imap.fetchOne(String(uid), { envelope: true, size: true, source: true }, { uid: true });
            if (!m || !m.source || (m.size ?? 0) > MAX_SIZE) continue;
            const source = m.source.toString("utf8");
            for (const id of new Set(source.match(/<[^<>\s]+@[^<>\s]+>/g) ?? [])) {
              if (!waiting.has(id)) continue;
              waiting.delete(id);
              found++;
              await sql`update public.sent_emails set bounced_at = ${m.envelope?.date ?? new Date()}, bounce_reason = ${reason(source)}
                         where message_id = ${id} and bounced_at is null`;
            }
          }
        } finally {
          lock.release();
        }
      }
      await imap.logout();
    }
    // The Sent screen only says "Delivered" while these checks keep running.
    await sql`insert into public.mailbox_checks (id, checked_at) values (true, now()) on conflict (id) do update set checked_at = now()`;
    return Response.json({ checked: open.length, bounced: found });
  } catch (e) {
    console.error("Bounce check failed:", e);
    return Response.json({ error: (e as Error).message }, { status: 502 });
  } finally {
    imap.close();
    await sql.end();
  }
});
