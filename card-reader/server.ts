// Reads business cards with the Claude Code sign-in on this computer. It can
// only be reached from this computer, and answers only its owner's login: a
// Claude subscription covers its owner's own use, not other people's requests.
import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { Cards, checkPhoto, INSTRUCTIONS, REQUEST, UNREADABLE } from "../supabase/functions/_shared/cards.ts";
import { askClaudeCode } from "./claude-code.ts";

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_LOCAL_CARD_READER, CARD_READER_OWNER } = process.env;
if (!VITE_LOCAL_CARD_READER || !CARD_READER_OWNER) {
  console.log("Not used: cards are read by the Supabase function. See README.md to use your Claude subscription here.");
  setInterval(() => {}, 2 ** 30); // Stay open, so "npm run dev" keeps running.
} else {
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_PUBLISHABLE_KEY) throw new Error("Fill in .env.local first. See .env.example.");
  const { port, host } = new URL(VITE_LOCAL_CARD_READER);
  const db = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const SITES = ["http://localhost:3000", "http://127.0.0.1:3000"];

  createServer(async (request, response) => {
    const origin = request.headers.origin ?? "";
    const reply = (status: number, body?: object) => {
      response.writeHead(status, {
        "Content-Type": "application/json", Vary: "Origin", "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "authorization, apikey, content-type",
        ...(SITES.includes(origin) && { "Access-Control-Allow-Origin": origin }),
      });
      response.end(body && JSON.stringify(body));
    };
    try {
      // Other websites open in this browser must not be able to use it.
      if (!SITES.includes(origin) || request.headers.host !== host) return reply(403, { error: "Open the app at http://localhost:3000 to read cards." });
      if (request.method === "OPTIONS") return reply(204);
      if (request.method !== "POST") return reply(405, { error: "Send a photo with POST." });

      const { data } = await db.auth.getUser(request.headers.authorization?.replace(/^Bearer /i, "") || "none");
      if (!data.user) return reply(401, { error: "Your session has ended. Sign in again." });
      if (data.user.email?.toLowerCase() !== CARD_READER_OWNER.toLowerCase()) {
        return reply(403, { error: "This computer reads cards with its owner's Claude subscription, which only they can use. Use the online app instead." });
      }
      const parts: Buffer[] = [];
      let size = 0;
      for await (const part of request) {
        size += part.length;
        if (size <= 5_000_000) parts.push(part);
      }
      const photo = Buffer.concat(parts);
      const problem = size > photo.length ? "This photo is over 4 MB. Use a smaller one." : checkPhoto(photo);
      if (problem) return reply(400, { error: problem });

      const answer = await askClaudeCode({ system: INSTRUCTIONS, prompt: REQUEST, image: photo.toString("base64"), schema: z.toJSONSchema(Cards, { target: "draft-7" }) });
      if ("error" in answer) return reply(502, { error: answer.error });
      const parsed = Cards.safeParse(answer.output);
      return parsed.success ? reply(200, parsed.data) : reply(502, { error: UNREADABLE });
    } catch (e) {
      console.error(e);
      if (!response.headersSent) reply(500, { error: "The card reader stopped unexpectedly. Try again." });
    }
  }).listen(Number(port), "127.0.0.1", () => console.log(`Reading cards with Claude Code, for ${CARD_READER_OWNER}`));
}
