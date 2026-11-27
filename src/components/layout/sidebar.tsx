"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Sparkles,
  CalendarDays,
  Home,
  Leaf,
  Users,
  Megaphone,
  Activity,
  TrendingUp,
  Settings,
  LucideIcon,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

const iconMap: Record<string, LucideIcon> = {
  LayoutDashboard,
  Sparkles,
  CalendarDays,
  Home,
  Leaf,
  Users,
  Megaphone,
  Activity,
  TrendingUp,
  Settings,
};

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 border-r border-border/70 bg-offwhite-surface/40 p-4 min-h-[calc(100vh-4rem)] hidden md:block">
      <div className="space-y-1">
        {siteConfig.navigation.map((item) => {
          const Icon = iconMap[item.iconName] || LayoutDashboard;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                isActive
                  ? "bg-forest-800 text-white shadow-sm"
                  : "text-charcoal-600 hover:bg-forest-50 hover:text-forest-900"
              )}
            >
              <Icon className={cn("h-4 w-4", isActive ? "text-mint-300" : "text-muted-foreground")} />
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}

