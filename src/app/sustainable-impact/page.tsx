import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { SustainableImpactShell } from "@/components/impact/sustainable-impact-shell";

export default function SustainableImpactPage() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Sustainable Impact Analyzer"
          description="Quantify potential avoided greenhouse gas emissions through low-emission commute, household energy efficiency, and waste reduction."
        />
        <SustainableImpactShell />
      </main>
    </div>
  );
}
