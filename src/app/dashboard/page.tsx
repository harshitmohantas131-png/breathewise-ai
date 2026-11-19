import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

export default function DashboardPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Air Quality & Smog Intelligence"
          description="Real-time multi-pollutant levels, diurnal exposure risk, and weather telemetry."
        />
        <DashboardShell />
      </div>
    </div>
  );
}

