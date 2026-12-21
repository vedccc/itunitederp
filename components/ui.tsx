import { BriefcaseBusiness, Check, Flame, Mail, MessageCircle, Snowflake, Thermometer, type LucideProps } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { initials } from "@/lib/format";
import { STAGE_LABEL, type Channel, type Lead, type Stage, type Thread } from "@/lib/leads";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function LinkedInIcon({ className }: Pick<LucideProps, "className">) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 10v10M4 4.5v.01M10 20V10M10 14.5a4.5 4.5 0 0 1 9 0V20" />
    </svg>
  );
}

export const CHANNEL: Record<Channel, { label: string; icon: (p: Pick<LucideProps, "className">) => ReactNode; text: string; pill: string }> = {
  whatsapp: { label: "WhatsApp", icon: (p) => <MessageCircle aria-hidden {...p} />, text: "text-whatsapp", pill: "border-whatsapp/30 bg-whatsapp/10 text-whatsapp" },
  email: { label: "Email", icon: (p) => <Mail aria-hidden {...p} />, text: "text-email", pill: "border-email/30 bg-email/10 text-email" },
  linkedin: { label: "LinkedIn", icon: LinkedInIcon, text: "text-linkedin", pill: "border-linkedin/30 bg-linkedin/10 text-linkedin" },
  indeed: { label: "Indeed", icon: (p) => <BriefcaseBusiness aria-hidden {...p} />, text: "text-indeed", pill: "border-indeed/30 bg-indeed/10 text-indeed" },
};

export function Pill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4", className)}>
      {children}
    </span>
  );
}
export function ChannelPill({ channel }: { channel: Channel }) {
  const c = CHANNEL[channel];
  return <Pill className={c.pill}>{c.icon({ className: "size-3" })}{c.label}</Pill>;
}

const STAGE_STYLE: Record<Stage, string> = {
  queued: "border-line bg-raised text-dim",
  contacting: "border-email/30 bg-email/10 text-email",
  engaged: "border-reply/30 bg-reply/10 text-reply",
  nurturing: "border-indeed/30 bg-indeed/10 text-indeed",
  qualified: "border-whatsapp/30 bg-whatsapp/10 text-whatsapp",
  disqualified: "border-bad/30 bg-bad/10 text-bad",
};
export function StagePill({ stage }: { stage: Stage }) {
  return <Pill className={STAGE_STYLE[stage]}>{STAGE_LABEL[stage]}</Pill>;
}
export function HeatPill({ heat }: { heat: Lead["heat"] }) {
  if (heat === "hot") return <Pill className="border-bad/40 bg-bad/10 text-bad"><Flame className="size-3 fill-hiring text-hiring" aria-hidden />Hot</Pill>;
  if (heat === "warm") return <Pill className="border-reply/30 bg-reply/10 text-reply"><Thermometer className="size-3" aria-hidden />Warm</Pill>;
  return <Pill className="border-email/25 bg-email/5 text-dim"><Snowflake className="size-3 text-email" aria-hidden />Cold</Pill>;
}
export function HiringPill({ children = "Hiring" }: { children?: ReactNode }) {
  return <Pill className="border-hiring/40 bg-hiring/10 text-hiring"><BriefcaseBusiness className="size-3" aria-hidden />{children}</Pill>;
}

const TINTS = ["bg-[#6a4a3a]", "bg-[#4d5c40]", "bg-[#625a37]", "bg-[#6b5234]", "bg-[#3a5c51]", "bg-[#6b4642]", "bg-[#3b5a66]", "bg-[#4b4e73]", "bg-[#614a66]"];
const SIZES = { sm: "size-6 text-[9px]", md: "size-8 text-[11px]", lg: "size-12 text-base" };
export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof SIZES }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span aria-hidden className={cx("grid shrink-0 place-items-center rounded-full font-semibold text-white/90", SIZES[size], TINTS[h % TINTS.length])}>
      {initials(name)}
    </span>
  );
}

