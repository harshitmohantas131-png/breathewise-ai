import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { ImpactShell } from "@/components/sustainable-impact/impact-shell";

export default function SustainableImpactPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Sustainable Impact & Emissions Ledger"
          description="Quantify your contribution to cleaner community air through low-emission choices."
        />
        <ImpactShell />
      </div>
    </div>
  );
}

