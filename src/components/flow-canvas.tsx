import { Bell, Check, CircleCheck, Clock, LayoutTemplate, Mail, MailOpen, Maximize, MessageCircle, Pencil, Phone, Plus, Send, Tag, TriangleAlert, Undo2, UserRoundCheck, X, ZoomIn, ZoomOut, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { allSteps, slotOf, stepProblem, STEPS, waitText, type Slot, type Step, type StepType } from "@/lib/flows";
import { STATUS_LABEL } from "@/lib/lead-fields";
import { Button, cx } from "./ui";

export const STEP_ICON: Record<StepType, { icon: LucideIcon; color: string }> = {
  whatsapp: { icon: MessageCircle, color: "text-whatsapp" }, email: { icon: Mail, color: "text-email" },
  call: { icon: Phone, color: "text-linkedin" }, task: { icon: Bell, color: "text-hiring" },
  opened: { icon: MailOpen, color: "text-reply" }, status: { icon: Tag, color: "text-indeed" }, handover: { icon: UserRoundCheck, color: "text-brand" },
};
export function StepIcon({ type, className = "size-4" }: { type: StepType; className?: string }) {
  const { icon: Icon, color } = STEP_ICON[type];
  return <Icon aria-hidden className={cx(className, "shrink-0", color)} />;
}

const Line = ({ className = "h-5" }: { className?: string }) => <span aria-hidden className={cx("w-px bg-canvas-line", className)} />;
const describe = (s: Step) =>
  s.type === "status" ? `Set to ${STATUS_LABEL[s.status!]}` : (s.subject || s.body)?.trim() || STEPS[s.type].about;

type Actions = { add: (slot: Slot, near: HTMLElement) => void; edit: (id: string) => void; remove: (id: string) => void; problems: Map<string, string> };

function StepCard({ step, first, actions }: { step: Step; first: boolean; actions: Actions }) {
  const problem = actions.problems.get(step.id);
  return (
    <div data-step={step.type} className={cx("relative w-[270px] rounded-xl border bg-panel shadow-lg shadow-black/25", problem ? "border-reply/60" : "border-line")}>
      <button type="button" onClick={() => actions.edit(step.id)} aria-label={`Edit ${STEPS[step.type].label}: ${describe(step)}`} className="block w-full rounded-xl text-left hover:bg-raised/40">
        <span className="flex h-9 items-center gap-2 border-b border-line px-3 text-xs text-dim">
          <Clock aria-hidden className="size-3.5" />
          {step.wait ? <span>Wait <b className="font-semibold text-brand">{waitText(step.wait)}</b>, then</span> : first ? "Starts at once" : "No delay"}
          <Pencil aria-hidden className="ml-auto size-3.5" />
        </span>
        <span className="flex items-center gap-3 p-3 pr-10">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-rail"><StepIcon type={step.type} /></span>
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold">{STEPS[step.type].label}</span>
            <span className={cx("flex items-center gap-1 text-xs", problem ? "text-reply" : "text-dim")}>{problem && <TriangleAlert aria-hidden className="size-3 shrink-0" />}<span className="truncate">{problem ?? describe(step)}</span></span>
          </span>
        </span>
      </button>
      <button type="button" onClick={() => actions.remove(step.id)} aria-label={`Remove ${STEPS[step.type].label}`} className="absolute bottom-4 right-2.5 grid size-7 place-items-center rounded-lg text-dim hover:bg-raised hover:text-bad"><X aria-hidden className="size-4" /></button>
    </div>
  );
}

function StepList({ steps, parent, branch, actions }: { steps: Step[]; parent: string | null; branch: "no" | "yes"; actions: Actions }) {
  const last = steps.at(-1);
  const splits = last && STEPS[last.type].branches;
  return (
    <>
      {steps.map((s, i) => (
        <div key={s.id} className="flex flex-col items-center">
          <Line className="h-4" />
          <button type="button" aria-label={`Add a step before ${STEPS[s.type].label}`} onClick={(e) => actions.add({ parent, branch, index: i }, e.currentTarget)}
            className="grid size-7 place-items-center rounded-lg border border-line bg-rail text-dim transition-colors hover:border-brand hover:text-brand"><Plus aria-hidden className="size-4" /></button>
          <Line className="h-4" />
          <StepCard step={s} first={!parent && !i} actions={actions} />
        </div>
      ))}
      {splits && <Branches step={last} labels={splits} actions={actions} />}
      {!splits && last?.type !== "handover" && (
        <div className="flex flex-col items-center">
          <Line />
          <div className="flex items-center gap-2">
            <Button kind="primary" className="!h-8 !px-3" onClick={(e) => actions.add({ parent, branch, index: steps.length }, e.currentTarget)}><Plus aria-hidden className="size-4" />Add action</Button>
            <span className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-rail px-3 text-xs text-dim"><CircleCheck aria-hidden className="size-3.5" />End</span>
          </div>
        </div>
      )}
    </>
  );
}

function Branches({ step, labels, actions }: { step: Step; labels: { no: string; yes: string }; actions: Actions }) {
  return (
    <>
      <Line />
      <div className="flex items-start">
        {(["no", "yes"] as const).map((b) => {
          const no = b === "no";
          const Icon = no ? X : Check;
          return (
            <div key={b} role="group" aria-label={labels[b]} className="relative flex min-w-[310px] flex-col items-center px-5">
              {/* The line from the split, turning down into this branch. */}
              <span aria-hidden className={cx("absolute top-0 h-8 border-t border-canvas-line", no ? "left-1/2 right-0 rounded-tl-xl border-l" : "left-0 right-[calc(50%-1px)] rounded-tr-xl border-r")} />
              <span className={cx("absolute top-0 flex -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium",
                no ? "left-[calc(50%+22px)] border-bad/50 bg-[#3a2a2b] text-bad" : "right-[calc(50%+22px)] border-whatsapp/50 bg-[#26352c] text-whatsapp")}>
                <Icon aria-hidden className="size-3" />{labels[b]}
              </span>
              <span aria-hidden className="h-8" />
              <StepList steps={step[b] ?? []} parent={step.id} branch={b} actions={actions} />
            </div>
          );
        })}
      </div>
    </>
  );
}

const MIN = 0.3;
const MAX = 1.5;

export function FlowCanvas({ steps, onAdd, onEdit, onRemove, onTemplate, onUndo, footer }: {
  steps: Step[]; onAdd: (slot: Slot, type: StepType) => void; onEdit: (id: string) => void; onRemove: (id: string) => void;
  onTemplate: () => void; onUndo?: () => void; footer?: ReactNode;
}) {
  const view = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [menu, setMenu] = useState<{ slot: Slot; top: number; left: number } | null>(null);
  const problems = new Map(allSteps(steps).flatMap((p) => { const t = stepProblem(p); return t ? [[p.step.id, t] as const] : []; }));

  const change = (by: number) => setZoom((z) => Math.min(MAX, Math.max(MIN, Math.round((z + by) * 100) / 100)));
  const centre = () => { const v = view.current; if (v) v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2; };
  const fit = () => {
    const v = view.current, c = content.current;
    if (!v || !c) return;
    const now = zoom;
    const size = c.getBoundingClientRect();
    setZoom(Math.max(MIN, Math.min(1, v.clientWidth / (size.width / now), v.clientHeight / (size.height / now))));
    v.scrollTop = 0;
  };
  useLayoutEffect(centre, [zoom]);
  // Pinch, or Ctrl and the wheel. React's own wheel listener cannot stop the page zooming.
  useEffect(() => {
    const v = view.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      change(e.deltaY < 0 ? 0.05 : -0.05);
    };
    v.addEventListener("wheel", wheel, { passive: false });
    return () => v.removeEventListener("wheel", wheel);
  }, []);
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button || (e.target as Element).closest("button, [data-step]")) return;
    const v = e.currentTarget;
    const from = { x: e.clientX + v.scrollLeft, y: e.clientY + v.scrollTop };
    const move = (m: globalThis.PointerEvent) => { v.scrollLeft = from.x - m.clientX; v.scrollTop = from.y - m.clientY; };
    const stop = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  const openMenu = (slot: Slot, near: HTMLElement) => {
    const r = near.getBoundingClientRect();
    setMenu({ slot, left: Math.max(8, Math.min(r.right + 8, window.innerWidth - 268)), top: Math.max(8, Math.min(r.top - 8, window.innerHeight - 420)) });
  };
  const tool = "grid size-8 place-items-center rounded-lg border border-line bg-panel text-dim enabled:hover:text-ink disabled:opacity-40";

  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-rail">
      <div className="absolute left-3 top-3 z-10 flex gap-1.5">
        <button type="button" aria-label="Zoom out" disabled={zoom <= MIN} onClick={() => change(-0.1)} className={tool}><ZoomOut aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= MAX} onClick={() => change(0.1)} className={tool}><ZoomIn aria-hidden className="size-4" /></button>
        <button type="button" aria-label="Fit the whole flow" onClick={fit} className={tool}><Maximize aria-hidden className="size-4" /></button>
      </div>
      <div className="absolute right-3 top-3 z-10"><button type="button" aria-label="Undo" title="Undo" disabled={!onUndo} onClick={onUndo} className={tool}><Undo2 aria-hidden className="size-4" /></button></div>

      <div ref={view} onPointerDown={drag} tabIndex={-1} className="chat-dots h-[calc(100dvh-250px)] min-h-[420px] cursor-grab overflow-auto active:cursor-grabbing">
        <div ref={content} style={{ zoom }} className="mx-auto flex w-max flex-col items-center px-10 pb-16 pt-14">
          <p className="flex items-center gap-2 text-[13px] font-semibold"><Send aria-hidden className="size-4 text-brand" />Flow start</p>
          {steps.length ? <StepList steps={steps} parent={null} branch="no" actions={{ add: openMenu, edit: onEdit, remove: onRemove, problems }} /> : (
            <div className="mt-4 flex items-center gap-3 text-[13px] text-dim">
              <Button kind="primary" onClick={(e) => openMenu({ parent: null, branch: "no", index: 0 }, e.currentTarget)}><Plus aria-hidden className="size-4" />Add action</Button>or
              <Button onClick={onTemplate}><LayoutTemplate aria-hidden className="size-4" />Use a template</Button>
            </div>
          )}
        </div>
      </div>
      {footer}
      {menu && <StepMenu key={`${menu.top}-${menu.left}`} {...menu} middle={menu.slot.index < slotOf(steps, menu.slot).length} onClose={() => setMenu(null)} onPick={(t) => { setMenu(null); onAdd(menu.slot, t); }} />}
    </div>
  );
}

