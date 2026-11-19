import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { IndoorAirShell } from "@/components/indoor-air/indoor-air-shell";

export default function IndoorAirPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Indoor Air & Purifier Scheduling"
          description="Manage indoor air quality, optimize HEPA filtration runtime, and track ventilation windows."
        />
        <IndoorAirShell />
      </div>
    </div>
  );
}

