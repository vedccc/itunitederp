import Link from "next/link";
import { buttonClass, Empty } from "@/components/ui";

export default function CampaignNotFound() {
  return (
    <div className="mt-16 text-center">
      <Empty title="This campaign doesn't exist">It may have been removed, or the link is incomplete.</Empty>
      <Link href="/campaigns/lead-qualification" className={buttonClass()}>All campaigns</Link>
    </div>
  );
}
