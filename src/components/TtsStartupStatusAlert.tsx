import React from "react";
import { AlertTriangle, RefreshCw, ShieldAlert, X } from "lucide-react";
import type { TtsLanguageScanReport } from "@/utils/selectedLanguageTtsValidator";
import { summarizeTtsStartupStatus } from "@/utils/ttsStartupDiagnostics";

export interface TtsStartupStatusAlertProps {
  report: TtsLanguageScanReport | null;
  initError?: string | null;
  isChecking?: boolean;
  onRetry: () => void;
  onOpenDetails?: () => void;
  onDismiss: () => void;
  className?: string;
}

export const TtsStartupStatusAlert: React.FC<TtsStartupStatusAlertProps> = ({
  report,
  initError,
  isChecking = false,
  onRetry,
  onOpenDetails,
  onDismiss,
  className = "",
}) => {
  const summary = summarizeTtsStartupStatus(report, initError);
  if (!summary.hasIssue) return null;

  const isError = summary.severity === "error";

  return (
    <div
      role="alert"
      data-testid="tts-startup-status-alert"
      className={`rounded-xl border px-3.5 py-2.5 text-xs shadow-xs flex flex-wrap items-start justify-between gap-3 ${
        isError
          ? "border-destructive/40 bg-destructive/10 text-foreground"
          : "border-amber-500/40 bg-amber-500/10 text-foreground"
      } ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {isError ? (
          <ShieldAlert className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        )}
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold leading-snug">{summary.title}</p>
          <p className="text-[11px] text-muted-foreground leading-snug">{summary.description}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {summary.canRetry && (
          <button
            type="button"
            data-testid="tts-startup-retry-btn"
            disabled={isChecking}
            onClick={onRetry}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background hover:bg-muted px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${isChecking ? "animate-spin" : ""}`} />
            <span>{isChecking ? "Checking…" : "Retry TTS"}</span>
          </button>
        )}

        {onOpenDetails && (
          <button
            type="button"
            data-testid="tts-startup-details-btn"
            onClick={onOpenDetails}
            className="inline-flex items-center rounded-lg border border-border/80 bg-card hover:bg-muted px-2.5 py-1 text-[11px] font-medium transition-colors"
          >
            Check Languages
          </button>
        )}

        <button
          type="button"
          data-testid="tts-startup-dismiss-btn"
          aria-label="Dismiss TTS alert"
          onClick={onDismiss}
          className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
