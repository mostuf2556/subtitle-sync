import React, { useEffect, useState } from "react";
import { Maximize2 } from "lucide-react";
import {
  DEFAULT_FLOATING_ENLARGE_DURATION_SEC,
  MAX_FLOATING_ENLARGE_DURATION_SEC,
  MIN_FLOATING_ENLARGE_DURATION_SEC,
  getFloatingEnlargeDurationSec,
  setFloatingEnlargeDurationSec,
  subscribeFloatingEnlargeDuration,
} from "@/utils/floatingButtonPreferences";

export interface FloatingButtonEnlargeSettingCardProps {
  className?: string;
}

const DURATION_PRESETS = [0, 3, 5, 10, 15] as const;

export const FloatingButtonEnlargeSettingCard: React.FC<FloatingButtonEnlargeSettingCardProps> = ({
  className = "",
}) => {
  const [durationSec, setDurationSec] = useState<number>(() => getFloatingEnlargeDurationSec());

  useEffect(() => {
    setDurationSec(getFloatingEnlargeDurationSec());
    return subscribeFloatingEnlargeDuration((next) => {
      setDurationSec(next);
    });
  }, []);

  const handleChangeDuration = (rawValue: number) => {
    const saved = setFloatingEnlargeDurationSec(rawValue);
    setDurationSec(saved);
  };

  return (
    <div
      className={`pt-3 border-t border-border/40 space-y-2 ${className}`}
      data-testid="settings-floating-enlarge-duration-card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Maximize2 className="size-3.5 text-primary shrink-0" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
            Floating Buttons Enlarge Duration
          </h3>
        </div>
        <span
          className="text-[10px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded"
          data-testid="floating-enlarge-duration-badge"
        >
          {durationSec > 0 ? `${durationSec}s` : "Off"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        After clicking a floating button once, enlarge the floating buttons for this duration (
        {MIN_FLOATING_ENLARGE_DURATION_SEC}–{MAX_FLOATING_ENLARGE_DURATION_SEC}s, default{" "}
        {DEFAULT_FLOATING_ENLARGE_DURATION_SEC}s; 0 disables). Auto-saved immediately.
      </p>
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <label className="flex items-center gap-1.5 text-xs text-foreground">
          <input
            type="number"
            min={MIN_FLOATING_ENLARGE_DURATION_SEC}
            max={MAX_FLOATING_ENLARGE_DURATION_SEC}
            step={1}
            value={durationSec}
            data-testid="floating-enlarge-duration-input"
            aria-label="Floating buttons enlarge duration in seconds"
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (e.target.value === "") {
                handleChangeDuration(0);
                return;
              }
              if (Number.isFinite(parsed)) {
                handleChangeDuration(parsed);
              }
            }}
            className="w-16 rounded border border-input bg-background px-2 py-1 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <span className="text-muted-foreground">seconds</span>
        </label>
        <div className="flex flex-wrap items-center gap-1">
          {DURATION_PRESETS.map((preset) => {
            const isActive = Math.abs(durationSec - preset) < 0.05;
            return (
              <button
                key={preset}
                type="button"
                data-testid={`floating-enlarge-duration-preset-${preset}`}
                onClick={() => handleChangeDuration(preset)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary font-semibold"
                    : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted"
                }`}
              >
                {preset === 0 ? "Off" : `${preset}s`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
