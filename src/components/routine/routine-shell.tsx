import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CalendarDays, CheckCircle2 } from "lucide-react";

export function RoutineShell() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-forest-700" />
            <div>
              <CardTitle>Daily Routine Engine</CardTitle>
              <CardDescription>
                Synchronizing daily commuting and activity schedules with clean air forecast windows.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border p-4 bg-offwhite-surface/50 text-xs text-muted-foreground flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-mint-600" />
            <span>
              Routine schema, activity models, and emission factors configured. Ready for Level 1 planner logic.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

