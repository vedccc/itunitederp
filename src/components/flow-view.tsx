import { ArrowLeft, Pause, Play, Reply, Rocket, Trash2, UserPlus } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Link, useNavigate } from "react-router";
import type { Result } from "@/lib/actions";
import { addPeople, deleteFlow, markReplied, pauseFlow, saveFlow, stopPerson, type FlowData, type FlowPerson } from "@/lib/flow-data";
import { allSteps, changeStep, insertStep, newStep, removeStep, stepProblem, STEPS, TEMPLATES, type Slot, type Step, type StepType } from "@/lib/flows";
import { ago, plural, until } from "@/lib/format";
import { Drawer } from "./drawer";
import { FlowCanvas } from "./flow-canvas";
import { FlowStatusPill, TemplateChoice } from "./flow-list";
import { FlowPeopleDrawer } from "./flow-people-drawer";
import { FlowStepDrawer } from "./flow-step-drawer";
import { FlowTasks } from "./flow-tasks";
import { LiveRefresh } from "./live-refresh";
import { toast } from "./toast";
import { Avatar, Button, Empty, Panel, Pill, Segmented } from "./ui";

type Doc = { name: string; steps: Step[]; version: number };
type History = { steps: Step[]; key: string }[];

/** The flow being edited. Changes save by themselves shortly after you stop. */
function useFlowDoc(flow: FlowData["flow"]) {
  const [doc, setDoc] = useState<Doc>({ name: flow.name, steps: flow.steps, version: flow.version });
  const [history, setHistory] = useState<History>([]);
  const [state, setState] = useState<"saved" | "dirty" | "saving" | "failed" | "conflict">("saved");
  const latest = useRef({ doc, state });
  const inFlight = useRef<Promise<number> | null>(null);

  // Take over a newer version from the server, unless there are changes here.
  if (state === "saved" && flow.version > doc.version) {
    setDoc({ name: flow.name, steps: flow.steps, version: flow.version });
    setHistory([]);
  }
  useEffect(() => { latest.current = { doc, state }; });

  useEffect(() => {
    if (state !== "dirty" || !doc.name.trim()) return;
    const timer = setTimeout(() => {
      setState("saving");
      const sent = doc;
      const run = saveFlow(flow.id, sent.version, sent.name, sent.steps);
      inFlight.current = run.then((r) => (r.error ? sent.version : sent.version + 1));
      void run.then(({ error, conflict }) => {
        inFlight.current = null;
        if (error) return setState(conflict ? "conflict" : "failed");
        const now = latest.current.doc;
        setDoc((d) => ({ ...d, version: sent.version + 1 }));
        setState(now.steps === sent.steps && now.name === sent.name ? "saved" : "dirty");
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [doc, state, flow.id]);

  // Leaving the page within that moment must not lose the last change.
  useEffect(() => () => {
    const { doc: d, state: s } = latest.current;
    if (s === "saved" || s === "conflict" || !d.name.trim()) return;
    void (inFlight.current ?? Promise.resolve(d.version)).then((v) => saveFlow(flow.id, v, d.name, d.steps));
  }, [flow.id]);
  useEffect(() => {
    if (state === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  const touch = () => setState((s) => (s === "conflict" || s === "saving" ? s : "dirty"));
  return {
    doc, state, canUndo: history.length > 0,
    /** Changes with the same key, such as typing in one step, undo together. */
    edit: (steps: Step[], key: string) => {
      setHistory((h) => (h.at(-1)?.key === key ? h : [...h.slice(-49), { steps: doc.steps, key }]));
      setDoc((d) => ({ ...d, steps }));
      touch();
    },
    undo: () => {
      const last = history.at(-1);
      if (!last) return;
      setHistory((h) => h.slice(0, -1));
      setDoc((d) => ({ ...d, steps: last.steps }));
      touch();
    },
    rename: (name: string) => { setDoc((d) => ({ ...d, name })); touch(); },
    retry: () => setState("dirty"),
  };
}

const SAVE_TEXT = { saved: "Saved", dirty: "Saving…", saving: "Saving…" };

export function FlowView({ data }: { data: FlowData }) {
  const { flow, people, leads, tasks, now } = data;
  const { doc, state, canUndo, edit, undo, rename, retry } = useFlowDoc(flow);
  const [tab, setTab] = useState<"design" | "people" | "todo">("design");
  const [open, setOpen] = useState<{ id: string; key: string } | null>(null);
  const [panel, setPanel] = useState<"people" | "template" | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pending, start] = useTransition();
  const navigate = useNavigate();

  const placed = allSteps(doc.steps);
  const current = open && placed.find((p) => p.step.id === open.id);
  const problems = placed.filter((p) => stepProblem(p)).length;
  const saving = state !== "saved";
  const run = (action: () => Promise<Result>, done: string, after?: () => void) => start(async () => {
    const { error } = await action();
    toast(error ?? done, !!error);
    if (!error) after?.();
  });

  const edited = (id: string) => ({ id, key: crypto.randomUUID() });
  const add = (slot: Slot, type: StepType) => {
    const quick = type === "status" || type === "handover" || type === "task" || (!slot.parent && !slot.index);
    const step = newStep(type, quick || slot.branch === "yes" ? 0 : 24);
    const next = edited(step.id);
    edit(insertStep(doc.steps, slot, step), next.key);
    if (type !== "handover") setOpen(next);
  };
  const remove = (id: string) => {
    const step = placed.find((p) => p.step.id === id)!.step;
    edit(removeStep(doc.steps, id), crypto.randomUUID());
    setOpen(null);
    toast(step.yes?.length ? `Step removed with its “${STEPS[step.type].branches!.yes}” branch. Undo brings it back.` : "Step removed. Undo brings it back.");
  };
  const choosePeople = () => {
    if (!placed.length) return toast("Add a step to the flow first.", true);
    if (problems) { setTab("design"); return toast(`${plural(problems, "step")} still need${problems === 1 ? "s" : ""} your attention.`, true); }
    setPanel("people");
  };

  return (
    <div className="space-y-4">
      <LiveRefresh table="flow_people" />
      <header className="flex flex-wrap items-center gap-3">
        <Link to="/campaigns/email" aria-label="All email campaigns" className="grid size-7 shrink-0 place-items-center rounded-lg hover:bg-raised"><ArrowLeft aria-hidden className="size-4" /></Link>
        <div className="min-w-48 flex-1">
          <h1 className="sr-only">{doc.name}</h1>
          <input aria-label="Campaign name" value={doc.name} maxLength={120} onChange={(e) => rename(e.target.value)} onBlur={() => !doc.name.trim() && rename(flow.name)}
            className="-ml-2 w-full max-w-md truncate rounded-lg border border-transparent bg-transparent px-2 py-0.5 font-display text-xl font-bold hover:border-line focus:border-brand/70 focus:outline-none" />
          <div className="mt-1 flex items-center gap-2.5 text-xs text-dim">
            <FlowStatusPill status={flow.status} />
            <span role="status">{state === "failed" ? <span className="text-bad">Not saved. <button type="button" onClick={retry} className="underline">Try again</button></span>
              : state === "conflict" ? <span className="text-bad">Someone else changed this campaign. <button type="button" onClick={() => window.location.reload()} className="underline">Load their version</button></span> : SAVE_TEXT[state]}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {deleting ? <span className="flex items-center gap-2 text-[13px]">{people.length ? `Delete this campaign and its history for ${plural(people.length, "person", "people")}?` : "Delete this campaign?"}
            <Button disabled={pending} className="!text-bad" onClick={() => run(() => deleteFlow(flow.id), "Campaign deleted", () => void navigate("/campaigns/email"))}>Delete</Button><Button kind="plain" onClick={() => setDeleting(false)}>Keep</Button></span> : <>
            <Button kind="plain" aria-label="Delete campaign" title="Delete campaign" className="!px-2.5" onClick={() => setDeleting(true)}><Trash2 aria-hidden className="size-4" /></Button>
            {flow.status !== "draft" && <Button disabled={pending} onClick={() => run(() => pauseFlow(flow.id, flow.status === "running"), flow.status === "running" ? "Campaign paused. Nobody moves on until you resume it." : "Campaign resumed. Waits go on where they stopped.")}>
              {flow.status === "running" ? <><Pause aria-hidden className="size-3.5" />Pause</> : <><Play aria-hidden className="size-3.5" />Resume</>}</Button>}
            <Button kind="primary" onClick={choosePeople}>{flow.status === "draft" ? <><Rocket aria-hidden className="size-3.5" />Launch campaign</> : <><UserPlus aria-hidden className="size-3.5" />Add people</>}</Button>
          </>}
        </div>
      </header>

      <div className="flex"><Segmented label="Campaign sections" value={tab} onChange={setTab} options={[{ value: "design", label: "Flow" }, { value: "people", label: `People (${people.length})` }, { value: "todo", label: `To do (${tasks.length})` }]} /></div>

      {tab === "design" && <FlowCanvas steps={doc.steps} onAdd={add} onEdit={(id) => setOpen(edited(id))} onRemove={remove} onTemplate={() => setPanel("template")} onUndo={canUndo ? undo : undefined}
        footer={people.length > 0 && <p className="border-t border-line px-4 py-2 text-xs text-dim">Changes apply to people you add from now on. Those already in the campaign keep the steps they started with.</p>} />}
      {tab === "people" && <PeopleTable people={people} now={now} paused={flow.status === "paused"} pending={pending} run={run} />}
      {tab === "todo" && (flow.status === "paused" ? <div className="rounded-xl border border-dashed border-line"><Empty title="This campaign is paused">Resume it to see what is due.</Empty></div> : <FlowTasks tasks={tasks} now={now} />)}

      {current && <FlowStepDrawer key={current.step.id} flowId={flow.id} placed={current} leads={leads} onClose={() => setOpen(null)} onRemove={() => remove(current.step.id)} onChange={(c) => edit(changeStep(doc.steps, current.step.id, c), open.key)} />}
      {panel === "people" && <FlowPeopleDrawer leads={leads} inFlow={new Set(people.map((p) => p.lead.id))} steps={placed} starting={flow.status === "draft"} busy={pending || saving} onClose={() => setPanel(null)}
        onAdd={(ids) => run(() => addPeople(flow.id, ids), flow.status === "draft" ? "Campaign launched" : `${plural(ids.length, "person", "people")} added`, () => { setPanel(null); setTab("todo"); })} />}
      {panel === "template" && <TemplateDrawer onClose={() => setPanel(null)} onPick={(steps) => { edit(steps, crypto.randomUUID()); setPanel(null); }} />}
    </div>
  );
}

function TemplateDrawer({ onPick, onClose }: { onPick: (s: Step[]) => void; onClose: () => void }) {
  const choices = TEMPLATES.slice(1);
  const [name, setName] = useState(choices[0].name);
  return (
    <Drawer label="Use a template" onClose={onClose} className="w-[440px]">
      <div className="border-b border-line px-5 py-4 pr-12"><h2 className="font-display text-base font-semibold">Use a template</h2><p className="mt-0.5 text-[13px] text-dim">You can change every step afterwards.</p></div>
      <div className="flex-1 overflow-y-auto p-5"><TemplateChoice value={name} onChange={setName} templates={choices} /></div>
      <footer className="flex justify-end gap-2 border-t border-line px-5 py-3"><Button kind="plain" onClick={onClose}>Cancel</Button><Button kind="primary" onClick={() => onPick(choices.find((t) => t.name === name)!.steps())}>Use template</Button></footer>
    </Drawer>
  );
}

function where(p: FlowPerson, now: number, paused: boolean) {
  if (p.status === "stopped") return "Stopped";
  if (p.handedOver) return "With sales";
  if (p.status === "finished") return p.repliedAt ? "Finished" : "Finished, no reply";
  const label = p.next ? STEPS[p.next.type].label : "";
  if (paused) return `Paused before: ${label}`;
  return p.status === "due" ? `To do: ${label}` : `${label} ${until(p.dueAt, now)}`;
}

function PeopleTable({ people, now, paused, pending, run }: { people: FlowPerson[]; now: number; paused: boolean; pending: boolean; run: (a: () => Promise<Result>, done: string) => void }) {
  if (!people.length) return <div className="rounded-xl border border-dashed border-line"><Empty title="Nobody is in this campaign yet">Launch the campaign to choose people from your leads.</Empty></div>;
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-[13px]">
        <thead><tr className="border-b border-line text-xs text-dim">{["Person", "Now", "Reply", "Added"].map((h) => <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>)}<th className="px-4"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {people.map((p) => {
            const first = p.lead.full_name.split(" ")[0];
            const active = p.status === "waiting" || p.status === "due";
            return (
              <tr key={p.id} className="border-b border-line last:border-0">
                <td className="px-4 py-2.5"><span className="flex items-center gap-2.5"><Avatar name={p.lead.full_name} /><span><span className="block font-semibold">{p.lead.full_name}</span><span className="block text-xs text-dim">{p.lead.company ?? "No company"}</span></span></span></td>
                <td className="px-4 py-2.5"><span className={p.status === "due" && !paused ? "font-medium text-brand" : active ? "" : "text-dim"}>{where(p, now, paused)}</span></td>
                <td className="px-4 py-2.5">{p.repliedAt ? <Pill className="border-reply/30 bg-reply/10 text-reply">Replied {ago(p.repliedAt, now)}</Pill> : <span className="text-faint">Not yet</span>}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-dim">{ago(p.addedAt, now)}</td>
                <td className="px-4 py-2.5"><span className="flex justify-end gap-2">
                  {p.canReply && <Button className="!h-8 !px-3" disabled={pending} onClick={() => run(() => markReplied(p.id), `${first} moved to the replied branch`)}><Reply aria-hidden className="size-3.5" />They replied</Button>}
                  {active && <Button kind="plain" className="!h-8 !px-3" disabled={pending} onClick={() => run(() => stopPerson(p.id), `${first} was taken out of the campaign`)}>Stop</Button>}
                </span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
