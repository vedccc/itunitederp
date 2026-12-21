import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { buttonClass, Empty } from "@/components/ui";

const SECTIONS: Record<string, string> = {
  dashboard: "Dashboard", projects: "Projects", prospects: "Prospects", clients: "Clients", invoices: "Invoices",
  reports: "Reports", settings: "Settings",
  "campaigns/whatsapp-inbox": "WhatsApp Inbox", "campaigns/email": "Email Campaign", "campaigns/whatsapp": "WhatsApp Campaign",
};

type Props = { params: Promise<{ section: string[] }> };

export default function SectionPage({ params }: Props) {
  return <Suspense fallback={<PageLoading />}><Section params={params} /></Suspense>;
}

async function Section({ params }: Props) {
  const title = SECTIONS[(await params).section.join("/")];
  if (!title) notFound();
  return (
    <>
      <h1 className="font-display text-xl font-bold">{title}</h1>
      <div className="mt-5 rounded-xl border border-dashed border-line pb-10 text-center">
        <Empty title={`${title} isn't built yet`}>Leads and Lead Qualification are ready to use.</Empty>
        <Link href="/campaigns/lead-qualification" className={buttonClass("ghost")}>Open Lead Qualification</Link>
      </div>
    </>
  );
}
