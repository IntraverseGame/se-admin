import { Input as BaseInput } from "@base-ui/react/input";
import type { ComponentProps } from "react";

import { cn } from "@/shared/ui/cn.ts";

export const Input = ({
  className,
  ...props
}: ComponentProps<typeof BaseInput>) => (
  <BaseInput
    className={cn(
      "h-9 w-full rounded-md border border-input bg-card px-3 text-sm outline-none placeholder:text-subtle-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[invalid]:border-destructive",
      className as string,
    )}
    {...props}
  />
);

export const selectClassName =
  "h-9 rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";
