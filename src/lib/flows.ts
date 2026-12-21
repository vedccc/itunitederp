import { LEAD_STATUSES, type LeadStatus } from "./lead-fields";

// A flow is a list of steps. A step that splits holds the lists `no` and `yes`
// and is always the last of its list. The database reads the same shape.

export type TaskKind = "whatsapp" | "email" | "call" | "task";
export type StepType = TaskKind | "opened" | "status" | "handover";
export type Step = {
  id: string; type: StepType;
  /** Hours to wait before this step. */
  wait: number;
  subject?: string; body?: string; status?: LeadStatus; no?: Step[]; yes?: Step[];
};
/** A place where a step can be added. */
export type Slot = { parent: string | null; branch: "no" | "yes"; index: number };

export const STEPS: Record<StepType, { label: string; about: string; group: "Contact" | "Checks and actions"; branches?: { no: string; yes: string } }> = {
  whatsapp: { label: "WhatsApp message", about: "Send a WhatsApp message", group: "Contact", branches: { no: "No reply yet", yes: "Replied" } },
  email: { label: "Email", about: "Send an email", group: "Contact", branches: { no: "No reply yet", yes: "Replied" } },
  call: { label: "Phone call", about: "Put a call on the to-do list", group: "Contact", branches: { no: "No answer", yes: "Answered" } },
  task: { label: "Reminder", about: "Put any task on the to-do list", group: "Contact" },
  opened: { label: "If email opened", about: "Check if the last email was opened", group: "Checks and actions", branches: { no: "Not opened", yes: "Opened" } },
  status: { label: "Change lead status", about: "Update the lead on the Leads page", group: "Checks and actions" },
  handover: { label: "Hand to sales", about: "End the flow and pass the lead on", group: "Checks and actions" },
};
export const hasMessage = (t: StepType) => t === "whatsapp" || t === "email" || t === "call" || t === "task";

export function newStep(type: StepType, wait: number): Step {
  return {
    id: crypto.randomUUID(), type, wait,
    ...(hasMessage(type) && { body: "" }), ...(type === "email" && { subject: "" }), ...(type === "status" && { status: "contacted" as const }),
    ...(STEPS[type].branches && { no: [], yes: [] }),
  };
}