function StepMenu({ top, left, middle, onPick, onClose }: { top: number; left: number; middle: boolean; onPick: (t: StepType) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.matches(":popover-open")) el.showPopover();
    el.querySelector("button")?.focus();
  }, []);
  return (
    // A popover closes by itself on Esc or a click elsewhere.
    <div ref={ref} popover="auto" aria-label="Choose an action" onToggle={(e) => e.newState === "closed" && onClose()} style={{ top, left }} className="fixed inset-auto m-0 w-[260px] rounded-xl border border-line bg-panel p-1.5 text-ink shadow-2xl">
      {(["Contact", "Checks and actions"] as const).map((group) => (
        <div key={group} role="group" aria-label={group}>
          <p className="px-2.5 pb-1 pt-2 text-[11px] text-dim">{group}</p>
          {(Object.keys(STEPS) as StepType[]).filter((t) => STEPS[t].group === group).map((t) => {
            const off = t === "handover" && middle;
            return (
              <button key={t} type="button" disabled={off} onClick={() => onPick(t)} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left enabled:hover:bg-raised disabled:opacity-45">
                <StepIcon type={t} />
                <span><span className="block text-[13px] font-medium">{STEPS[t].label}</span><span className="block text-[11px] text-dim">{off ? "Only at the end of a branch" : STEPS[t].about}</span></span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
