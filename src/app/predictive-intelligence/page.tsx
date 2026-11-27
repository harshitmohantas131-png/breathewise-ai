import { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { PredictiveDashboardShell } from "@/components/predictive/predictive-dashboard-shell";

export const metadata: Metadata = {
  title: "Predictive Air Quality & Risk Intelligence | BreatheWiseAI",
  description:
    "Analyze historical pollutant trends, evaluate damped near-term forecasts, assess environmental risks, and receive actionable community preparedness guidance.",
};

export default function PredictiveIntelligencePage() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Predictive Air Quality & Risk Intelligence"
          description="Analyze historical and recent observations, evaluate near-term concentration trends, evaluate evidence-based uncertainty, and generate preparedness recommendations."
        />
        <PredictiveDashboardShell />
      </main>
    </div>
  );
}
