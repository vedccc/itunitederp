import type { Tables, TablesInsert } from "./database.types";
import type { Step, TaskKind } from "./flows";
import type { Result } from "./actions";
import { db, SUPABASE_KEY, SUPABASE_URL } from "./supabase";
import { forgetData, refresh } from "./use-data";

const LEAD = "id, full_name, company, job_title, city, industry, phone, email" as const;
const TASK = `
  id, kind, subject, body, created_at, sending_at, send_error, retry_at,
  person:flow_people!inner (id, on_yes, last_sent, flow:flows!inner (id, name, status), lead:leads!inner (${LEAD}))
` as const;
export type FlowLead = Pick<Tables<"leads">, "id" | "full_name" | "company" | "job_title" | "city" | "industry" | "phone" | "email">;
export type FlowStatus = "draft" | "running" | "paused";

const ms = (s: string) => Date.parse(s);
const fail = (what: string, error: { message: string } | null) => {
  if (error) throw new Error(`Could not load ${what}: ${error.message}`);
};

async function loadTasks(flowId?: string) {
  let q = db.from("flow_tasks").select(TASK).eq("status", "due").order("created_at").limit(500);
  if (flowId) q = q.eq("person.flow_id", flowId);
  const { data, error } = await q;
  fail("the to-do list", error);
  return data!.map((t) => ({
    id: t.id, kind: t.kind as TaskKind, subject: t.subject, body: t.body, at: ms(t.created_at),
    // Emails send by themselves. These say where the sender is with this one.
    sending: t.sending_at !== null, sendError: t.send_error, retryAt: t.retry_at === null ? null : t.retry_at === "infinity" ? Infinity : ms(t.retry_at),
    personId: t.person.id, canReply: t.person.on_yes !== null, lastSent: t.person.last_sent as TaskKind | null,
    flow: { id: t.person.flow.id, name: t.person.flow.name, paused: t.person.flow.status === "paused" }, lead: t.person.lead as FlowLead,
  }));
}
export type FlowTask = Awaited<ReturnType<typeof loadTasks>>[number];

export async function getFlows() {
  const now = Date.now();
  const [flows, tasks, sent, checked] = await Promise.all([
    db.from("flows").select("id, name, steps, status, created_at, people:flow_people (status, outcome, replied_at)").order("created_at", { ascending: false }),
    loadTasks(),
    db.from("sent_emails").select("id, kind, to_email, to_name, subject, body, flow_id, flow_name, sent_at, bounced_at, bounce_reason, lead:leads (full_name)")
      .order("sent_at", { ascending: false }).limit(500),
    db.from("mailbox_checks").select("checked_at").maybeSingle(),
  ]);
  fail("campaigns", flows.error);
  fail("sent emails", sent.error);
  return {
    now, tasks,
    // When the mailbox was last read for bounce notices; null if never.
    bounceCheck: checked.data ? ms(checked.data.checked_at) : null,
    sent: sent.data!.map((e) => ({
      id: e.id, test: e.kind === "test", to: e.to_email, toName: e.to_name, subject: e.subject, at: ms(e.sent_at),
      // Null for test emails sent before the text was kept.
      body: e.body,
      flow: e.flow_id ? { id: e.flow_id, name: e.flow_name ?? "" } : e.flow_name ? { id: null, name: e.flow_name } : null,
      // For a test, the lead whose details filled it in.
      as: e.lead?.full_name ?? null,
      bounced: e.bounced_at ? { at: ms(e.bounced_at), reason: e.bounce_reason } : null,
    })),
    flows: flows.data!.map((f) => ({
      id: f.id, name: f.name, steps: f.steps as unknown as Step[], status: f.status as FlowStatus, createdAt: ms(f.created_at),
      people: f.people.length, active: f.people.filter((p) => p.status === "waiting" || p.status === "due").length,
      due: f.people.filter((p) => p.status === "due").length, replied: f.people.filter((p) => p.replied_at).length,
      sales: f.people.filter((p) => p.outcome === "handed_over").length,
    })),
  };
}
export type FlowCard = Awaited<ReturnType<typeof getFlows>>["flows"][number];
export type SentEmail = Awaited<ReturnType<typeof getFlows>>["sent"][number];

