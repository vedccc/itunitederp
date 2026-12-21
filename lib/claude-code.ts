import "server-only";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import type { CardImage } from "./read-card";

type Answer = { output: unknown } | { error: string };
type Result = { type?: string; is_error?: boolean; result?: string; structured_output?: unknown };
const TIMEOUT = 90_000;

/** Asks the Claude Code installed on this computer, using its own sign-in. */
export function askClaudeCode({ system, prompt, image, schema }: { system: string; prompt: string; image: CardImage; schema: object }): Promise<Answer> {
  // Without these, Claude Code uses the subscription it is signed in to, and
  // does not mistake itself for part of a session that started this server.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC_|CLAUDE)/.test(k))) as NodeJS.ProcessEnv;
  const args = [
    "-p", "--verbose", "--input-format", "stream-json", "--output-format", "stream-json",
    "--model", "opus", "--effort", "low", "--system-prompt", system, "--json-schema", JSON.stringify(schema),
    // Text on a card is untrusted: no tools, settings, skills or servers are
    // loaded, so there is nothing it could talk Claude into using.
    "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands", "--no-session-persistence",
  ];
  return new Promise((resolve) => {
    const child = spawn("claude", args, { cwd: tmpdir(), env, timeout: TIMEOUT });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.stdin.on("error", () => {}); // The exit handler below reports why it closed early.
    child.on("error", () => resolve({ error: "Claude Code isn't installed on this computer, or isn't on the PATH." }));
    child.on("close", (_code, signal) => {
      if (signal) return resolve({ error: "Claude took too long to read this card. Try again." });
      let result: Result | undefined;
      for (const line of out.split("\n")) {
        try {
          const message = JSON.parse(line) as Result;
          if (message.type === "result") result = message;
        } catch {
          // Blank or partial line.
        }
      }
      if (result && !result.is_error && result.structured_output) return resolve({ output: result.structured_output });
      const reason = result?.result ?? err;
      console.error("Card reader:", reason.slice(0, 500));
      if (/log ?in|authenticat|oauth|401/i.test(reason)) return resolve({ error: 'Claude Code is signed out. Run "claude" in a terminal, sign in with /login, then try again.' });
      if (/limit/i.test(reason)) return resolve({ error: "Your Claude plan has reached its usage limit. Try again after it resets." });
      resolve({ error: "Claude could not read this photo. Try again, or add the lead by hand." });
    });
    child.stdin.end(
      JSON.stringify({
        type: "user",
        message: {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
            { type: "text", text: prompt },
          ],
        },
      }) + "\n",
    );
  });
}
