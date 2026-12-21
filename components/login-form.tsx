"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signIn } from "@/lib/actions";
import { Button, cx, inputClass } from "./ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, {});
  const outsider = useSearchParams().get("error") === "not-a-member";
  const error = state.error ?? (outsider ? "That account isn't on the team. Ask an admin to add it, or sign in with another one." : null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block text-[13px] font-medium">Email
        <input name="email" type="email" autoComplete="username" required className={cx(inputClass, "mt-1.5")} />
      </label>
      <label className="block text-[13px] font-medium">Password
        <input name="password" type="password" autoComplete="current-password" required className={cx(inputClass, "mt-1.5")} />
      </label>
      {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
      <Button type="submit" kind="primary" disabled={pending} className="w-full">{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
