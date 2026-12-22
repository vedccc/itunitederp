// Callback URL for the WhatsApp Cloud API (Meta). Paste this function's URL into the Meta app's
// WhatsApp > Configuration > Webhook, with WHATSAPP_VERIFY_TOKEN as the verify token.
// Needs: supabase secrets set WHATSAPP_VERIFY_TOKEN=... WHATSAPP_APP_SECRET=... (App settings > Basic > App secret)
import postgres from "postgres";

const enc = new TextEncoder();

/** Meta signs each delivery with the app secret. Anything else is not from Meta. */
async function signedByMeta(raw: Uint8Array<ArrayBuffer>, header: string | null, secret: string) {
  const given = header?.match(/^sha256=([0-9a-f]{64})$/i)?.[1]?.toLowerCase();
  if (!given) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, raw));
  const want = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

type Value = { messages?: { id?: string; from?: string }[]; statuses?: { id?: string; recipient_id?: string }[]; contacts?: { wa_id?: string }[] };
type Payload = { object?: string; entry?: { changes?: { field?: string; value?: Value }[] }[] };

/** One row per message and per status update, so each can be looked up on its own. */
function rows(payload: Payload) {
  const out: { kind: string; wa_id: string | null; message_id: string | null; payload: unknown }[] = [];
  for (const entry of payload.entry ?? []) for (const change of entry.changes ?? []) {
    const v = change.value ?? {};
    for (const m of v.messages ?? []) out.push({ kind: "message", wa_id: m.from ?? v.contacts?.[0]?.wa_id ?? null, message_id: m.id ?? null, payload: { field: change.field, contacts: v.contacts, message: m } });
    for (const s of v.statuses ?? []) out.push({ kind: "status", wa_id: s.recipient_id ?? null, message_id: s.id ?? null, payload: { field: change.field, status: s } });
    if (!v.messages?.length && !v.statuses?.length) out.push({ kind: "other", wa_id: null, message_id: null, payload: change });
  }
  return out;
}

Deno.serve(async (request) => {
  const url = new URL(request.url);

  // Meta checks the URL once, when it is saved in the app.
  if (request.method === "GET") {
    const token = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
    if (token && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === token)
      return new Response(url.searchParams.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
    return new Response("Forbidden", { status: 403 });
  }
  if (request.method !== "POST") return new Response("Use GET or POST.", { status: 405 });

  const raw = new Uint8Array(await request.arrayBuffer());
  const secret = Deno.env.get("WHATSAPP_APP_SECRET");
  if (!secret) {
    // Not set up yet: answer 200 so Meta does not turn the webhook off, but keep nothing unverified.
    console.warn("WHATSAPP_APP_SECRET is not set, so this delivery was dropped.");
    return new Response("ok");
  }
  if (!(await signedByMeta(raw, request.headers.get("x-hub-signature-256"), secret))) return new Response("Bad signature", { status: 401 });

  let payload: Payload;
  try { payload = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("Not JSON", { status: 400 }); }
  const list = rows(payload);
  if (!list.length) return new Response("ok");

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  try {
    for (const r of list)
      await sql`insert into public.whatsapp_events (kind, wa_id, message_id, payload) values (${r.kind}, ${r.wa_id}, ${r.message_id}, ${sql.json(r.payload as never)})`;
  } catch (e) {
    // A non-200 answer makes Meta deliver it again later, so nothing is lost.
    console.error("Could not save a WhatsApp event:", e);
    return new Response("Try again", { status: 500 });
  } finally {
    await sql.end();
  }
  return new Response("ok");
});
