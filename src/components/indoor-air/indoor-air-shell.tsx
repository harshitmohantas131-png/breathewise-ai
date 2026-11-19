import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Home, Wind } from "lucide-react";

export function IndoorAirShell() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Home className="h-5 w-5 text-forest-700" />
            <div>
              <CardTitle>Indoor Air Quality & Ventilation Advisor</CardTitle>
              <CardDescription>
                Thermal inversion tracking, HEPA maintenance advice, and infiltration prevention.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border p-4 bg-offwhite-surface/50 text-xs text-muted-foreground flex items-center gap-2">
            <Wind className="h-4 w-4 text-forest-600" />
            <span>
              Indoor metrics types, room profile validation schemas, and ventilation advice contracts ready.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

