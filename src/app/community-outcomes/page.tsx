import { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { InterventionOutcomeShell } from "@/components/community/intervention-outcome-shell";

export const metadata: Metadata = {
  title: "Community Intervention Outcomes | BreatheWiseAI",
  description:
    "Evidence-driven outcome evaluation of community air-quality interventions, comparative telemetry analysis, and responsible clean-air guidance.",
};

export default function CommunityOutcomesPage() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Community Intervention Outcome Intelligence"
          description="Evaluate environmental conditions before, during, and after community clean-air actions using multi-source telemetry, strict comparability guardrails, and non-causality disclosure."
        />
        <InterventionOutcomeShell />
      </main>
    </div>
  );
}
