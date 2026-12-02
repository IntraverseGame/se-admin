import { type VariantProps, cva } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/ui/cn.ts";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      tone: {
        green: "bg-tone-green text-tone-green-foreground",
        amber: "bg-tone-amber text-tone-amber-foreground",
        red: "bg-tone-red text-tone-red-foreground",
        blue: "bg-tone-blue text-tone-blue-foreground",
        violet: "bg-tone-violet text-tone-violet-foreground",
        gray: "bg-tone-gray text-tone-gray-foreground",
      },
    },
    defaultVariants: { tone: "gray" },
  },
);

export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>;

export const Badge = ({ className, tone, ...props }: BadgeProps) => (
  <span
    className={cn(badgeVariants({ tone }), className)}
    {...props}
  />
);