export function Panel({ className, ...rest }: ComponentProps<"section">) {
  return <section className={cx("rounded-xl border border-line bg-panel", className)} {...rest} />;
}
export function PanelHead({ icon, title, children }: { icon?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-2 border-b border-line px-4 py-2">
      {icon}
      <h2 className="font-display text-sm font-semibold">{title}</h2>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}

const BUTTON = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  ghost: "border border-line bg-rail hover:bg-raised",
  plain: "hover:bg-raised",
};
export const buttonClass = (kind: keyof typeof BUTTON = "ghost", className?: string) =>
  cx("inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50", BUTTON[kind], className);
export function Button({ kind, className, ...rest }: ComponentProps<"button"> & { kind?: keyof typeof BUTTON }) {
  return <button type="button" className={buttonClass(kind, className)} {...rest} />;
}

export function Steps({ thread }: { thread: Thread }) {
  return (
    <span className="flex items-center gap-1.5" aria-label={`${thread.done} of ${thread.total} messages sent`} role="img">
      <span className="flex gap-1">
        {Array.from({ length: thread.total }, (_, i) => (
          <span key={i} className={cx("h-1.5 w-2.5 rounded-full", i < thread.done ? "bg-brand" : "bg-line")} />
        ))}
      </span>
      <span className="text-xs tabular-nums text-dim">{thread.done}/{thread.total}</span>
    </span>
  );
}

export const scoreColor = (s: number) => (s >= 70 ? "var(--color-whatsapp)" : s >= 40 ? "var(--color-reply)" : "var(--color-faint)");
export function ScoreBar({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cx("flex items-center gap-3", className)}>
      <span className="h-1.5 min-w-10 flex-1 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full" style={{ width: `${score}%`, background: scoreColor(score) }} />
      </span>
      <span className="w-6 text-right text-[13px] font-semibold tabular-nums" style={{ color: scoreColor(score) }}>{score}</span>
    </span>
  );
}
export function ScoreRing({ score }: { score: number }) {
  const c = 2 * Math.PI * 21;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative size-12">
        <svg viewBox="0 0 48 48" className="-rotate-90" aria-hidden>
          <circle cx="24" cy="24" r="21" fill="none" stroke="var(--color-line)" strokeWidth="3.5" />
          <circle cx="24" cy="24" r="21" fill="none" stroke={scoreColor(score)} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-base font-bold tabular-nums" style={{ color: scoreColor(score) }}>{score}</span>
      </div>
      <span className="label-caps whitespace-nowrap !text-[10px]">Lead score</span>
    </div>
  );
}

export function Tile({ label, icon, value, sub, valueClass, onClick, className }: {
  label: string; icon?: ReactNode; value: ReactNode; sub?: ReactNode; valueClass?: string; onClick?: () => void; className?: string;
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2"><span className="label-caps">{label}</span>{icon}</span>
      <span className={cx("mt-2 block text-[22px] font-bold leading-7 tabular-nums", valueClass)}>{value}</span>
      {sub && <span className="mt-1 block text-xs text-dim">{sub}</span>}
    </>
  );
  const cls = cx("block rounded-xl border border-line bg-panel p-3.5 text-left", className);
  return onClick
    ? <button type="button" onClick={onClick} className={cx(cls, "transition-colors hover:border-brand/60")}>{body}</button>
    : <div className={cls}>{body}</div>;
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg border border-line bg-rail p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx("whitespace-nowrap rounded-md px-2.5 py-1 text-xs", value === o.value ? "bg-raised font-semibold text-ink" : "text-dim hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CheckDot({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={cx("grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-brand bg-brand text-on-brand" : "border-brand/70")}>
      {on && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-sm font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-[13px] text-dim">{children}</p>}
    </div>
  );
}
export const inputClass = "w-full rounded-lg border border-line bg-rail px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-brand/70 focus:outline-none";
