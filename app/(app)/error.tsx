"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Button, Empty } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="mx-auto mt-20 max-w-md rounded-xl border border-line bg-panel pb-8 text-center">
      <Empty title="This page could not be loaded">{error.message || "The database did not respond."}</Empty>
      <Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Try again</Button>
    </div>
  );
}
