import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
        // Environmental & AQI tiers
        forest:
          "border-forest-700/20 bg-forest-50 text-forest-800",
        mint: "border-mint-500/20 bg-mint-50 text-mint-800",
        good: "border-emerald-500/20 bg-emerald-50 text-emerald-800",
        moderate: "border-amber-500/20 bg-amber-50 text-amber-800",
        unhealthySensitive:
          "border-orange-500/20 bg-orange-50 text-orange-800",
        unhealthy: "border-rose-500/20 bg-rose-50 text-rose-800",
        veryUnhealthy:
          "border-purple-500/20 bg-purple-50 text-purple-800",
        hazardous: "border-red-900/30 bg-red-950 text-red-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

