// Reads the business cards in a photo with Claude, for signed-in team members.
// Needs one secret: supabase secrets set ANTHROPIC_API_KEY=...
import { encodeBase64 } from "@std/encoding/base64";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { createClient } from "@supabase/supabase-js";
import { Cards, checkPhoto, INSTRUCTIONS, REQUEST, UNREADABLE } from "../_shared/cards.ts";

// Any site may call this: a caller is let in by their sign-in, not their address.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
};
const reply = (body: object, status = 200) => Response.json(body, { status, headers: CORS });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (request.method !== "POST") return reply({ error: "Send a photo with POST." }, 405);

  // Checked before Claude is called, so an outsider cannot run up the bill.
  const token = request.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  const key = request.headers.get("apikey") ?? "";
  if (!token || !key) return reply({ error: "Sign in first." }, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, key, {
    auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return reply({ error: "Your session has ended. Sign in again." }, 401);
  const { data: member } = await db.from("team_members").select("user_id").eq("user_id", auth.user.id).maybeSingle();
  if (!member) return reply({ error: "Only team members can add leads." }, 403);

  const photo = new Uint8Array(await request.arrayBuffer());
  const problem = checkPhoto(photo);
  if (problem) return reply({ error: problem }, 400);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return reply({ error: "Card reading isn't connected yet. Add ANTHROPIC_API_KEY to the function's secrets in Supabase." }, 503);
  try {
    const response = await new Anthropic({ apiKey, timeout: 90_000, maxRetries: 1 }).beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      // If a safety check wrongly declines a card, another model reads it.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: INSTRUCTIONS,
      output_config: { effort: "low", format: zodOutputFormat(Cards) },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: encodeBase64(photo) } },
            { type: "text", text: REQUEST },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) return reply({ error: UNREADABLE }, 422);
    return reply(response.parsed_output);
  } catch (e) {
    console.error("Card reader:", e);
    return reply({ error: explain(e) }, 502);
  }
});

function explain(e: unknown) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return "Claude rejected the API key. Check ANTHROPIC_API_KEY in Supabase.";
  if (e instanceof Anthropic.RateLimitError) return "Claude is at its rate limit. Wait a minute, then try this card again.";
  if (e instanceof Anthropic.BadRequestError) return "Claude could not process this photo. Check your Console credit balance, or try another photo.";
  return "Claude is having trouble right now. Try this card again in a minute.";
}
