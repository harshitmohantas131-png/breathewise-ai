import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { AssistantShell } from "@/components/assistant/assistant-shell";

export default function AssistantPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="BreatheWise AI Assistant"
          description="Ask questions about winter smog navigation, ventilation windows, and low-emission choices."
        />
        <AssistantShell />
      </div>
    </div>
  );
}

