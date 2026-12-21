import { LeadsView } from "@/components/leads-view";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { getLeads } from "@/lib/data";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export function LeadsPage() {
  useTitle("Leads");
  const { data, error } = useData("leads", getLeads);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  return data ? <LeadsView {...data} /> : <PageLoading />;
}
