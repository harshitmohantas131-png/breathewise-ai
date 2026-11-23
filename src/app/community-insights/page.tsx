import { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { CommunityInsightsShell } from "@/components/community/community-insights-shell";

export const metadata: Metadata = {
  title: "Community Air Quality Intelligence | BreatheWiseAI",
  description:
    "Explore community monitoring locations, evaluate localized exposure disparities, compare microclimates, and understand data provenance.",
};

export default function CommunityInsightsPage() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Community Air Quality Intelligence"
          description="Explore community monitoring networks, compare microclimatic neighborhood pollution, and understand data coverage without misleading spatial heatmaps."
        />
        <CommunityInsightsShell />
      </main>
    </div>
  );
}
