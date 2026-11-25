import { Metadata } from "next";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { CommunityActionShell } from "@/components/community/community-action-shell";

export const metadata: Metadata = {
  title: "Community Action & Pollution Response | BreatheWiseAI",
  description:
    "Actionable community pollution response, collective clean-air guidance, and local sustainability campaigns grounded in real-time telemetry.",
};

export default function CommunityActionsPage() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Community Action & Pollution Response"
          description="Identify collective clean-air solutions, organize neighborhood campaigns, and coordinate pollution response across residential, school, and workplace communities."
        />
        <CommunityActionShell />
      </main>
    </div>
  );
}
