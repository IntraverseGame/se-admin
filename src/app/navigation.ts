import { Home } from "lucide-react";
import type { ComponentType } from "react";

export type NavItem = {
  readonly to: "/";
  readonly label: string;
  readonly icon: ComponentType<{ className?: string }>;
};

export type NavGroup = {
  readonly label: string;
  readonly items: readonly NavItem[];
};

// Only routes that exist are listed: no dead link in the sidebar. A feature
// adds its item here in the same change as its route (.ai/skills/add-a-module).
export const NAVIGATION: readonly NavGroup[] = [
  { label: "Core", items: [{ to: "/", label: "Home", icon: Home }] },
];
