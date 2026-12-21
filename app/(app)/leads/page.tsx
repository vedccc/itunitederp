import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsView } from "@/components/leads-view";
import { PageLoading } from "@/components/page-loading";
import { getLeads } from "@/lib/data";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return <Suspense fallback={<PageLoading />}><Leads /></Suspense>;
}

async function Leads() {
  return <LeadsView {...await getLeads()} />;
}
