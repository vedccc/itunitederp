import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/logo";
import { useTitle } from "@/lib/use-title";

export function LoginPage({ notice }: { notice?: string }) {
  useTitle("Sign in");
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm">
        <Logo className="w-52" />
        <h1 className="mt-8 font-display text-2xl font-bold">Sign in</h1>
        <LoginForm notice={notice} />
      </div>
    </main>
  );
}
