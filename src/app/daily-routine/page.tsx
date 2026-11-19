import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { RoutineShell } from "@/components/routine/routine-shell";

export default function DailyRoutinePage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Daily Routine & Exposure Optimizer"
          description="Tailor your daily commuting, workouts, and outdoor errands to minimize smog inhalation."
        />
        <RoutineShell />
      </div>
    </div>
  );
}

