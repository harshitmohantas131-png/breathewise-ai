import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { IndoorAirShell } from "@/components/indoor-air/indoor-air-shell";

export default function IndoorAirPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Indoor Air Quality & Protection Guide"
          description="Reduce indoor exposure to winter smog with room-by-room source control, deterministic ventilation advice, and HEPA optimization."
        />
        <IndoorAirShell />
      </div>
    </div>
  );
}

