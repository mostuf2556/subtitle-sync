import { logError, logStateMachineAction, logTTS, logWarn } from "@/utils/logBuffer";
import {
  getSampleTextForLanguage,
  matchesLanguageCode,
  normalizeLanguageCode,
  setCachedVoices,
} from "@/utils/speechVoiceUtils";

export const EARLY_FALLBACK_WATCHDOG_MS = 1800;
export const DEFAULT_NATIVE_DIAGNOSTIC_TIMEOUT_MS = 20000;

export type NativeTtsTargetPlatform = "auto" | "android" | "web";

export interface NativeTtsDiagnosticOptions {
  target?: NativeTtsTargetPlatform;
  lang?: string;
  rate?: number;
  text?: string;
  timeoutMs?: number;
  onPhaseChange?: (phase: string) => void;
}

export interface NativeTtsDiagnosticResult {
  platform: "android" | "web";
  status: "passed" | "failed" | "unavailable" | "cancelled";
  lang: string;
  text: string;
  fallbackUsed: false;
  startLatencyMs: number | null;
  totalDurationMs: number;
  wouldTriggerEarlyFallback: boolean;
  androidReadyAtCall: boolean | null;
  voicesCount: number | null;
  matchedVoiceName: string | null;
  matchedVoiceLang: string | null;
  error: string | null;
  summary: string;
}

let activeDiagnosticStopper: (() => void) | null = null;

export function isAndroidNativeTtsAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.AndroidNativeShell?.speak === "function";
}

export function isWebSpeechTtsAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    Boolean(window.speechSynthesis) &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

export function isNativeTtsDiagnosticRunning(): boolean {
  return activeDiagnosticStopper !== null;
}

export function stopActiveNativeTtsDiagnostic(): void {
  const stopper = activeDiagnosticStopper;
  activeDiagnosticStopper = null;
  if (stopper) {
    stopper();
  }
}

async function loadWebSpeechVoicesWithoutFallback(
  synth: SpeechSynthesis,
  maxWaitMs = 800,
): Promise<SpeechSynthesisVoice[]> {
  const initial = synth.getVoices?.() || [];
  if (initial.length > 0) {
    setCachedVoices(initial);
    return initial;
  }

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
      try {
        synth.removeEventListener?.("voiceschanged", checkVoices);
      } catch {
        // ignore listener cleanup errors
      }
    };

    const finish = (list: SpeechSynthesisVoice[]) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (list.length > 0) {
        setCachedVoices(list);
      }
      resolve(list);
    };

    const checkVoices = () => {
      const next = synth.getVoices?.() || [];
      if (next.length > 0) {
        finish(next);
      }
    };

    try {
      synth.addEventListener?.("voiceschanged", checkVoices);
    } catch {
      // ignore if addEventListener is unsupported
    }
    pollTimer = setInterval(checkVoices, 80);
    timeoutTimer = setTimeout(() => {
      finish(synth.getVoices?.() || []);
    }, maxWaitMs);
  });
}

function formatTimingNote(startLatencyMs: number | null): {
  wouldTriggerEarlyFallback: boolean;
  note: string;
} {
  if (startLatencyMs === null) {
    return { wouldTriggerEarlyFallback: false, note: "" };
  }
  if (startLatencyMs > EARLY_FALLBACK_WATCHDOG_MS) {
    return {
      wouldTriggerEarlyFallback: true,
      note: ` Start took ${startLatencyMs}ms (>${EARLY_FALLBACK_WATCHDOG_MS}ms), so normal playback's early fallback watchdog would have cancelled native TTS before it spoke.`,
    };
  }
  return {
    wouldTriggerEarlyFallback: false,
    note: "",
  };
}