export const waitText = (hours: number) =>
  hours % 24 === 0 ? `${hours / 24} day${hours === 24 ? "" : "s"}` : `${hours} hour${hours === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- editing

function mapLists(list: Step[], parent: string | null, branch: "no" | "yes", fn: (l: Step[], parent: string | null, branch: "no" | "yes") => Step[]): Step[] {
  return fn(list, parent, branch).map((s) => (s.no || s.yes
    ? { ...s, no: mapLists(s.no ?? [], s.id, "no", fn), yes: mapLists(s.yes ?? [], s.id, "yes", fn) } : s));
}

/** Adds a step. When the new step splits, whatever followed goes on under "no". */
export function insertStep(steps: Step[], slot: Slot, step: Step): Step[] {
  return mapLists(steps, null, "no", (list, parent, branch) => {
    // The new step's own lists pass through here too, so make sure this is the target.
    if (parent !== slot.parent || branch !== slot.branch || list.includes(step)) return list;
    const after = list.slice(slot.index);
    return [...list.slice(0, slot.index), ...(step.no ? [{ ...step, no: after }] : [step, ...after])];
  });
}
/** Removes a step. What followed under "no" moves up; its "yes" branch goes with it. */
export function removeStep(steps: Step[], id: string): Step[] {
  return mapLists(steps, null, "no", (list) => list.flatMap((s) => (s.id === id ? s.no ?? [] : [s])));
}
export function changeStep(steps: Step[], id: string, change: Partial<Step>): Step[] {
  return mapLists(steps, null, "no", (list) => list.map((s) => (s.id === id ? { ...s, ...change } : s)));
}

export type Placed = { step: Step; path: string[]; afterEmail: boolean };
/** Every step, main path first, with the branches taken to reach it. */
export function allSteps(steps: Step[], path: string[] = [], afterEmail = false): Placed[] {
  let seenEmail = afterEmail;
  return steps.flatMap((step) => {
    const here = { step, path, afterEmail: seenEmail };
    seenEmail ||= step.type === "email";
    const b = STEPS[step.type].branches;
    if (!b) return [here];
    return [here, ...allSteps(step.no ?? [], path, seenEmail), ...allSteps(step.yes ?? [], [...path, b.yes], seenEmail)];
  });
}
export const slotOf = (steps: Step[], slot: Slot): Step[] => {
  if (!slot.parent) return steps;
  return allSteps(steps).find((p) => p.step.id === slot.parent)?.step[slot.branch] ?? [];
};

// ---------------------------------------------------------------- messages

export type Person = { full_name: string; company: string | null; job_title: string | null; city: string | null; industry: string | null; phone: string | null; email: string | null };
/** Keep the stand-ins in step with private.flow_text in the database. */
export const FIELDS: { key: string; label: string; from: (p: Person) => string | null | undefined; standIn: string }[] = [
  { key: "first", label: "First name", from: (p) => p.full_name.trim().split(" ")[0], standIn: "" },
  { key: "name", label: "Full name", from: (p) => p.full_name.trim(), standIn: "" },
  { key: "company", label: "Company", from: (p) => p.company?.trim(), standIn: "your company" },
  { key: "title", label: "Job title", from: (p) => p.job_title?.trim(), standIn: "your role" },
  { key: "city", label: "City", from: (p) => p.city?.trim(), standIn: "your city" },
  { key: "industry", label: "Industry", from: (p) => p.industry?.trim(), standIn: "your industry" },
];
/** Splits a message into plain text and filled-in details. */
export function fillIn(text: string, person: Person): { text: string; field?: string; missing?: boolean }[] {
  return text.split(/(\{\w+\})/).filter(Boolean).map((part) => {
    const field = FIELDS.find((f) => part === `{${f.key}}`);
    if (!field) return { text: part };
    const value = field.from(person);
    return { text: value || field.standIn, field: field.label, missing: !value };
  });
}

/** What stops this step from working, in words. */
export function stepProblem({ step, afterEmail }: Placed): string | null {
  if (step.type === "email" && !step.subject?.trim()) return "Add a subject";
  if (hasMessage(step.type) && step.type !== "call" && !step.body?.trim()) return step.type === "task" ? "Say what to do" : "Write the message";
  const unknown = `${step.subject ?? ""} ${step.body ?? ""}`.match(/\{\w+\}/g)?.find((m) => !FIELDS.some((f) => m === `{${f.key}}`));
  if (unknown) return `${unknown} is not a lead detail`;
  if (step.type === "opened" && !afterEmail) return "Put this after an email";
  if (step.type === "status" && !LEAD_STATUSES.includes(step.status!)) return "Choose a status";
  return null;
}
/** Details this person lacks for the messages in the flow. */
export function missingFor(steps: Placed[], p: Person): string[] {
  const kinds = new Set(steps.map((s) => s.step.type));
  const text = steps.map((s) => `${s.step.subject ?? ""} ${s.step.body ?? ""}`).join(" ");
  return [
    ...(kinds.has("whatsapp") && !whatsappNumber(p.phone) ? [p.phone ? "country code" : "phone number"] : []),
    ...(kinds.has("call") && !kinds.has("whatsapp") && !p.phone ? ["phone number"] : []),
    ...(kinds.has("email") && !p.email ? ["email"] : []),
    ...FIELDS.filter((f) => text.includes(`{${f.key}}`) && !f.from(p)).map((f) => f.label.toLowerCase()),
  ];
}
/** Digits for a wa.me link. Null without a country code, which could reach a stranger. */
export function whatsappNumber(phone: string | null): string | null {
  const m = phone?.trim().match(/^(?:\+|00)(.+)$/);
  // "+44 (0)20" means the zero is dropped when dialling from abroad.
  const digits = m?.[1].replace(/\(0\)/, "").replace(/\D/g, "") ?? "";
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

// ---------------------------------------------------------------- templates

const step = (type: StepType, wait: number, rest: Partial<Step> = {}): Step => ({ ...newStep(type, wait), ...rest });
const toSales = () => [step("status", 0, { status: "qualified" }), step("handover", 0)];

const intro = {
  subject: "Developers for {company}",
  body: "Hi {first},\n\nI'm reaching out from IT United. We provide dedicated developers who work in your time zone and with your tools.\n\nWould a 15-minute call this week make sense?",
};
const lastNote = () => step("email", 96, {
  subject: "Should I close this?",
  body: "Hi {first},\n\nI haven't heard back, so this is my last note. If you need developers later on, just reply to this email.",
  yes: toSales(),
});

export const TEMPLATES: { name: string; about: string; steps: () => Step[] }[] = [
  { name: "Blank flow", about: "Start with an empty canvas.", steps: () => [] },
  {
    name: "Three emails", about: "An introduction and two follow-ups. Replies go to sales.",
    steps: () => [step("email", 0, {
      ...intro, yes: toSales(),
      no: [step("status", 0, { status: "contacted" }), step("email", 72, {
        subject: "Re: Developers for {company}",
        body: "Hi {first},\n\nFollowing up on my note below. If you have open engineering roles, we can cover them while you hire.\n\nIs that worth a short conversation?",
        yes: toSales(), no: [lastNote()],
      })],
    })],
  },
  {
    name: "Email, then WhatsApp and a call", about: "Email first. No reply: WhatsApp, then a phone call.",
    steps: () => [step("email", 0, {
      ...intro, yes: toSales(),
      no: [step("status", 0, { status: "contacted" }), step("whatsapp", 48, {
        body: "Hi {first}, this is IT United. I emailed you earlier this week about developers for {company}. Is that worth a quick chat?",
        yes: toSales(),
        no: [step("call", 48, {
          body: "Introduce IT United. Ask {first} whether {company} is adding developers this quarter.",
          yes: [step("task", 0, { body: "Write down what {first} said in the lead's notes." })], no: [lastNote()],
        })],
      })],
    })],
  },
];
