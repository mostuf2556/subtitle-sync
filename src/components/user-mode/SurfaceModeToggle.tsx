import React from "react";
import { Smartphone, Code2 } from "lucide-react";
import type { AppSurfaceMode } from "@/utils/surfaceMode";

export interface SurfaceModeToggleProps {
  mode: AppSurfaceMode;
  onChange: (nextMode: AppSurfaceMode) => void;
  compact?: boolean;
  className?: string;
}

/**
 * Clean segmented switch allowing instant one-tap transitions between
 * consumer User Mode and full Developer Mode while keeping shared state alive.
 */
export const SurfaceModeToggle: React.FC<SurfaceModeToggleProps> = ({
  mode,
  onChange,
  compact = false,
  className = "",
}) => {
  const isUser = mode === "user";

  return (
    <div
      role="group"
      aria-label="Application mode switch"
      data-testid="surface-mode-toggle"
      data-surface-mode={mode}
      className={`inline-flex items-center rounded-xl border border-border/80 bg-muted/70 p-0.5 shadow-2xs shrink-0 ${className}`}
    >
      <button
        type="button"
        data-testid="toggle-user-mode-btn"
        aria-pressed={isUser}
        onClick={() => {
          if (!isUser) onChange("user");
        }}
        title="Switch to clean App-Store User Mode"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
          isUser
            ? "bg-background text-foreground shadow-xs ring-1 ring-border/60"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Smartphone className={`h-3.5 w-3.5 ${isUser ? "text-primary" : ""}`} />
        <span>{compact ? "User" : "User Mode"}</span>
      </button>
      <button
        type="button"
        data-testid="toggle-developer-mode-btn"
        aria-pressed={!isUser}
        onClick={() => {
          if (isUser) onChange("developer");
        }}
        title="Switch to full Developer Mode (Accordions, Parser, Network & Logs)"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
          !isUser
            ? "bg-background text-foreground shadow-xs ring-1 ring-border/60"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Code2 className={`h-3.5 w-3.5 ${!isUser ? "text-primary" : ""}`} />
        <span>{compact ? "Dev" : "Developer"}</span>
      </button>
    </div>
  );
};
