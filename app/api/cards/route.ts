import { randomUUID } from "node:crypto";
import { cleanValues, type CardResult, type LeadValues } from "@/lib/lead-fields";
import { CardReaderError, readCards } from "@/lib/read-card";
import { serverClient } from "@/lib/supabase/server";

export const maxDuration = 120;
const MAX_BYTES = 4 * 1024 * 1024;

/** Goes by the file's own first bytes; the browser's label can be wrong. */
function imageType(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}
const fail = (error: string, status: number) => Response.json({ created: [], duplicates: [], error } satisfies CardResult, { status });
const same = (a: string | null, b: string | null) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
const digits = (s: string | null) => (s ?? "").replace(/\D/g, "").slice(-10);

/** One photo in, the leads created from it out. */
export async function POST(request: Request) {
  const db = await serverClient();
  // Checked before Claude is called, so an outsider cannot run up the bill.
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return fail("Your session has ended. Sign in again.", 401);
  const { data: member } = await db.from("team_members").select("user_id").eq("user_id", auth.claims.sub).maybeSingle();
  if (!member) return fail("Only team members can add leads.", 403);

  const file = (await request.formData().catch(() => null))?.get("card");
  if (!(file instanceof File) || !file.size) return fail("No photo was received.", 400);
  if (file.size > MAX_BYTES) return fail("This photo is over 4 MB. Use a smaller one.", 413);
  const image = Buffer.from(await file.arrayBuffer());
  const type = imageType(image);
  if (!type) return fail("This file isn't a JPEG, PNG or WebP photo.", 415);

  let cards;
  try {
    const host = (request.headers.get("host") ?? "").replace(/:\d+$/, "");
    cards = await readCards({ data: image.toString("base64"), mediaType: type }, ["localhost", "127.0.0.1"].includes(host));
  } catch (e) {
    if (e instanceof CardReaderError) return fail(e.message, 502);
    throw e;
  }
  const people = cards
    .map((c) => ({ values: cleanValues({ ...c, full_name: c.full_name ?? c.company }), unclear: c.unclear }))
    .filter((c): c is { values: LeadValues & { full_name: string }; unclear: typeof c.unclear } => !!c.values.full_name);
  if (!people.length) return fail("No business card found in this photo. Try a closer, sharper one.", 422);

  const path = `${randomUUID()}.${type.split("/")[1]}`;
  const upload = await db.storage.from("business-cards").upload(path, image, { contentType: type });
  if (upload.error) return fail(`The photo could not be saved: ${upload.error.message}`, 500);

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
  return Response.json(result, { status: result.error && !result.created.length ? 500 : 200 });
}
