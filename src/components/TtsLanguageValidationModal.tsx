import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Settings,
  Smartphone,
  Volume2,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  GOOGLE_TTS_PACKAGE,
  launchAndroidExternalTtsApp,
  launchAndroidTtsSettings,
  scanSelectedLanguagesTts,
  type AndroidExternalLaunchResult,
  type TtsLanguageScanReport,
  type TtsLanguageValidationItem,
  type TtsLanguageValidationStatus,
} from "@/utils/selectedLanguageTtsValidator";
import {
  checkNativeTtsNoFallback,
  type NativeTtsDiagnosticResult,
} from "@/utils/nativeTtsDiagnostic";

export interface TtsLanguageValidationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  baseLanguage: string;
  primaryTtsLang?: string;
  targetLanguages: string[];
  spokenLanguages?: Record<string, boolean> | string[];
  rates?: Record<string, number>;
  voiceSelections?: Record<string, string>;
  blacklistedLanguages?: Record<string, boolean> | string[];
  isAndroid?: boolean;
  useAlternativeTts?: boolean;
  alternativeTtsMode?: "fallback_only" | "always";
  onReportUpdated?: (report: TtsLanguageScanReport) => void;
  initialReport?: TtsLanguageScanReport | null;
  autoScanOnOpen?: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  base: "Default",
  primary: "Primary TTS",
  target: "Target",
  spoken: "Spoken",
};

function getStatusStyles(status: TtsLanguageValidationStatus): {
  card: string;
  badge: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case "pass":
      return {
        card: "border-emerald-500/35 bg-emerald-500/5",
        badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
        icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />,
      };
    case "warning":
      return {
        card: "border-amber-500/40 bg-amber-500/5",
        badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
        icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />,
      };
    case "missing_data":
      return {
        card: "border-orange-500/45 bg-orange-500/5",
        badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40",
        icon: <Download className="h-3.5 w-3.5 text-orange-500 shrink-0" />,
      };
    case "unsupported":
    case "error":
    default:
      return {
        card: "border-destructive/45 bg-destructive/5",
        badge: "bg-destructive/15 text-destructive border-destructive/35",
        icon: <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />,
      };
  }
}

