import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <Logo className="w-52" />
        <h1 className="mt-8 font-display text-2xl font-bold">Sign in</h1>
        <Suspense><LoginForm /></Suspense>
      </div>
    </main>
  );
}
