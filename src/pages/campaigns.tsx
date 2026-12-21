import { CampaignList, type CampaignCard } from "@/components/campaign-list";
import { PageError } from "@/components/page-error";
import { PageLoading } from "@/components/page-loading";
import { getCampaigns } from "@/lib/data";
import { dailyActivity, share, todayCount } from "@/lib/leads";
import { refresh, useData } from "@/lib/use-data";
import { useTitle } from "@/lib/use-title";

export function CampaignsPage() {
  useTitle("Lead Qualification");
  const { data, error } = useData("campaigns", loadList);
  if (error) return <PageError error={error} retry={() => void refresh()} />;
  return data ? <CampaignList {...data} /> : <PageLoading />;
}

async function loadList() {
  const { now, campaigns } = await getCampaigns();
  const cards: CampaignCard[] = campaigns.map(({ campaign, leads }) => {
    const running = campaign.status === "running";
    const count = (f: (l: (typeof leads)[number]) => boolean) => leads.filter(f).length;
    const today = (ch: "whatsapp" | "email", what: "sent" | "replies") => todayCount(leads, now, ch, what, running).count;
    const replied = count((l) => l.replied);
    return {
      campaign, prospects: leads.length, contacted: count((l) => l.contacted), replied,
      qualified: count((l) => l.stage === "qualified"), hiring: count((l) => l.hiring), progress: share(replied, leads.length),
      emailsToday: today("email", "sent"), whatsappToday: today("whatsapp", "sent"),
      repliesToday: today("email", "replies") + today("whatsapp", "replies"),
      spark: dailyActivity(leads, now).map((d) => d.whatsapp + d.email),
    };
  });
  const recent = campaigns
    .flatMap(({ campaign, leads }) => campaign.status === "running"
      ? leads.flatMap((l) => l.events.slice(0, 2).map((e) => ({ ...e, who: `${l.name}, ${l.company.name}` }))) : [])
    .sort((a, b) => b.at - a.at).slice(0, 6);
  return { cards, recent, now };
}
