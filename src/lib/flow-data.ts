import type { Tables, TablesInsert } from "./database.types";
import type { Step, TaskKind } from "./flows";
import type { Result } from "./actions";
import { db } from "./supabase";
import { forgetData, refresh } from "./use-data";

const LEAD = "id, full_name, company, job_title, city, industry, phone, email" as const;
const TASK = `
  id, kind, subject, body, created_at,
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
    personId: t.person.id, canReply: t.person.on_yes !== null, lastSent: t.person.last_sent as TaskKind | null,
    flow: { id: t.person.flow.id, name: t.person.flow.name, paused: t.person.flow.status === "paused" }, lead: t.person.lead as FlowLead,
  }));
}
export type FlowTask = Awaited<ReturnType<typeof loadTasks>>[number];

export async function getFlows() {
  const now = Date.now();
  const [flows, tasks] = await Promise.all([
    db.from("flows").select("id, name, steps, status, created_at, people:flow_people (status, outcome, replied_at)").order("created_at", { ascending: false }),
    loadTasks(),
  ]);
  fail("campaigns", flows.error);
  return {
    now, tasks,
    flows: flows.data!.map((f) => ({
      id: f.id, name: f.name, steps: f.steps as unknown as Step[], status: f.status as FlowStatus, createdAt: ms(f.created_at),
      people: f.people.length, active: f.people.filter((p) => p.status === "waiting" || p.status === "due").length,
      due: f.people.filter((p) => p.status === "due").length, replied: f.people.filter((p) => p.replied_at).length,
      sales: f.people.filter((p) => p.outcome === "handed_over").length,
    })),
  };
}
export type FlowCard = Awaited<ReturnType<typeof getFlows>>["flows"][number];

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
export const markReplied = async (person: string) => done((await db.rpc("flow_reply", { person })).error);
export const stopPerson = async (person: string) => done((await db.rpc("stop_flow_person", { person })).error);