export const TtsLanguageValidationModal: React.FC<TtsLanguageValidationModalProps> = ({
  open,
  onOpenChange,
  baseLanguage,
  primaryTtsLang,
  targetLanguages,
  spokenLanguages,
  rates,
  voiceSelections,
  blacklistedLanguages,
  isAndroid = false,
  useAlternativeTts = false,
  alternativeTtsMode = "fallback_only",
  onReportUpdated,
  initialReport = null,
  autoScanOnOpen = true,
}) => {
  const [report, setReport] = useState<TtsLanguageScanReport | null>(initialReport);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [testingLangCode, setTestingLangCode] = useState<string | null>(null);
  const [speakTests, setSpeakTests] = useState<Record<string, NativeTtsDiagnosticResult | null>>(
    {},
  );
  const [launchFeedback, setLaunchFeedback] = useState<AndroidExternalLaunchResult | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialReport) {
      setReport(initialReport);
    }
  }, [initialReport]);

  const handleScanAll = useCallback(async () => {
    if (isScanning) return;
    setIsScanning(true);
    setLaunchFeedback(null);
    try {
      const nextReport = await scanSelectedLanguagesTts({
        baseLanguage,
        primaryTtsLang,
        targetLanguages,
        spokenLanguages,
        rates,
        voiceSelections,
        blacklistedLanguages,
        isAndroidHint: isAndroid,
        useAlternativeTts,
        alternativeTtsMode,
      });
      setReport(nextReport);
      onReportUpdated?.(nextReport);
    } finally {
      setIsScanning(false);
    }
  }, [
    isScanning,
    baseLanguage,
    primaryTtsLang,
    targetLanguages,
    spokenLanguages,
    rates,
    voiceSelections,
    blacklistedLanguages,
    isAndroid,
    useAlternativeTts,
    alternativeTtsMode,
    onReportUpdated,
  ]);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      if (autoScanOnOpen) {
        void handleScanAll();
      }
    } else if (!open) {
      wasOpenRef.current = false;
    }
  }, [open, autoScanOnOpen, handleScanAll]);

  const handleTestSpeak = async (item: TtsLanguageValidationItem) => {
    if (testingLangCode) return;
    setTestingLangCode(item.code);
    try {
      const res = await checkNativeTtsNoFallback({
        target: report?.platform === "android" || isAndroid ? "android" : "web",
        lang: item.code,
        rate: item.rate || 1.0,
        timeoutMs: 8000,
      });
      setSpeakTests((prev) => ({
        ...prev,
        [item.code]: res,
      }));
    } finally {
      setTestingLangCode(null);
    }
  };

  const handleOpenAndroidSettings = () => {
    const res = launchAndroidTtsSettings();
    setLaunchFeedback(res);
  };

  const handleOpenExternalTtsApp = (packageOrMode?: string) => {
    const res = launchAndroidExternalTtsApp(
      packageOrMode || report?.defaultEngine || GOOGLE_TTS_PACKAGE,
    );
    setLaunchFeedback(res);
  };

  const handleQuickFixAction = (item: TtsLanguageValidationItem) => {
    if (item.recommendedAndroidApp.mode === "tts_settings") {
      handleOpenAndroidSettings();
    } else if (item.recommendedAndroidApp.mode === "install_tts_data") {
      handleOpenExternalTtsApp("install_tts_data");
    } else {
      handleOpenExternalTtsApp(item.recommendedAndroidApp.packageName);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="tts-language-validation-modal"
        className="w-[calc(100vw-1rem)] max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden p-4 sm:p-6 gap-3"
      >
        <DialogHeader className="text-left space-y-1 pr-6 shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg flex-wrap">
            <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0" />
            <span>TTS Validation — Selected Languages</span>
            {report && (
              <Badge
                variant="outline"
                data-testid="tts-scan-platform-badge"
                className="text-[10px] font-mono"
              >
                {report.platform === "android" ? "Android Native TTS" : "Web Speech API"}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            Scan all selected languages in 1 click to check installed voices, review per-language
            fixes, and open Android TTS setup apps directly.
          </DialogDescription>
        </DialogHeader>

        {/* Top 1-Click Scan Controls & Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-2.5 shrink-0">
          <Button
            type="button"
            size="sm"
            data-testid="btn-scan-all-tts-languages"
            disabled={isScanning}
            onClick={() => void handleScanAll()}
            className="h-8 px-3 text-xs font-semibold gap-1.5"
          >
            {isScanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Scanning Languages…</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {report ? `Re-scan All (${report.summary.total})` : "Scan All Languages"}
                </span>
              </>
            )}
          </Button>

          {report && (
            <div
              data-testid="tts-scan-summary-pills"
              className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono"
            >
              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="h-3 w-3" />
                <span>{report.summary.pass} Ready</span>
              </span>
              {report.summary.needsAttention > 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300 font-semibold">
                  <AlertCircle className="h-3 w-3" />
                  <span>{report.summary.needsAttention} Needs Fix</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Android External TTS Setup App & Settings Launcher Bar */}
        <div
          data-testid="android-tts-external-actions"
          className="flex flex-wrap items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/5 p-2.5 text-xs shrink-0"
        >
          <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 mr-1">
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>Android TTS Setup:</span>
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="btn-open-android-external-tts-app"
            onClick={() => handleOpenExternalTtsApp()}
            className="h-7 px-2.5 text-[11px] gap-1 border-sky-500/40 bg-background hover:bg-sky-500/10"
            title="Open the external Android TTS app (Google Speech Recognition & Synthesis / active engine)"
          >
            <ExternalLink className="h-3 w-3 text-sky-500" />
            <span>Open External TTS App</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="btn-open-android-install-tts-data"
            onClick={() => handleOpenExternalTtsApp("install_tts_data")}
            className="h-7 px-2.5 text-[11px] gap-1 border-orange-500/40 bg-background hover:bg-orange-500/10"
            title="Open Android voice data installer to download language speech packs"
          >
            <Download className="h-3 w-3 text-orange-500" />
            <span>Download Voices</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="btn-open-android-tts-settings"
            onClick={handleOpenAndroidSettings}
            className="h-7 px-2.5 text-[11px] gap-1 border-border bg-background hover:bg-muted"
            title="Open Android System Text-to-Speech output settings"
          >
            <Settings className="h-3 w-3 text-muted-foreground" />
            <span>TTS Settings</span>
          </Button>

          {launchFeedback && (
            <div
              data-testid="android-tts-launch-feedback"
              className={`w-full mt-1 rounded border px-2 py-1 text-[11px] ${
                launchFeedback.launched
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {launchFeedback.message}
            </div>
          )}
        </div>

        {/* Per-Language Results List */}
        <div
          data-testid="tts-language-validation-results-list"
          className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1"
        >
          {!report && isScanning && (
            <div className="flex items-center justify-center py-8 text-xs text-muted-foreground gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Checking selected languages against TTS engine…</span>
            </div>
          )}

          {report && report.results.length === 0 && (
            <div className="rounded-lg border border-border p-4 text-center text-xs text-muted-foreground">
              No languages are currently selected. Add a target or spoken language and scan again.
            </div>
          )}

          {report?.results.map((item) => {
            const styles = getStatusStyles(item.status);
            const speakResult = speakTests[item.code];
            const isTestingThis = testingLangCode === item.code;

            return (
              <div
                key={item.code}
                data-testid={`tts-lang-validation-card-${item.code}`}
                data-status={item.status}
                className={`rounded-lg border p-3 space-y-2 transition-colors ${styles.card}`}
              >
                {/* Header Row: Name + Roles + Status Badge + Test Speak */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {styles.icon}
                      <span className="font-semibold text-sm text-foreground">{item.name}</span>
                      <span className="rounded bg-background/80 border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                        {item.code}
                      </span>
                      {item.roles.map((role) => (
                        <span
                          key={role}
                          className="rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] font-medium"
                        >
                          {ROLE_LABELS[role] || role}
                        </span>
                      ))}
                      {item.isBlacklisted && (
                        <span className="rounded-full bg-destructive/10 text-destructive px-1.5 py-0.5 text-[10px] font-medium">
                          Blacklisted
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-foreground font-medium">{item.headline}</p>
                    <p className="text-[11px] text-muted-foreground font-mono break-words">
                      {item.details}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span
                      data-testid={`tts-lang-status-${item.code}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${styles.badge}`}
                    >
                      {item.statusLabel}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid={`btn-test-speak-lang-${item.code}`}
                      disabled={Boolean(testingLangCode)}
                      onClick={() => void handleTestSpeak(item)}
                      className="h-7 px-2 text-[11px] gap-1"
                    >
                      {isTestingThis ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Volume2 className="h-3 w-3 text-primary" />
                      )}
                      <span>Test Speak</span>
                    </Button>
                  </div>
                </div>

                {/* Live Audio Probe Feedback */}
                {speakResult && (
                  <div
                    data-testid={`tts-lang-speak-result-${item.code}`}
                    className={`rounded border px-2.5 py-1.5 text-[11px] font-mono ${
                      speakResult.status === "passed"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-destructive/35 bg-destructive/10 text-destructive"
                    }`}
                  >
                    {speakResult.summary}
                  </div>
                )}

                {/* Actionable Fix Suggestions & Direct External App CTA */}
                {item.fixSuggestions.length > 0 && (
                  <div
                    data-testid={`tts-lang-fix-suggestions-${item.code}`}
                    className="rounded-md border border-border/70 bg-background/70 p-2.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground">
                        <Wrench className="h-3 w-3 text-primary" />
                        <span>{item.status === "pass" ? "Troubleshooting Tip" : "How to Fix"}</span>
                      </span>

                      {item.status !== "pass" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          data-testid={`btn-fix-lang-android-${item.code}`}
                          onClick={() => handleQuickFixAction(item)}
                          className="h-6 px-2 text-[10.5px] gap-1 font-medium"
                        >
                          <ExternalLink className="h-2.5 w-2.5" />
                          <span>{item.recommendedAndroidApp.label}</span>
                        </Button>
                      )}
                    </div>

                    <ul className="space-y-1 text-[11px] text-muted-foreground list-disc pl-4">
                      {item.fixSuggestions.map((step, idx) => (
                        <li key={idx} className="leading-snug">
                          {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 shrink-0 sm:justify-between">
          <span className="text-[10.5px] font-mono text-muted-foreground">
            {report
              ? `Engine: ${report.defaultEngineLabel} · Checked ${new Date(
                  report.scannedAt,
                ).toLocaleTimeString()}`
              : "Click Scan All Languages to run diagnostics."}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="btn-close-tts-validation-modal"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
