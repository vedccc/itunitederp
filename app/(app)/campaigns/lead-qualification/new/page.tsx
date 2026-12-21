import type { Metadata } from "next";
import { Suspense } from "react";
import { NewCampaignForm } from "@/components/new-campaign-form";
import { PageLoading } from "@/components/page-loading";
import { getProspects } from "@/lib/data";

export const metadata: Metadata = { title: "New campaign" };

export default function NewCampaignPage() {
  return <Suspense fallback={<PageLoading />}><Form /></Suspense>;
}

async function Form() {
  return <NewCampaignForm prospects={await getProspects()} />;
}
