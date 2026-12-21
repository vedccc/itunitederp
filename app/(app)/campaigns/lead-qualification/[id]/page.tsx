import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CampaignView } from "@/components/campaign-view";
import { PageLoading } from "@/components/page-loading";
import { getCampaign } from "@/lib/data";

type Props = { params: Promise<{ id: string }> };

export default function CampaignPage({ params }: Props) {
  return <Suspense fallback={<PageLoading />}><Dashboard params={params} /></Suspense>;
}

async function Dashboard({ params }: Props) {
  const data = await getCampaign((await params).id);
  if (!data) notFound();
  return <CampaignView {...data} />;
}
