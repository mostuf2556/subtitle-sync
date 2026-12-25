import React from "react";
import { LayoutGrid, ListFilter } from "lucide-react";
import type { DeveloperMenuMode } from "@/utils/developerMenuMode";

export interface DeveloperMenuModeToggleProps {
  mode: DeveloperMenuMode;
  onChange: (nextMode: DeveloperMenuMode) => void;
  className?: string;
}

/**
 * Splits Developer Mode into two menu profiles without resetting app state:
 * 1. Full: uses all current menus unchanged.
 * 2. Filtered: moves rarely used menus behind unfold buttons for review/cleanup.
 */
export const DeveloperMenuModeToggle: React.FC<DeveloperMenuModeToggleProps> = ({
  mode,
  onChange,
  className = "",
}) => {
  const isFull = mode === "full";

  return (
    <div
      role="group"
      aria-label="Developer menu profile"
      data-testid="dev-menu-mode-toggle"
      data-dev-menu-mode={mode}
      className={`inline-flex items-center rounded-xl border border-border/80 bg-muted/70 p-0.5 shadow-2xs shrink-0 ${className}`}
    >
      <button
        type="button"
        data-testid="toggle-dev-menus-full-btn"
        aria-pressed={isFull}
        onClick={() => {
          if (!isFull) onChange("full");
        }}
        title="Developer Mode 1: Use all current menus"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
          isFull
            ? "bg-background text-foreground shadow-xs ring-1 ring-border/60"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <LayoutGrid className={`h-3.5 w-3.5 ${isFull ? "text-primary" : ""}`} />
        <span>All Menus</span>
      </button>
      <button
        type="button"
        data-testid="toggle-dev-menus-filtered-btn"
        aria-pressed={!isFull}
        onClick={() => {
          if (isFull) onChange("filtered");
        }}
        title="Developer Mode 2: Filter menus and hide rarely used options behind unfold buttons"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
          !isFull
            ? "bg-background text-foreground shadow-xs ring-1 ring-border/60"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <ListFilter className={`h-3.5 w-3.5 ${!isFull ? "text-amber-500" : ""}`} />
        <span>Filtered</span>
      </button>
    </div>
  );
};
