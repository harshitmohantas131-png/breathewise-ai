import Link from "next/link";
import { Wind, Sparkles } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center space-x-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-800 text-mint-300 shadow-sm transition-transform group-hover:scale-105">
              <Wind className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-forest-950 font-heading">
                {siteConfig.name}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                {siteConfig.tagline}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center space-x-5 text-sm font-medium">
            {siteConfig.navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-muted-foreground transition-colors hover:text-forest-800"
              >
                {item.title}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/assistant">
            <Button size="sm" variant="forest" className="gap-1.5 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-mint-300" />
              <span>Ask AI</span>
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}

