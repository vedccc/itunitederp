import type { ReadCard } from "../../supabase/functions/_shared/cards";
import { cleanValues, type CardResult, type LeadValues } from "./lead-fields";
import { db, SUPABASE_KEY, SUPABASE_URL } from "./supabase";

// Online, a Supabase function reads the cards. While developing, the reader on
// this computer can do it instead: see "Leads and business cards" in README.md.
const LOCAL = import.meta.env.DEV ? import.meta.env.VITE_LOCAL_CARD_READER : undefined;
const READER = LOCAL || `${SUPABASE_URL}/functions/v1/read-card`;

const fail = (error: string): CardResult => ({ created: [], duplicates: [], error });
const same = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const digits = (s: string | null) => (s ?? "").replace(/\D/g, "").slice(-10);

async function read(photo: Blob): Promise<{ cards: ReadCard[] } | { error: string }> {
  const { data } = await db.auth.getSession();
  if (!data.session) return { error: "Your session has ended. Sign in again." };
  let response: Response;
  try {
    response = await fetch(READER, {
      method: "POST",
      headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: SUPABASE_KEY, "Content-Type": "image/jpeg" },
      body: photo,
    });
  } catch {
    return { error: LOCAL ? 'The card reader on this computer isn\'t running. Start the app with "npm run dev".' : "The card reader could not be reached. Check your connection and try again." };
  }
  const answer = await response.json().catch(() => null);
  if (answer?.cards || answer?.error) return answer;
  return { error: "The card reader didn't answer properly. Try again in a minute." };
}

/** One JPEG in, the leads created from it out. */
export async function addCards(photo: Blob): Promise<CardResult> {
  const answer = await read(photo);
  if ("error" in answer) return fail(answer.error);
  const people = answer.cards
    .map((c) => ({ values: cleanValues({ ...c, full_name: c.full_name ?? c.company }), unclear: c.unclear }))
    .filter((c): c is { values: LeadValues & { full_name: string }; unclear: typeof c.unclear } => !!c.values.full_name);
  if (!people.length) return fail("No business card found in this photo. Try a closer, sharper one.");

  const path = `${crypto.randomUUID()}.jpeg`;
  const upload = await db.storage.from("business-cards").upload(path, photo, { contentType: "image/jpeg" });
  if (upload.error) return fail(`The photo could not be saved: ${upload.error.message}`);

  const result: CardResult = { created: [], duplicates: [] };
  for (const { values, unclear } of people) {
    const { data: matches } = await db.from("leads").select("full_name, email, phone, company")
      .ilike("full_name", values.full_name.replace(/[\\%_]/g, "\\$&"));
    const known = matches?.some((m) => same(m.email, values.email) || same(m.company, values.company)
      || (digits(m.phone).length >= 7 && digits(m.phone) === digits(values.phone)));
    if (known) {
      result.duplicates.push(values.full_name);
      continue;
    }
    const { data, error } = await db.from("leads")
      .insert({ ...values, source: "business_card", card_path: path, unclear_fields: unclear.filter((k) => values[k]) })
      .select("id, full_name, unclear_fields").single();
    if (data) result.created.push({ id: data.id, name: data.full_name, unclear: data.unclear_fields.length });
    // 23505: another upload saved the same person a moment ago.
    else if (error.code === "23505") result.duplicates.push(values.full_name);
    else result.error = `${values.full_name} could not be saved: ${error.message}`;
  }
  if (!result.created.length) await db.storage.from("business-cards").remove([path]);
  return result;
}
