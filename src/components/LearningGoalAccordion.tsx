import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, Hourglass, Pin, PinOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveLearningGoalAccordionTheme } from "@/config/accordionThemes";

export const LEARNING_GOAL_AUTO_FOLD_SECONDS = 10;

export interface LearningGoalAccordionProps {
  id: string;
  title: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  autoFoldTimeoutSeconds?: number;
  autoTimeout?: boolean;
  className?: string;
  testId?: string;
}

/**
 * Reusable Accordion for Learning Goals
 * - Folded by default (defaultOpen = false)
 * - 10-second auto-fold timeout countdown with sand-time / Hourglass indicator & progress bar
 * - Pin/Unpin button to keep open indefinitely
 * - Activity listener (clicks, keys, pointer) resets timer
 */
export const LearningGoalAccordion: React.FC<LearningGoalAccordionProps> = React.memo(
  ({
    id,
    title,
    icon,
    badge,
    children,
    defaultOpen = false,
    autoFoldTimeoutSeconds = LEARNING_GOAL_AUTO_FOLD_SECONDS,
    autoTimeout = true,
    className = "",
    testId,
  }) => {
    const pinKey = `yt_learning_goal_pinned_${id}`;
    const [pinned, setPinned] = useState<boolean>(() => {
      try {
        if (typeof window !== "undefined") {
          return localStorage.getItem(pinKey) === "1";
        }
      } catch {
        // ignore storage errors
      }
      return false;
    });

    const [open, setOpen] = useState<boolean>(pinned ? true : defaultOpen);
    const [timeLeft, setTimeLeft] = useState<number>(autoFoldTimeoutSeconds);
    const startTimeRef = useRef<number>(Date.now());

    const markActivity = () => {
      startTimeRef.current = Date.now();
      setTimeLeft(autoFoldTimeoutSeconds);
    };

    useEffect(() => {
      if (!open || pinned || !autoTimeout) return;

      startTimeRef.current = Date.now();
      setTimeLeft(autoFoldTimeoutSeconds);

      const interval = window.setInterval(() => {
        const elapsed = (Date.now() - startTimeRef.current) / 1000;
        const remaining = Math.max(0, autoFoldTimeoutSeconds - elapsed);
        setTimeLeft(remaining);

        if (remaining <= 0) {
          window.clearInterval(interval);
          setOpen(false);
        }
      }, 100);

      return () => window.clearInterval(interval);
    }, [open, pinned, autoTimeout, autoFoldTimeoutSeconds]);

    const togglePinned = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setPinned((p) => {
        const next = !p;
        try {
          localStorage.setItem(pinKey, next ? "1" : "0");
        } catch {
          // ignore storage errors
        }
        return next;
      });
    };

    const actualTestId = testId || `learning-goal-accordion-${id}`;
    const theme = resolveLearningGoalAccordionTheme(id);

    const showTimeout = autoTimeout && open && !pinned;

    return (
      <details
        data-testid={actualTestId}
        data-learning-goal-accordion={id}
        data-accordion-color={theme.tagColor}
        open={open}
        onPointerDown={markActivity}
        onKeyDown={markActivity}
        onFocus={markActivity}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className={`group min-w-0 max-w-full overflow-hidden rounded-lg border shadow-xs transition-all [overflow-anchor:none] ${theme.panelBg} ${theme.borderLeft} ${className}`}
      >
        <summary
          data-testid={`learning-goal-summary-${id}`}
          className={`flex flex-wrap sm:flex-nowrap cursor-pointer list-none items-start sm:items-center gap-x-2 gap-y-1.5 p-2.5 marker:hidden [&::-webkit-details-marker]:hidden transition-colors select-none min-w-0 max-w-full ${theme.summaryBg}`}
        >
          <ChevronDown
            aria-hidden="true"
            className={`size-4 transition-transform duration-200 shrink-0 mt-0.5 sm:mt-0 order-1 ${theme.iconText || "text-muted-foreground"} ${
              open ? "rotate-180" : ""
            }`}
          />

          <div className="flex items-start sm:items-center gap-2 flex-1 min-w-0 sm:mr-auto order-1">
            {icon && (
              <span className={`shrink-0 mt-0.5 sm:mt-0 ${theme.iconText || "text-primary"}`}>
                {icon}
              </span>
            )}
            <span
              data-testid={`learning-goal-title-${id}`}
              className={`font-semibold text-xs leading-snug whitespace-normal break-words sm:truncate ${theme.titleText || "text-foreground"}`}
            >
              {title}
            </span>
            <span
              data-testid={`learning-goal-color-dot-${id}`}
              className={`hidden sm:inline-block size-2 rounded-full shrink-0 ${theme.dotBg}`}
              aria-hidden="true"
            />
          </div>

          {(badge || showTimeout) && (
            <div className="order-3 sm:order-2 basis-full sm:basis-auto pl-6 sm:pl-0 flex flex-wrap sm:flex-nowrap items-center gap-1.5 min-w-0 max-w-full sm:shrink-0">
              {badge && <div className="min-w-0 max-w-full overflow-hidden">{badge}</div>}

              {/* Auto-folded timeout countdown with hourglass & progress bar */}
              {showTimeout && (
                <div
                  data-testid={`learning-goal-timeout-${id}`}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-muted/70 border border-border/50 text-[10px] text-muted-foreground font-mono shrink-0"
                  title={`Auto-folds in ${Math.ceil(timeLeft)}s without interaction`}
                >
                  <Hourglass
                    data-testid={`learning-goal-hourglass-${id}`}
                    className="size-3 text-amber-500 animate-pulse shrink-0"
                    aria-hidden="true"
                  />
                  <div className="w-10 h-1.5 bg-muted-foreground/20 rounded-full overflow-hidden shrink-0">
                    <div
                      data-testid={`learning-goal-timeout-progress-${id}`}
                      className="h-full bg-amber-500 transition-all duration-100 ease-linear rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, (timeLeft / autoFoldTimeoutSeconds) * 100))}%`,
                      }}
                    />
                  </div>
                  <span
                    data-testid={`learning-goal-countdown-${id}`}
                    className="tabular-nums font-bold text-foreground/80"
                  >
                    {Math.ceil(timeLeft)}s
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Pin Button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-testid={`learning-goal-pin-${id}`}
            aria-pressed={pinned}
            onClick={togglePinned}
            aria-label={pinned ? `Unpin ${title}` : `Pin ${title}`}
            title={
              pinned
                ? "Pinned open (stays open)"
                : autoTimeout
                  ? "Pin to stay open (otherwise auto-folds in 10s)"
                  : "Pin to keep open across reloads"
            }
            className={`h-6 w-6 rounded shrink-0 order-2 sm:order-3 ml-auto sm:ml-0 ${pinned ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}
          >
            {pinned ? (
              <Pin className="h-3 w-3" aria-hidden="true" />
            ) : (
              <PinOff className="h-3 w-3" aria-hidden="true" />
            )}
          </Button>
        </summary>

        {open && (
          <div
            data-testid={`learning-goal-content-${id}`}
            className="border-t border-border/50 p-2.5 pt-2 space-y-2 text-xs"
          >
            {children}
          </div>
        )}
      </details>
    );
  },
);
