import { Link, useLocation } from "react-router";
import { buttonClass, Empty } from "@/components/ui";
import { useTitle } from "@/lib/use-title";

const SECTIONS: Record<string, string> = {
  "/dashboard": "Dashboard", "/projects": "Projects", "/prospects": "Prospects", "/clients": "Clients", "/invoices": "Invoices",
  "/reports": "Reports", "/settings": "Settings",
  "/campaigns/whatsapp-inbox": "WhatsApp Inbox", "/campaigns/email": "Email Campaign", "/campaigns/whatsapp": "WhatsApp Campaign",
};

export function SectionPage() {
  const title = SECTIONS[useLocation().pathname.replace(/\/+$/, "")];
  useTitle(title ?? "Page not found");
  return (
    <>
      <h1 className="font-display text-xl font-bold">{title ?? "Page not found"}</h1>
      <div className="mt-5 rounded-xl border border-dashed border-line pb-10 text-center">
        <Empty title={title ? `${title} isn't built yet` : "There is no page at this address"}>Leads and Lead Qualification are ready to use.</Empty>
        <Link to="/campaigns/lead-qualification" className={buttonClass("ghost")}>Open Lead Qualification</Link>
      </div>
    </>
  );
}
