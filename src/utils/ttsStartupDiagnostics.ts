import type { TtsLanguageScanReport } from "@/utils/selectedLanguageTtsValidator";

export interface TtsStartupIssueSummary {
  hasIssue: boolean;
  severity: "ok" | "warning" | "error";
  title: string;
  description: string;
  affectedLanguages: string[];
  canRetry: boolean;
}

/**
 * Safely warms up browser speechSynthesis (resumes paused queue & triggers async voice loading)
 * to mitigate first-run cold-start silence in Chromium / Android WebView.
 */
export function warmUpDeviceTts(): void {
  if (typeof window === "undefined") return;
  try {
    if ("speechSynthesis" in window && window.speechSynthesis) {
      const synth = window.speechSynthesis;
      if (synth.paused) {
        synth.resume();
      }
      // Calling getVoices() triggers asynchronous voice catalog loading in Chromium/Safari.
      synth.getVoices?.();
    }
  } catch {
    // ignore speechSynthesis warmup errors
  }
}

/**
 * Summarizes a device TTS language scan report into a user-friendly alert summary.
 */
export function summarizeTtsStartupStatus(
  report: TtsLanguageScanReport | null,
  initError?: string | null,
): TtsStartupIssueSummary {
  if (initError && initError.trim().length > 0) {
    return {
      hasIssue: true,
      severity: "error",
      title: "Device TTS failed to initialize",
      description: `${initError}. Tap Retry TTS to re-bind the speech engine without restarting the app.`,
      affectedLanguages: [],
      canRetry: true,
    };
  }

  if (!report) {
    return {
      hasIssue: false,
      severity: "ok",
      title: "TTS ready",
      description: "",
      affectedLanguages: [],
      canRetry: false,
    };
  }

  if (report.engineReady === false) {
    return {
      hasIssue: true,
      severity: "error",
      title:
        report.platform === "android"
          ? "Android TTS engine is not ready"
          : "Device TTS engine is unavailable",
      description:
        report.platform === "android"
          ? "The speech engine did not finish initializing on cold start. Tap Retry TTS to wake it up without restarting the app."
          : "SpeechSynthesis reported unavailable or returned no voices yet. Tap Retry TTS to reload device voices.",
      affectedLanguages: report.results
        .filter((item) => item.status !== "pass" && !item.isBlacklisted)
        .map((item) => item.name),
      canRetry: true,
    };
  }

  const issueItems = report.results.filter((item) => item.status !== "pass" && !item.isBlacklisted);
  if (issueItems.length === 0) {
    return {
      hasIssue: false,
      severity: "ok",
      title: "TTS ready",
      description: "",
      affectedLanguages: [],
      canRetry: false,
    };
  }

  const hasSevere = issueItems.some(
    (item) =>
      item.status === "error" || item.status === "missing_data" || item.status === "unsupported",
  );
  const affectedNames = issueItems.map((item) => item.name);
  const listText = affectedNames.slice(0, 3).join(", ");
  const extraCount = affectedNames.length > 3 ? ` +${affectedNames.length - 3} more` : "";

  return {
    hasIssue: true,
    severity: hasSevere ? "error" : "warning",
    title: hasSevere
      ? `TTS voice issue detected (${issueItems.length})`
      : `TTS needs attention (${issueItems.length})`,
    description: `Check device voice data for ${listText}${extraCount}. Retry TTS if the engine just warmed up.`,
    affectedLanguages: affectedNames,
    canRetry: true,
  };
}
