"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./ui";

/** Mount to open. Rendered as a modal dialog on the right edge of the screen. */
export function Drawer({ label, onClose, className, children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={cx("drawer", className)}
      onCancel={(e) => {
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-3 top-3 z-10 grid size-7 place-items-center rounded-full text-dim hover:bg-raised hover:text-ink">
        <X className="size-4" />
      </button>
      {children}
    </dialog>
  );
}
