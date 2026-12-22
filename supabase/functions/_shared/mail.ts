// The team's mailbox, shared by the campaign sender and test sends.
// Needs: supabase secrets set SMTP_USER=... SMTP_PASS=... (and SMTP_FROM_NAME, SMTP_HOST, SMTP_PORT if they differ)
import nodemailer from "nodemailer";
import postgres from "postgres";

// Mail hosts cap how much one mailbox may send. Stays below GoDaddy's limit for most plans.
export const PER_DAY = Number(Deno.env.get("SMTP_DAILY_LIMIT") ?? 200);

export type MailError = Error & { code?: string; responseCode?: number; response?: string };

/** The mailbox, or null when its login is not set. */
export function mailbox() {
  const user = Deno.env.get("SMTP_USER"), pass = Deno.env.get("SMTP_PASS");
  if (!user || !pass) return null;
  const transport = nodemailer.createTransport({
    host: Deno.env.get("SMTP_HOST") ?? "smtpout.secureserver.net", port: Number(Deno.env.get("SMTP_PORT") ?? 465), secure: true,
    auth: { user, pass }, connectionTimeout: 20_000, socketTimeout: 30_000,
  });
  return { transport, from: { name: Deno.env.get("SMTP_FROM_NAME") ?? user, address: user } };
}
export const NOT_SET_UP = "Sending is not set up. Add SMTP_USER and SMTP_PASS to the function's secrets.";

/** What went wrong, and whether trying again could help. */
export function explain(e: MailError) {
  if (e.code === "EAUTH") return { text: "The mailbox refused the password. Update SMTP_PASS in Supabase, then try again.", final: true };
  // 5xx answers about this message, such as an address that does not exist, will not change on their own.
  if (e.responseCode && e.responseCode >= 500) return { text: `The mail server refused it: ${e.response ?? e.message}`, final: true };
  return { text: `Could not send it yet: ${e.message}`, final: false };
}

export const database = () => postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
