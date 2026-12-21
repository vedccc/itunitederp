"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/browser";

/** Reloads the page data when the agent records an event, in any session. */
export function LiveRefresh({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  useEffect(() => {
    const db = browserClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = db
      .channel(`agent-events-${campaignId ?? "all"}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_events", filter: campaignId && `campaign_id=eq.${campaignId}` }, () => {
        // Events arrive in bursts, so wait for a quiet moment before reloading.
        clearTimeout(timer);
        timer = setTimeout(() => router.refresh(), 800);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [campaignId, router]);
  return null;
}