/** Sends an email step, filled in for a lead, to a teammate's address so they can check it. */
export async function sendTestEmail(input: { to: string; subject: string; body: string; lead: string | null; flow: string }): Promise<Result> {
  const { data } = await db.auth.getSession();
  if (!data.session) return { error: "Your session has ended. Sign in again." };
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/send-test-email`, {
      method: "POST", body: JSON.stringify(input),
      headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    });
    const answer = await response.json().catch(() => null) as { sent?: boolean; error?: string } | null;
    if (answer?.sent) { refresh(); return {}; }
    return { error: answer?.error ?? "The test could not be sent. Try again in a minute." };
  } catch {
    return { error: "The mail sender could not be reached. Check your connection and try again." };
  }
}

export async function getFlow(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const now = Date.now();
  const [flow, people, leads, tasks] = await Promise.all([
    db.from("flows").select("*").eq("id", id).maybeSingle(),
    db.from("flow_people").select(`id, status, outcome, steps, on_yes, last_sent, due_at, replied_at, created_at, lead:leads!inner (${LEAD})`)
      .eq("flow_id", id).order("created_at", { ascending: false }).limit(1000),
    db.from("leads").select(LEAD).order("created_at", { ascending: false }).limit(1000),
    loadTasks(id),
  ]);
  fail("the campaign", flow.error);
  fail("the people in this campaign", people.error);
  fail("leads", leads.error);
  if (!flow.data) return null;
  const f = flow.data;
  return {
    now, tasks, leads: leads.data as FlowLead[],
    flow: { id: f.id, name: f.name, steps: f.steps as unknown as Step[], version: f.version, status: f.status as FlowStatus },
    people: people.data!.map((p) => ({
      id: p.id, status: p.status as "waiting" | "due" | "finished" | "stopped", handedOver: p.outcome === "handed_over",
      next: (p.steps as unknown as Step[])[0] as Step | undefined, canReply: p.on_yes !== null && p.status !== "stopped",
      lastSent: p.last_sent as TaskKind | null, dueAt: ms(p.due_at), repliedAt: p.replied_at ? ms(p.replied_at) : null,
      addedAt: ms(p.created_at), lead: p.lead as FlowLead,
    })),
  };
}
export type FlowData = NonNullable<Awaited<ReturnType<typeof getFlow>>>;
export type FlowPerson = FlowData["people"][number];

// ---------------------------------------------------------------- changes

const toJson = (steps: Step[]) => steps as unknown as TablesInsert<"flows">["steps"];

export async function createFlow(name: string, steps: Step[]): Promise<Result & { id?: string }> {
  const { data, error } = await db.from("flows").insert({ name, steps: toJson(steps) }).select("id").single();
  return error ? { error: `The campaign was not created: ${error.message}` } : { id: data.id };
}

/** Saves over `version` only. `conflict` means someone else saved in between. */
export async function saveFlow(id: string, version: number, name: string, steps: Step[]): Promise<Result & { conflict?: boolean }> {
  const { data, error } = await db.from("flows")
    .update({ name: name.trim(), steps: toJson(steps), version: version + 1, updated_at: new Date().toISOString() })
    .eq("id", id).eq("version", version).select("id");
  if (error) return { error: error.message };
  return data.length ? {} : { error: "Someone else changed this campaign.", conflict: true };
}

export async function deleteFlow(id: string): Promise<Result> {
  const { error } = await db.from("flows").delete().eq("id", id);
  if (error) return { error: `The campaign was not deleted: ${error.message}` };
  // Otherwise the list would show it again until the fresh one has loaded.
  forgetData();
  return {};
}

const done = async (error: { message: string } | null): Promise<Result> => {
  await refresh();
  return error ? { error: `${error.message}.` } : {};
};
export async function addPeople(flow: string, leadIds: string[]): Promise<Result & { added?: number }> {
  const { data, error } = await db.rpc("start_flow", { flow, lead_ids: leadIds });
  return { ...(await done(error)), added: data ?? 0 };
}
export const pauseFlow = async (flow: string, pause: boolean) => done((await db.rpc("pause_flow", { flow, pause })).error);
export const closeTask = async (task: string, result: "done" | "skipped" | "answered") => done((await db.rpc("close_flow_task", { task, result })).error);
export const retryEmail = async (task: string) => done((await db.rpc("retry_email", { task })).error);
export const markReplied = async (person: string) => done((await db.rpc("flow_reply", { person })).error);
export const stopPerson = async (person: string) => done((await db.rpc("stop_flow_person", { person })).error);
