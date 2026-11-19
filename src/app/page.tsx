import Link from "next/link";
import {
  Wind,
  Sparkles,
  CalendarDays,
  Home,
  Leaf,
  ShieldCheck,
  ArrowRight,
  Gauge,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { siteConfig } from "@/config/site";

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-b from-forest-50/70 via-background to-background py-16 md:py-24">
        <div className="container relative z-10 flex flex-col items-center text-center">
          <Badge variant="mint" className="mb-4 gap-1.5 py-1 px-3 text-xs shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-mint-700" />
            <span>Google Prompt Wars 2026 • Challenge 6</span>
          </Badge>

          <h1 className="max-w-4xl text-4xl font-extrabold tracking-tight text-forest-950 sm:text-5xl md:text-6xl font-heading">
            Breathe smarter. <span className="text-forest-700">Live cleaner.</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base text-charcoal-600 sm:text-lg leading-relaxed">
            A GenAI-powered assistant empowering families and communities to navigate severe
            winter smog and urban air pollution with low-emission routines, indoor air protection,
            and measurable impact tracking.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link href="/dashboard">
              <Button size="lg" variant="forest" className="gap-2 shadow-md">
                <Gauge className="h-4 w-4 text-mint-300" />
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>

            <Link href="/assistant">
              <Button size="lg" variant="secondary" className="gap-2 border border-mint-200">
                <Sparkles className="h-4 w-4 text-forest-700" />
                <span>AI Smog Navigator</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Pillars Section */}
      <section className="container py-14">
        <div className="mb-10 text-center max-w-xl mx-auto">
          <h2 className="text-2xl font-bold tracking-tight text-forest-950 font-heading">
            Architectural Pillars of BreatheWiseAI
          </h2>
          <p className="mt-2 text-sm text-charcoal-500">
            Engineered layer by layer for reliability, security, and real-world community impact.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link href="/dashboard" className="group">
            <Card className="h-full transition-all group-hover:border-forest-400 group-hover:shadow-md">
              <CardHeader>
                <div className="h-10 w-10 rounded-lg bg-forest-50 text-forest-800 flex items-center justify-center mb-2 group-hover:bg-forest-800 group-hover:text-mint-300 transition-colors">
                  <Wind className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Real-Time AQI Matrix</CardTitle>
                <CardDescription>
                  Provider-agnostic air quality aggregation covering PM2.5, PM10, NO2, and Ozone.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-1 font-medium text-forest-700">
                <span>View Dashboard</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>

          <Link href="/daily-routine" className="group">
            <Card className="h-full transition-all group-hover:border-forest-400 group-hover:shadow-md">
              <CardHeader>
                <div className="h-10 w-10 rounded-lg bg-forest-50 text-forest-800 flex items-center justify-center mb-2 group-hover:bg-forest-800 group-hover:text-mint-300 transition-colors">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Low-Emission Routines</CardTitle>
                <CardDescription>
                  Shift commuting and workouts to times of minimal smog inversion and low transit emissions.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-1 font-medium text-forest-700">
                <span>Plan Routine</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>

          <Link href="/indoor-air" className="group">
            <Card className="h-full transition-all group-hover:border-forest-400 group-hover:shadow-md">
              <CardHeader>
                <div className="h-10 w-10 rounded-lg bg-forest-50 text-forest-800 flex items-center justify-center mb-2 group-hover:bg-forest-800 group-hover:text-mint-300 transition-colors">
                  <Home className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Indoor Air Shield</CardTitle>
                <CardDescription>
                  Dynamic ventilation scheduling and smart HEPA purifier runtime orchestration.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-1 font-medium text-forest-700">
                <span>Protect Indoors</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>

          <Link href="/sustainable-impact" className="group">
            <Card className="h-full transition-all group-hover:border-forest-400 group-hover:shadow-md">
              <CardHeader>
                <div className="h-10 w-10 rounded-lg bg-forest-50 text-forest-800 flex items-center justify-center mb-2 group-hover:bg-forest-800 group-hover:text-mint-300 transition-colors">
                  <Leaf className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Quantified Impact</CardTitle>
                <CardDescription>
                  Empirical accounting of grams of CO2 avoided and personal PM2.5 inhalation prevented.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground flex items-center gap-1 font-medium text-forest-700">
                <span>Track Impact</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
              </CardContent>
            </Card>
          </Link>
        </div>
      </section>

      {/* Footer Info */}
      <footer className="border-t border-border/60 bg-offwhite-surface/40 py-8 text-center text-xs text-muted-foreground">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-forest-700" />
            <span>BreatheWiseAI Foundation • Level 0 Architecture Initialized</span>
          </div>
          <p>© 2026 BreatheWiseAI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

