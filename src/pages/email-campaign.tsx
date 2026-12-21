import { Link, useParams } from "react-router";
import { FlowView } from "@/components/flow-view";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { buttonClass, Empty } from "@/components/ui";
import { getFlow } from "@/lib/flow-data";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export default function EmailCampaignPage() {
  const { data, error } = useData("flow", getFlow, useParams().id);
  useTitle(data?.flow.name);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  if (data === undefined) return <PageLoading />;
  if (data) return <FlowView key={data.flow.id} data={data} />;
  return (
    <div className="mt-16 text-center">
      <Empty title="This campaign doesn't exist">It may have been deleted, or the link is incomplete.</Empty>
      <Link to="/campaigns/email" className={buttonClass()}>All email campaigns</Link>
    </div>
  );
}
