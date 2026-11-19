import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Settings as SettingsIcon } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="flex">
      <Sidebar />
      <div className="flex-1 p-6 md:p-8 space-y-6 max-w-7xl">
        <Header
          title="Settings & Health Profile"
          description="Manage location coordinates, sensitive health conditions, and notification thresholds."
        />
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SettingsIcon className="h-5 w-5 text-forest-700" />
              <div>
                <CardTitle>User & Device Preferences</CardTitle>
                <CardDescription>
                  Configuration profiles for localized AQI alerts and routine models.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Settings storage and health profile inputs will be integrated in Level 1.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

