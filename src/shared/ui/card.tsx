import type { ComponentProps } from "react";

import { cn } from "@/shared/ui/cn.ts";

export const Card = ({ className, ...props }: ComponentProps<"section">) => (
  <section
    className={cn(
      "rounded-xl border border-border bg-card text-card-foreground",
      className,
    )}
    {...props}
  />
);

export const CardHeader = ({
  className,
  ...props
}: ComponentProps<"header">) => (
  <header
    className={cn(
      "flex items-center justify-between gap-3 px-5 pt-5",
      className,
    )}
    {...props}
  />
);

export const CardTitle = ({ className, ...props }: ComponentProps<"h2">) => (
  <h2
    className={cn("text-sm font-medium leading-[22px]", className)}
    {...props}
  />
);

export const CardBody = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn("p-5", className)}
    {...props}
  />
);
