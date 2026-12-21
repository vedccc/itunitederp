import { Link, useParams } from "react-router";
import { CampaignView } from "@/components/campaign-view";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { buttonClass, Empty } from "@/components/ui";
import { getCampaign } from "@/lib/data";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export default function CampaignPage() {
  const { data, error } = useData("campaign", getCampaign, useParams().id);
  useTitle(data?.campaign.name);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  if (data === undefined) return <PageLoading />;
  if (data) return <CampaignView key={data.campaign.id} {...data} />;
  return (
    <div className="mt-16 text-center">
      <Empty title="This campaign doesn't exist">It may have been removed, or the link is incomplete.</Empty>
      <Link to="/campaigns/lead-qualification" className={buttonClass()}>All campaigns</Link>
    </div>
  );
}
