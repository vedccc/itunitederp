"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Toast = { text: string; bad: boolean; key: number };
const EVENT = "app:toast";

export function toast(text: string, bad = false) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { text, bad, key: Date.now() } }));
}

/** A popover, so it can be raised above an open modal dialog. */
export function ToastHost() {
  const ref = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<Toast | null>(null);

  useEffect(() => {
    const show = (e: Event) => setCurrent((e as CustomEvent<Toast>).detail);
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!current || !el) return;
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
    const t = setTimeout(() => el.hidePopover(), current.bad ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [current]);

  const Icon = current?.bad ? CircleAlert : CircleCheck;
  return (
    <div
      ref={ref}
      popover="manual"
      role="status"
      className="fixed inset-auto bottom-20 left-1/2 m-0 max-w-[90vw] -translate-x-1/2 rounded-lg border border-line bg-raised px-4 py-2.5 text-[13px] text-ink shadow-2xl"
    >
      {current && (
        <span className="flex items-center gap-2">
          <Icon className={`size-4 shrink-0 ${current.bad ? "text-bad" : "text-whatsapp"}`} />
          {current.text}
        </span>
      )}
    </div>
  );
}
