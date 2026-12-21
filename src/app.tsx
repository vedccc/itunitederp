import { LogOut } from "lucide-react";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { ErrorBoundary, PageError } from "./components/page-error";
import { PageLoading } from "./components/page-loading";
import { Sidebar } from "./components/sidebar";
import { ToastHost } from "./components/toast";
import { signOut } from "./lib/actions";
import { useSession, type Me } from "./lib/session";
import { CampaignsPage } from "./pages/campaigns";
import { LeadsPage } from "./pages/leads";
import { LoginPage } from "./pages/login";
import { NewCampaignPage } from "./pages/new-campaign";
import { SectionPage } from "./pages/section";

// Loaded when first opened. The campaign page brings the charting library with it.
const CampaignPage = lazy(() => import("./pages/campaign"));
const EmailCampaignsPage = lazy(() => import("./pages/email-campaigns"));
const EmailCampaignPage = lazy(() => import("./pages/email-campaign"));
const HOME = "/campaigns/lead-qualification";

export function App() {
  const session = useSession();
  return (
    <>
      {session.state === "out" && <LoginPage notice={session.notice} />}
      {session.state === "failed" && <PageError error={session.error} retry={() => location.reload()} />}
      {session.state === "in" && <Shell me={session.me} />}
      <ToastHost />
    </>
  );
}

function Shell({ me }: { me: Me }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar
        footer={
          <>
            <p className="truncate text-xs font-medium" title={me.email}>{me.email}</p>
            <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-brand">{me.role}</p>
            <button type="button" onClick={() => void signOut()} className="mt-4 flex items-center gap-2 rounded text-[13px] text-dim hover:text-ink">
              <LogOut aria-hidden className="size-3.5" />Sign out
            </button>
          </>
        }
      />
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<Navigate to={HOME} replace />} />
              <Route path="/login" element={<Navigate to={HOME} replace />} />
              <Route path="/leads" element={<LeadsPage />} />
              <Route path={HOME} element={<CampaignsPage />} />
              <Route path={`${HOME}/new`} element={<NewCampaignPage />} />
              <Route path={`${HOME}/:id`} element={<CampaignPage />} />
              <Route path="/campaigns/email" element={<EmailCampaignsPage />} />
              <Route path="/campaigns/email/:id" element={<EmailCampaignPage />} />
              <Route path="*" element={<SectionPage />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
