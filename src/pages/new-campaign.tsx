import { NewCampaignForm } from "@/components/new-campaign-form";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { getProspects } from "@/lib/data";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export function NewCampaignPage() {
  useTitle("New campaign");
  const { data, error } = useData("prospects", getProspects);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  return data ? <NewCampaignForm prospects={data} /> : <PageLoading />;
}
