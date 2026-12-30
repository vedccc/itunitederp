// Sends one email step, filled in for a chosen lead, to a teammate's own address so they can check it.
// Only signed-in team members, at most 10 an hour each, and within the mailbox's daily limit.
import { createClient } from "@supabase/supabase-js";
import { database, explain, mailbox, NOT_SET_UP, PER_DAY, type MailError } from "../_shared/mail.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
};
const reply = (body: object, status = 200) => Response.json(body, { status, headers: CORS });
const EMAIL = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (request.method !== "POST") return reply({ error: "Use POST." }, 405);

  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  const key = request.headers.get("apikey") ?? "";
  if (!token || !key) return reply({ error: "Sign in first." }, 401);
  const { data: auth } = await createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } }).auth.getUser(token);
  if (!auth.user) return reply({ error: "Your session has ended. Sign in again." }, 401);

  const input = await request.json().catch(() => null) as { to?: unknown; subject?: unknown; body?: unknown; lead?: unknown; flow?: unknown } | null;
  const to = typeof input?.to === "string" ? input.to.trim() : "";
  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  const body = typeof input?.body === "string" ? input.body : "";
  const lead = typeof input?.lead === "string" && UUID.test(input.lead) ? input.lead : null;
  const flow = typeof input?.flow === "string" && UUID.test(input.flow) ? input.flow : null;
  if (!EMAIL.test(to) || to.length > 254) return reply({ error: "Enter the email address to send the test to." }, 400);
  if (!subject && !body.trim()) return reply({ error: "Write a subject or a message first." }, 400);
  if (subject.length > 200 || body.length > 4000) return reply({ error: "The subject or message is too long." }, 400);

  const box = mailbox();
  if (!box) return reply({ error: NOT_SET_UP }, 503);
  const sql = database();
  try {
    const [{ blocked }] = await sql<{ blocked: string | null }[]>`select private.test_email_blocked(${auth.user.id}, ${PER_DAY}) as blocked`;
    if (blocked) return reply({ error: blocked }, 403);

    const marked = `[Test] ${subject}`;
    let info;
    try {
      info = await box.transport.sendMail({ from: box.from, to, subject: marked, text: body });
    } catch (e) {
      return reply({ error: explain(e as MailError).text }, 502);
    } finally {
      box.transport.close();
    }
    try {
      await sql`select private.test_email_sent(${auth.user.id}, ${info.messageId}, ${to}, ${marked}, ${lead}, ${flow}, ${body})`;
    } catch (e) {
      console.error("Sent a test but could not record it:", e);
    }
    return reply({ sent: true, to });
  } finally {
    await sql.end();
  }
});
