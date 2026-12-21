import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { db } from "./supabase";
import { forgetData } from "./use-data";

export type Me = { email: string; name: string; role: string };
export type Session = { state: "loading" } | { state: "out"; notice?: string } | { state: "failed"; error: string } | { state: "in"; me: Me };

/** Who is signed in. Accounts that are not on the team are signed out again. */
export function useSession(): Session {
  const [session, setSession] = useState<Session>({ state: "loading" });
  useEffect(() => {
    let userId: string | null | undefined;
    const enter = async (user: User) => {
      const { data, error } = await db.from("team_members").select("full_name, role").eq("user_id", user.id).maybeSingle();
      if (userId !== user.id) return;
      if (error) return setSession({ state: "failed", error: `Could not load your account: ${error.message}` });
      if (data) return setSession({ state: "in", me: { email: user.email ?? "", name: data.full_name, role: data.role } });
      await db.auth.signOut({ scope: "local" });
      setSession({ state: "out", notice: "That account isn't on the team. Ask an admin to add it, or sign in with another one." });
    };
    const { data } = db.auth.onAuthStateChange((_, s) => {
      const next = s?.user.id ?? null;
      if (next === userId) return;
      userId = next;
      forgetData();
      if (!s) return setSession({ state: "out" });
      setSession({ state: "loading" });
      // Supabase holds a lock during this callback, so query after it returns.
      setTimeout(() => void enter(s.user));
    });
    return () => {
      userId = undefined;
      data.subscription.unsubscribe();
    };
  }, []);
  return session;
}
