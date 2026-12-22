import { useEffect } from "react";
import { db } from "@/lib/supabase";
import { refresh } from "@/lib/use-data";

/** Reloads the page data when the agent records an event, or someone moves along a flow, in any session. */
export function LiveRefresh({ campaignId, table = "agent_events" }: { campaignId?: string; table?: "agent_events" | "flow_people" | "sent_emails" }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = db
      .channel(`${table}-${campaignId ?? "all"}`)
      .on("postgres_changes", { event: "*", schema: "public", table, filter: campaignId && `campaign_id=eq.${campaignId}` }, () => {
        // Events arrive in bursts, so wait for a quiet moment before reloading.
        clearTimeout(timer);
        timer = setTimeout(() => void refresh(), 800);
      })
      .subscribe();
    return () => {
      clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [campaignId, table]);
  return null;
}