export async function checkAndroidNativeTtsNoFallback(
  options: Omit<NativeTtsDiagnosticOptions, "target"> = {},
): Promise<NativeTtsDiagnosticResult> {
  stopActiveNativeTtsDiagnostic();

  const lang = (options.lang || "en").trim() || "en";
  const rate =
    typeof options.rate === "number" && Number.isFinite(options.rate)
      ? Math.max(0.25, Math.min(2.5, options.rate))
      : 1.0;
  const text = (options.text || getSampleTextForLanguage(lang)).trim();
  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_NATIVE_DIAGNOSTIC_TIMEOUT_MS;

  if (!isAndroidNativeTtsAvailable()) {
    const result: NativeTtsDiagnosticResult = {
      platform: "android",
      status: "unavailable",
      lang,
      text,
      fallbackUsed: false,
      startLatencyMs: null,
      totalDurationMs: 0,
      wouldTriggerEarlyFallback: false,
      androidReadyAtCall: null,
      voicesCount: null,
      matchedVoiceName: null,
      matchedVoiceLang: null,
      error: "AndroidNativeShell.speak is unavailable",
      summary:
        "Android Native TTS unavailable here (not running inside Android WebView bridge). No fallback used.",
    };
    logStateMachineAction("NATIVE_TTS_CHECK_UNAVAILABLE", {
      platform: "android",
      lang,
      fallbackUsed: false,
      reason: result.error,
    });
    return result;
  }

  const shell = window.AndroidNativeShell!;
  const startedAt = Date.now();
  let readyAtCall = false;
  try {
    readyAtCall = typeof shell.isTtsReady === "function" ? Boolean(shell.isTtsReady()) : true;
  } catch {
    readyAtCall = false;
  }

  options.onPhaseChange?.(
    readyAtCall
      ? `Calling AndroidNativeShell.speak(${lang}) with no fallback...`
      : `Calling AndroidNativeShell.speak(${lang}) during cold init (ready=false), no fallback...`,
  );

  logTTS("NATIVE_TTS_CHECK_STARTED", {
    platform: "android",
    lang,
    rate,
    readyAtCall,
    fallbackUsed: false,
    earlyWatchdogDisabled: true,
    textPreview: text.slice(0, 60),
  });

  const utteranceId = `diag-native-android-${lang}-${Date.now()}`;

  return new Promise<NativeTtsDiagnosticResult>((resolve) => {
    let settled = false;
    let speechStartAt: number | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const prevStart = window.onNativeTTSStart;
    const prevDone = window.onNativeTTSDone;
    const prevErr = window.onNativeTTSError;

    const restoreHandlers = () => {
      if (window.onNativeTTSStart === handleStart) {
        window.onNativeTTSStart = prevStart;
      }
      if (window.onNativeTTSDone === handleDone) {
        window.onNativeTTSDone = prevDone;
      }
      if (window.onNativeTTSError === handleErr) {
        window.onNativeTTSError = prevErr;
      }
    };

    const finish = (
      status: NativeTtsDiagnosticResult["status"],
      error: string | null,
      summary: string,
    ) => {
      if (settled) return;
      settled = true;
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      if (activeDiagnosticStopper === cancelCheck) {
        activeDiagnosticStopper = null;
      }
      restoreHandlers();

      const totalDurationMs = Math.max(0, Date.now() - startedAt);
      const startLatencyMs = speechStartAt !== null ? Math.max(0, speechStartAt - startedAt) : null;
      const timing = formatTimingNote(startLatencyMs);

      const result: NativeTtsDiagnosticResult = {
        platform: "android",
        status,
        lang,
        text,
        fallbackUsed: false,
        startLatencyMs,
        totalDurationMs,
        wouldTriggerEarlyFallback: timing.wouldTriggerEarlyFallback,
        androidReadyAtCall: readyAtCall,
        voicesCount: null,
        matchedVoiceName: null,
        matchedVoiceLang: null,
        error,
        summary: `${summary}${timing.note}`,
      };

      const logPayload = {
        platform: "android",
        status,
        lang,
        readyAtCall,
        startLatencyMs,
        totalDurationMs,
        wouldTriggerEarlyFallback: timing.wouldTriggerEarlyFallback,
        fallbackUsed: false,
        error,
      };
      logTTS("NATIVE_TTS_CHECK_FINISHED", logPayload);
      logStateMachineAction("NATIVE_TTS_CHECK_RESULT", logPayload);
      if (timing.wouldTriggerEarlyFallback) {
        logWarn("TTS-Play", "NATIVE_TTS_CHECK_EXCEEDED_EARLY_WATCHDOG", logPayload);
      } else if (status === "failed") {
        logError("TTS-Play", "Native Android TTS check failed (no fallback)", logPayload);
      }
      resolve(result);
    };

    const cancelCheck = () => {
      try {
        shell.stopSpeaking?.();
      } catch {
        // ignore stop errors
      }
      finish("cancelled", "Cancelled by user", "Android Native TTS check stopped.");
    };

    activeDiagnosticStopper = cancelCheck;

    const handleStart = (uid: string) => {
      if (uid === utteranceId) {
        if (speechStartAt === null) {
          speechStartAt = Date.now();
        }
        const latency = Math.max(0, speechStartAt - startedAt);
        options.onPhaseChange?.(`Android Native TTS speaking (started in ${latency}ms)...`);
      } else if (prevStart) {
        prevStart(uid);
      }
    };

    const handleDone = (uid: string) => {
      if (uid === utteranceId) {
        const total = Math.max(0, Date.now() - startedAt);
        const startLat = speechStartAt !== null ? Math.max(0, speechStartAt - startedAt) : total;
        finish(
          "passed",
          null,
          `Android Native TTS succeeded (${lang}, started in ${startLat}ms, finished in ${total}ms, no fallback).`,
        );
      } else if (prevDone) {
        prevDone(uid);
      }
    };

    const handleErr = (uid: string, errMsg?: string) => {
      if (uid === utteranceId) {
        const msg = errMsg || "Native Android TTS error";
        finish("failed", msg, `Android Native TTS failed (${lang}): ${msg}. No fallback used.`);
      } else if (prevErr) {
        prevErr(uid, errMsg);
      }
    };

    window.onNativeTTSStart = handleStart;
    window.onNativeTTSDone = handleDone;
    window.onNativeTTSError = handleErr;

    safetyTimer = setTimeout(() => {
      const elapsed = Math.max(0, Date.now() - startedAt);
      const errMsg =
        speechStartAt === null
          ? `No onNativeTTSStart received within ${timeoutMs}ms`
          : `Started after ${speechStartAt - startedAt}ms but no onNativeTTSDone within ${timeoutMs}ms`;
      finish(
        "failed",
        errMsg,
        `Android Native TTS timed out after ${elapsed}ms (${errMsg}). No fallback used.`,
      );
    }, timeoutMs);

    try {
      const accepted = shell.speak!(text, lang, rate, utteranceId);
      if (!accepted) {
        finish(
          "failed",
          "AndroidNativeShell.speak returned false",
          `AndroidNativeShell.speak(${lang}) returned false (engine not ready / rejected). No fallback used.`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      finish("failed", msg, `AndroidNativeShell.speak threw error: ${msg}. No fallback used.`);
    }
  });
}

export async function checkWebSpeechTtsNoFallback(
  options: Omit<NativeTtsDiagnosticOptions, "target"> = {},
): Promise<NativeTtsDiagnosticResult> {
  stopActiveNativeTtsDiagnostic();

  const lang = (options.lang || "en").trim() || "en";
  const rate =
    typeof options.rate === "number" && Number.isFinite(options.rate)
      ? Math.max(0.25, Math.min(2.5, options.rate))
      : 1.0;
  const text = (options.text || getSampleTextForLanguage(lang)).trim();
  const timeoutMs =
    typeof options.timeoutMs === "number" && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_NATIVE_DIAGNOSTIC_TIMEOUT_MS;

  if (!isWebSpeechTtsAvailable()) {
    const result: NativeTtsDiagnosticResult = {
      platform: "web",
      status: "unavailable",
      lang,
      text,
      fallbackUsed: false,
      startLatencyMs: null,
      totalDurationMs: 0,
      wouldTriggerEarlyFallback: false,
      androidReadyAtCall: null,
      voicesCount: 0,
      matchedVoiceName: null,
      matchedVoiceLang: null,
      error: "window.speechSynthesis is unavailable",
      summary:
        "Web Speech API (speechSynthesis) is not supported in this runtime. No fallback used.",
    };
    logStateMachineAction("NATIVE_TTS_CHECK_UNAVAILABLE", {
      platform: "web",
      lang,
      fallbackUsed: false,
      reason: result.error,
    });
    return result;
  }

  const synth = window.speechSynthesis;
  options.onPhaseChange?.(`Loading Web Speech voices for ${lang} (no fallback)...`);
  const voices = await loadWebSpeechVoicesWithoutFallback(synth);
  const matchedVoice = voices.find((v) => matchesLanguageCode(v.lang, lang)) || null;

  const startedAt = Date.now();
  options.onPhaseChange?.(
    matchedVoice
      ? `Speaking via Web Speech (${matchedVoice.name}, no fallback)...`
      : `Speaking via Web Speech (${lang}, 0 matching voices of ${voices.length}, no fallback)...`,
  );

  logTTS("NATIVE_TTS_CHECK_STARTED", {
    platform: "web",
    lang,
    rate,
    voicesCount: voices.length,
    matchedVoiceName: matchedVoice?.name || null,
    matchedVoiceLang: matchedVoice?.lang || null,
    fallbackUsed: false,
    earlyWatchdogDisabled: true,
    textPreview: text.slice(0, 60),
  });

  return new Promise<NativeTtsDiagnosticResult>((resolve) => {
    let settled = false;
    let speechStartAt: number | null = null;
    let safetyTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (
      status: NativeTtsDiagnosticResult["status"],
      error: string | null,
      summary: string,
    ) => {
      if (settled) return;
      settled = true;
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      if (activeDiagnosticStopper === cancelCheck) {
        activeDiagnosticStopper = null;
      }

      const totalDurationMs = Math.max(0, Date.now() - startedAt);
      const startLatencyMs = speechStartAt !== null ? Math.max(0, speechStartAt - startedAt) : null;
      const timing = formatTimingNote(startLatencyMs);

      const result: NativeTtsDiagnosticResult = {
        platform: "web",
        status,
        lang,
        text,
        fallbackUsed: false,
        startLatencyMs,
        totalDurationMs,
        wouldTriggerEarlyFallback: timing.wouldTriggerEarlyFallback,
        androidReadyAtCall: null,
        voicesCount: voices.length,
        matchedVoiceName: matchedVoice?.name || null,
        matchedVoiceLang: matchedVoice?.lang || null,
        error,
        summary: `${summary}${timing.note}`,
      };

      const logPayload = {
        platform: "web",
        status,
        lang,
        voicesCount: voices.length,
        matchedVoiceName: matchedVoice?.name || null,
        matchedVoiceLang: matchedVoice?.lang || null,
        startLatencyMs,
        totalDurationMs,
        wouldTriggerEarlyFallback: timing.wouldTriggerEarlyFallback,
        fallbackUsed: false,
        error,
      };
      logTTS("NATIVE_TTS_CHECK_FINISHED", logPayload);
      logStateMachineAction("NATIVE_TTS_CHECK_RESULT", logPayload);
      if (timing.wouldTriggerEarlyFallback) {
        logWarn("TTS-Play", "NATIVE_TTS_CHECK_EXCEEDED_EARLY_WATCHDOG", logPayload);
      } else if (status === "failed") {
        logError("TTS-Play", "Web Speech native TTS check failed (no fallback)", logPayload);
      }
      resolve(result);
    };

    const cancelCheck = () => {
      try {
        synth.cancel?.();
      } catch {
        // ignore cancel errors
      }
      finish("cancelled", "Cancelled by user", "Web Speech TTS check stopped.");
    };

    activeDiagnosticStopper = cancelCheck;

    const speakNow = () => {
      if (settled) return;
      try {
        if (synth.paused) {
          synth.resume?.();
        }
        const utterance = new window.SpeechSynthesisUtterance(text);
        utterance.rate = rate;
        utterance.volume = 1.0;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
          utterance.lang = matchedVoice.lang || normalizeLanguageCode(lang);
        } else {
          utterance.lang = normalizeLanguageCode(lang) || lang;
        }

        utterance.onstart = () => {
          if (speechStartAt === null) {
            speechStartAt = Date.now();
          }
          const latency = Math.max(0, speechStartAt - startedAt);
          options.onPhaseChange?.(`Web Speech speaking (started in ${latency}ms)...`);
        };
        utterance.onboundary = () => {
          if (speechStartAt === null) {
            speechStartAt = Date.now();
          }
        };
        utterance.onend = () => {
          const total = Math.max(0, Date.now() - startedAt);
          if (speechStartAt === null && !matchedVoice && total < 250) {
            finish(
              "failed",
              `Ended immediately in ${total}ms without onstart (${voices.length} voices, 0 matched ${lang})`,
              `Web Speech ended silently in ${total}ms without firing onstart (${voices.length} voices, 0 matched ${lang}). No fallback used.`,
            );
            return;
          }
          const startLat = speechStartAt !== null ? Math.max(0, speechStartAt - startedAt) : total;
          const voiceDesc = matchedVoice
            ? matchedVoice.name
            : `${lang} (${voices.length} total voices)`;
          finish(
            "passed",
            null,
            `Web Speech succeeded (${voiceDesc}, started in ${startLat}ms, finished in ${total}ms, no fallback).`,
          );
        };
        utterance.onerror = (evt) => {
          const errName =
            typeof evt === "object" && evt && "error" in evt
              ? String((evt as { error?: unknown }).error || "synthesis-error")
              : "synthesis-error";
          finish("failed", errName, `Web Speech error (${lang}): ${errName}. No fallback used.`);
        };

        safetyTimer = setTimeout(() => {
          const elapsed = Math.max(0, Date.now() - startedAt);
          const errMsg =
            speechStartAt === null
              ? `No onstart received within ${timeoutMs}ms (${voices.length} voices, matchedVoice=${matchedVoice?.name || "none"})`
              : `Started after ${speechStartAt - startedAt}ms but no onend within ${timeoutMs}ms`;
          finish(
            "failed",
            errMsg,
            `Web Speech timed out after ${elapsed}ms (${errMsg}). No fallback used.`,
          );
        }, timeoutMs);

        synth.speak(utterance);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        finish("failed", msg, `Web Speech threw error: ${msg}. No fallback used.`);
      }
    };

    try {
      const hadActive = Boolean(synth.speaking || synth.pending);
      if (hadActive) {
        synth.cancel?.();
        setTimeout(speakNow, 150);
      } else {
        speakNow();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      finish("failed", msg, `Web Speech initialization threw error: ${msg}. No fallback used.`);
    }
  });
}

export async function checkNativeTtsNoFallback(
  options: NativeTtsDiagnosticOptions = {},
): Promise<NativeTtsDiagnosticResult> {
  const target = options.target || "auto";
  if (target === "android") {
    return checkAndroidNativeTtsNoFallback(options);
  }
  if (target === "web") {
    return checkWebSpeechTtsNoFallback(options);
  }
  return isAndroidNativeTtsAvailable()
    ? checkAndroidNativeTtsNoFallback(options)
    : checkWebSpeechTtsNoFallback(options);
}
