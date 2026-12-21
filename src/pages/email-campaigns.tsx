import { FlowList } from "@/components/flow-list";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { getFlows } from "@/lib/flow-data";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export default function EmailCampaignsPage() {
  useTitle("Email campaigns");
  const { data, error } = useData("flows", getFlows);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  return data ? <FlowList {...data} /> : <PageLoading />;
}
