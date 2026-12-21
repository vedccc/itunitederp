import { useState, type FormEvent } from "react";
import { signIn } from "@/lib/actions";
import { Button, cx, inputClass } from "./ui";

export function LoginForm({ notice }: { notice?: string }) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    const result = await signIn(String(form.get("email")), String(form.get("password")));
    setError(result.error);
    setPending(false);
  };
  const message = error ?? notice;
  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-[13px] font-medium">Email
        <input name="email" type="email" autoComplete="username" required className={cx(inputClass, "mt-1.5")} />
      </label>
      <label className="block text-[13px] font-medium">Password
        <input name="password" type="password" autoComplete="current-password" required className={cx(inputClass, "mt-1.5")} />
      </label>
      {message && <p role="alert" className="text-[13px] text-bad">{message}</p>}
      <Button type="submit" kind="primary" disabled={pending} className="w-full">{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
