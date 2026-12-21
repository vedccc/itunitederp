"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { BRAND } from "./brand";
import { cleanValues, LEAD_STATUSES, type LeadStatus, type LeadValues } from "./lead-fields";
import { serverClient } from "./supabase/server";
import templates from "./templates.json";

// Every action runs as the signed-in user. Row level security rejects anyone
// who is not on the team, so a forged request changes nothing.

export type Result = { error?: string };
const LIST = "/campaigns/lead-qualification";

export async function signIn(_: Result, form: FormData): Promise<Result> {
  const db = await serverClient();
  const { error } = await db.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  });
  if (error) {
    return { error: error.code === "invalid_credentials" ? "That email and password don't match. Check both and try again." : error.message };
  }
  redirect(LIST);
}

export async function signOut() {
  const db = await serverClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/login");
}

export type CampaignInput = {
  name: string; goal: string; context: string; channels: string[];
  whatsapp_steps: number; whatsapp_gap: number; email_steps: number; email_gap: number;
  qualify_score: number; stop_on_reply: boolean; auto_reply: boolean; send_from: string; send_to: string;
};

export async function launchCampaign(input: CampaignInput, prospectIds: string[]): Promise<Result> {
  if (!input.name?.trim()) return { error: "Enter a campaign name." };
  if (!prospectIds?.length) return { error: "Select at least one prospect." };
  const db = await serverClient();
  const { data, error } = await db.rpc("launch_campaign", {
    details: { ...input, description: input.goal },
    prospect_ids: prospectIds,
    whatsapp_templates: templates.whatsapp,
    email_templates: templates.email,
    tz: BRAND.timeZone,
  });
  if (error) return { error: `The campaign was not launched: ${error.message}` };
  redirect(`${LIST}/${data}`);
}

export async function setCampaignPaused(id: string, paused: boolean): Promise<Result> {
  const db = await serverClient();
  const { data, error } = await db.from("campaigns").update({ status: paused ? "paused" : "running" }).eq("id", id).select("id");
  if (error || !data.length) return { error: error?.message ?? "This campaign no longer exists." };
  return log(id, null, paused ? "Campaign paused" : "Campaign resumed");
}

/** Updates one lead and records it in the agent log. */
async function updateLead(id: string, change: { paused_at?: string | null; handed_over_at?: string | null }, detail: string) {
  const db = await serverClient();
  const { data, error } = await db.from("campaign_leads").update(change).eq("id", id).select("campaign_id").maybeSingle();
  if (error || !data) return { error: error?.message ?? "This lead no longer exists." };
  return log(data.campaign_id, id, detail);
}
async function log(campaign_id: string, lead_id: string | null, detail: string): Promise<Result> {
  const db = await serverClient();
  const { error } = await db.from("agent_events").insert({ campaign_id, lead_id, kind: "team", detail });
  refresh();
  return error ? { error: `Saved, but it could not be added to the log: ${error.message}` } : {};
}

export async function setLeadPaused(id: string, paused: boolean): Promise<Result> {
  return updateLead(id, { paused_at: paused ? new Date().toISOString() : null }, paused ? "Agent paused for this lead" : "Agent resumed for this lead");
}

export async function setHandedOver(id: string, done: boolean): Promise<Result> {
  return updateLead(id, { handed_over_at: done ? new Date().toISOString() : null }, done ? "Handed over to sales" : "Taken back from sales");
}

export async function queueFollowUp(leadId: string, channel: "whatsapp" | "email", subject: string, body: string): Promise<Result> {
  if (channel !== "whatsapp" && channel !== "email") return { error: "Choose WhatsApp or email." };
  if (!body?.trim()) return { error: "Write a message first." };
  if (channel === "email" && !subject?.trim()) return { error: "Add a subject line." };
  const db = await serverClient();
  const { data: lead } = await db.from("campaign_leads").select("campaign_id").eq("id", leadId).maybeSingle();
  if (!lead) return { error: "This lead no longer exists." };
  const { error } = await db.from("messages").insert({
    lead_id: leadId, channel, direction: "outbound", kind: "manual", body: body.trim(),
    subject: channel === "email" ? subject.trim() : null, status: "scheduled", occurs_at: new Date().toISOString(),
  });
  if (error) return { error: `The follow-up was not queued: ${error.message}` };
  return log(lead.campaign_id, leadId, `Queued a manual ${channel === "whatsapp" ? "WhatsApp" : "email"} follow-up`);
}

/** Adds a lead, or updates one when an id is given. Saving clears the "check this" marks. */
export async function saveLead(id: string | null, input: Partial<LeadValues>, status: LeadStatus): Promise<Result> {
  const { full_name, ...rest } = cleanValues(input);
  if (!full_name) return { error: "Enter the person's name." };
  if (!LEAD_STATUSES.includes(status)) return { error: "Choose a status from the list." };
  const row = { ...rest, full_name, status, unclear_fields: [] };
  const db = await serverClient();
  const { data, error } = id
    ? await db.from("leads").update(row).eq("id", id).select("id")
    : await db.from("leads").insert(row).select("id");
  if (error) return { error: error.code === "23505" ? "Another lead already has this name and email." : `The lead was not saved: ${error.message}` };
  if (!data.length) return { error: "This lead no longer exists." };
  refresh();
  return {};
}

export async function deleteLead(id: string): Promise<Result> {
  const db = await serverClient();
  const { data, error } = await db.from("leads").delete().eq("id", id).select("card_path").maybeSingle();
  if (error || !data) return { error: error?.message ?? "This lead was already deleted." };
  if (data.card_path) {
    // One photo can hold several cards, so keep it while another lead uses it.
    const { count } = await db.from("leads").select("id", { count: "exact", head: true }).eq("card_path", data.card_path);
    if (count === 0) await db.storage.from("business-cards").remove([data.card_path]);
  }
  refresh();
  return {};
}
