"use client";

import { CircleAlert, CircleCheck, IdCard, LoaderCircle, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useRef, useState, type DragEvent } from "react";
import { plural } from "@/lib/format";
import type { CardResult } from "@/lib/lead-fields";
import { Drawer } from "./drawer";
import { Button, cx } from "./ui";

type Item = { id: number; file: File; state: "waiting" | "reading" | "done"; result?: CardResult };
const AT_ONCE = 3;
const MAX_EDGE = 2000;
const failed = (error: string): CardResult => ({ created: [], duplicates: [], error });

/** Phone photos are often 10 MB. This keeps the text sharp and the upload small. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.9));
}

async function send(file: File): Promise<CardResult> {
  let photo: Blob;
  try {
    photo = await shrink(file);
  } catch {
    return failed("This browser can't open that file. Use a JPEG or PNG photo.");
  }
  const body = new FormData();
  body.set("card", photo, "card.jpg");
  try {
    const res = await fetch("/api/cards", { method: "POST", body });
    if (!res.headers.get("content-type")?.includes("json")) return failed(res.redirected ? "Your session has ended. Sign in again." : "The upload failed. Try again.");
    return await res.json();
  } catch {
    return failed("The upload was interrupted. Check your connection and try again.");
  }
}

export function CardUpload({ onClose, onOpen }: { onClose: () => void; onOpen: (leadId: string) => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Item[]>([]);
  const active = useRef(0);
  const nextId = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);
  const update = (id: number, change: Partial<Item>) => setItems((all) => all.map((i) => (i.id === id ? { ...i, ...change } : i)));

  const pump = () => {
    while (active.current < AT_ONCE && queue.current.length) {
      const item = queue.current.shift()!;
      active.current++;
      update(item.id, { state: "reading" });
      void send(item.file).then((result) => {
        active.current--;
        update(item.id, { state: "done", result });
        if (result.created.length) startTransition(() => router.refresh());
        pump();
      });
    }
  };
  const add = (files: FileList | null) => {
    const fresh = [...(files ?? [])].map((file): Item => ({ id: nextId.current++, file, state: "waiting" }));
    setItems((all) => [...all, ...fresh]);
    queue.current.push(...fresh);
    pump();
  };
  const retry = (item: Item) => {
    update(item.id, { state: "waiting", result: undefined });
    queue.current.push(item);
    pump();
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };

  const busy = items.some((i) => i.state !== "done");
  const created = items.reduce((n, i) => n + (i.result?.created.length ?? 0), 0);
  return (
    <Drawer label="Upload business cards" onClose={onClose} className="w-[480px]">
      <div className="border-b border-line px-4 pb-4 pt-5">
        <h2 className="font-display text-base font-semibold">Upload business cards</h2>
        <p className="mt-1 text-[13px] text-dim">Claude reads each card and creates the lead for you.</p>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
          className={cx("flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center transition-colors", over ? "border-brand bg-brand/10" : "border-line bg-panel hover:border-brand/60")}>
          <IdCard aria-hidden className="size-7 text-brand" />
          <span className="text-sm font-semibold">Choose photos or drop them here</span>
          <span className="text-xs text-dim">JPEG, PNG or WebP. One photo can show several cards.</span>
        </button>
        <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Business card photos" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />

        {items.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line bg-panel" aria-live="polite">
            {items.map((item) => {
              const r = item.result;
              const bad = r?.error && !r.created.length;
              return (
                <li key={item.id} className="flex items-start gap-3 px-3.5 py-3 text-[13px]">
                  {item.state !== "done" ? <LoaderCircle aria-hidden className={cx("mt-0.5 size-4 shrink-0 text-brand", item.state === "reading" && "animate-spin")} />
                    : bad ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-bad" /> : <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-whatsapp" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs text-dim">{item.file.name}</p>
                    {item.state === "waiting" && <p>Waiting</p>}
                    {item.state === "reading" && <p>Claude is reading the card…</p>}
                    {r?.created.map((l) => (
                      <p key={l.id} className="mt-0.5"><button type="button" onClick={() => onOpen(l.id)} className="font-semibold text-brand hover:underline">{l.name}</button> added{l.unclear > 0 && <span className="text-reply">, {plural(l.unclear, "detail")} to check</span>}</p>
                    ))}
                    {r?.duplicates.map((name) => <p key={name} className="mt-0.5 text-dim">{name} is already a lead</p>)}
                    {r?.error && <p className="mt-0.5 text-bad">{r.error}</p>}
                  </div>
                  {bad && <button type="button" onClick={() => retry(item)} className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline"><RotateCcw aria-hidden className="size-3" />Try again</button>}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-faint">Photos are sent to Claude to be read, and kept privately with the lead.</p>
      </div>
      <footer className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <span className="text-[13px] text-dim">{busy ? "Keep this open until every card is read" : created ? `${plural(created, "lead")} created` : ""}</span>
        <Button kind={items.length && !busy ? "primary" : "ghost"} onClick={onClose}>{items.length && !busy ? "Done" : "Close"}</Button>
      </footer>
    </Drawer>
  );
}
