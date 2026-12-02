import { Monitor, Moon, Sun } from "lucide-react";

import { Button } from "@/shared/ui/button.tsx";
import { Tooltip } from "@/shared/ui/tooltip.tsx";

import { nextThemeChoice } from "../domain/theme.ts";
import { useTheme } from "./use-theme.ts";

const ICON = { light: Sun, dark: Moon, system: Monitor } as const;
const LABEL = {
  light: "Light theme",
  dark: "Dark theme",
  system: "System theme",
} as const;

/** Cycles light, dark, system. The label names the current choice. */
export const ThemeToggle = () => {
  const { choice, cycle } = useTheme();
  const next = nextThemeChoice(choice);
  const Icon = ICON[choice];
  return (
    <Tooltip content={`${LABEL[choice]} (switch to ${next})`}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`${LABEL[choice]}. Switch to ${next}.`}
        onClick={() => {
          cycle();
        }}
      >
        <Icon aria-hidden="true" />
      </Button>
    </Tooltip>
  );
};
