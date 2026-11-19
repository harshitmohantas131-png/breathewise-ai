import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Sparkles, Bot, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function AssistantShell() {
  return (
    <div className="space-y-6">
      <Card className="border-forest-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-forest-800 text-mint-300 flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-lg">BreatheWise GenAI Assistant</CardTitle>
                <CardDescription>
                  Powered by Google Gemini (@google/genai SDK)
                </CardDescription>
              </div>
            </div>
            <Badge variant="mint" className="gap-1">
              <Sparkles className="h-3 w-3 text-mint-600" />
              <span>Foundation Ready</span>
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-forest-50/60 p-4 border border-forest-100 text-sm text-charcoal-700">
            <div className="flex items-center gap-2 font-medium text-forest-900 mb-1">
              <Shield className="h-4 w-4 text-forest-700" />
              <span>Architectural Security Boundary Active</span>
            </div>
            <p className="text-xs text-charcoal-600 leading-relaxed">
              Gemini API integration is encapsulated server-side within the Next.js API boundaries.
              Secret credentials are kept isolated from client bundles. Full interactive dialogue
              streaming will be enabled in subsequent levels.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

