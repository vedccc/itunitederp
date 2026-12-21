import { LogOut } from "lucide-react";
import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { signOut } from "@/lib/actions";
import { requireMember } from "@/lib/data";

async function Account() {
  const me = await requireMember();
  return (
    <>
      <p className="truncate text-xs font-medium" title={me.email}>{me.email}</p>
      <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-brand">{me.role}</p>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:flex">
      <Suspense fallback={<div className="hidden w-[220px] shrink-0 border-r border-line bg-rail lg:block" />}>
        <Sidebar
          footer={
            <>
              <Suspense fallback={<div className="h-8" />}><Account /></Suspense>
              <form action={signOut} className="mt-4">
                <button type="submit" className="flex items-center gap-2 rounded text-[13px] text-dim hover:text-ink">
                  <LogOut aria-hidden className="size-3.5" />Sign out
                </button>
              </form>
            </>
          }
        />
      </Suspense>
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">{children}</main>
    </div>
  );
}
