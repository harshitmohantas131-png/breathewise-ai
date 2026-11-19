import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Leaf, Award } from "lucide-react";

export function ImpactShell() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-forest-700" />
            <div>
              <CardTitle>Sustainable Impact & Emissions Ledger</CardTitle>
              <CardDescription>
                Empirical calculations for avoided CO2 and reduced particulate inhalation.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border p-4 bg-offwhite-surface/50 text-xs text-muted-foreground flex items-center gap-2">
            <Award className="h-4 w-4 text-mint-600" />
            <span>
              Validated emission factors (gasoline car vs electric transit vs active mobility) wired into calculation engine.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

