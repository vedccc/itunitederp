import { useEffect, useState } from "react";
import { toast } from "@/components/toast";

const mounted = new Set<() => Promise<void>>();
// The last answer to each query, shown at once when you return to a page while
// a fresh one loads. Emptied on sign-out.
let seen = new Map<string, unknown>();

/** Reloads whatever is on screen. Call it after a change. */
export async function refresh() {
  await Promise.all([...mounted].map((run) => run()));
}
export const forgetData = () => {
  seen = new Map();
};

/** Loads page data. `load` must be a stable function; `arg` is its input. */
export function useData<T>(name: string, load: (arg: string) => Promise<T>, arg = "") {
  const key = `${name}:${arg}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });

  useEffect(() => {
    let live = true;
    let latest = 0;
    const run = async () => {
      const turn = ++latest;
      const current = () => live && turn === latest;
      try {
        const data = await load(arg);
        if (!current()) return;
        seen.set(key, data);
        setState({ key, data });
      } catch (e) {
        if (!current()) return;
        const error = e instanceof Error ? e.message : "The database did not respond.";
        // Keep showing what is already there when only a reload failed.
        if (seen.has(key)) toast(error, true);
        else setState({ key, error });
      }
    };
    mounted.add(run);
    void run();
    return () => {
      live = false;
      mounted.delete(run);
    };
  }, [key, load, arg]);

  const mine = state.key === key ? state : undefined;
  return { data: mine?.data ?? (seen.get(key) as T | undefined), error: mine?.error };
}
