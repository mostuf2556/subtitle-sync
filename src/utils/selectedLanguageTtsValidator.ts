import { ALL_KNOWN_LANGUAGES } from "@/utils/appSettings";
import { LANGS } from "@/lib/subtitles";
import { isAndroidNativeTtsAvailable, isWebSpeechTtsAvailable } from "@/utils/nativeTtsDiagnostic";
import {
  getLanguageVoices,
  matchesLanguageCode,
  normalizeLanguageCode,
  setCachedVoices,
} from "@/utils/speechVoiceUtils";
import { logStateMachineAction, logTTS } from "@/utils/logBuffer";

export type LanguageSelectionRole = "base" | "primary" | "target" | "spoken";

export type TtsLanguageValidationStatus =
  "pass" | "warning" | "missing_data" | "unsupported" | "error";

export interface SelectedLanguageInputEntry {
  code: string;
  roles: LanguageSelectionRole[];
}

export interface CollectSelectedLanguagesParams {
  baseLanguage?: string;
  primaryTtsLang?: string;
  targetLanguages?: string[];
  spokenLanguages?: Record<string, boolean> | string[];
}

export interface TtsLanguageScanOptions extends CollectSelectedLanguagesParams {
  isAndroidHint?: boolean;
  rates?: Record<string, number>;
  voiceSelections?: Record<string, string>;
  blacklistedLanguages?: Record<string, boolean> | string[];
  useAlternativeTts?: boolean;
  alternativeTtsMode?: "fallback_only" | "always";
  alternativeTtsValidated?: boolean;
}

export interface AndroidRecommendedAppTarget {
  label: string;
  packageName: string;
  mode: "app" | "tts_settings" | "install_tts_data";
}

export interface TtsLanguageValidationItem {
  code: string;
  name: string;
  ttsTag: string;
  roles: LanguageSelectionRole[];
  isBlacklisted: boolean;
  rate: number;
  selectedVoiceUri: string | null;
  status: TtsLanguageValidationStatus;
  statusLabel: string;
  headline: string;
  details: string;
  voicesCount: number;
  localVoicesCount: number;
  networkVoicesCount: number;
  voiceNames: string[];
  localeTag: string;
  fixSuggestions: string[];
  recommendedAndroidApp: AndroidRecommendedAppTarget;
}

export interface TtsLanguageScanReport {
  scannedAt: number;
  platform: "android" | "web";
  hasNativeBridge: boolean;
  engineReady: boolean | null;
  defaultEngine: string;
  defaultEngineLabel: string;
  availableEngines: Array<{ name: string; label: string }>;
  summary: {
    total: number;
    pass: number;
    warning: number;
    missingData: number;
    unsupported: number;
    error: number;
    needsAttention: number;
  };
  results: TtsLanguageValidationItem[];
}

export interface AndroidExternalLaunchResult {
  launched: boolean;
  target: string;
  method: "native_bridge" | "intent_url" | "unsupported_web";
  message: string;
}

export const GOOGLE_TTS_PACKAGE = "com.google.android.tts";
export const GOOGLE_TTS_LABEL = "Speech Recognition & Synthesis from Google";
export const GOOGLE_TTS_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.google.android.tts";

interface NativeAndroidAvailabilityLangPayload {
  code?: string;
  status?: "available" | "missing_data" | "not_supported" | "not_ready";
  availabilityCode?: number;
  localeTag?: string;
  hasVoice?: boolean;
  voicesCount?: number;
  localVoicesCount?: number;
  networkVoicesCount?: number;
  voiceNames?: string[];
}

interface NativeAndroidAvailabilityPayload {
  ready?: boolean;
  defaultEngine?: string;
  defaultEngineLabel?: string;
  engines?: Array<{ name?: string; label?: string }>;
  languages?: Record<string, NativeAndroidAvailabilityLangPayload>;
}

function getLanguageDisplayMeta(code: string): { name: string; ttsTag: string } {
  const clean = (code || "").trim();
  const norm = normalizeLanguageCode(clean);
  const fromCatalog =
    ALL_KNOWN_LANGUAGES.find(
      (item) =>
        item.code.toLowerCase() === clean.toLowerCase() ||
        normalizeLanguageCode(item.code) === norm,
    ) ||
    LANGS.find(
      (item) =>
        item.code.toLowerCase() === clean.toLowerCase() ||
        normalizeLanguageCode(item.code) === norm,
    );

  if (fromCatalog) {
    return {
      name: fromCatalog.name,
      ttsTag: fromCatalog.tts || clean,
    };
  }
  return {
    name: clean.toUpperCase(),
    ttsTag: clean,
  };
}

function isCodeBlacklisted(
  code: string,
  blacklisted?: Record<string, boolean> | string[],
): boolean {
  if (!blacklisted) return false;
  if (Array.isArray(blacklisted)) {
    return blacklisted.some((c) => matchesLanguageCode(c, code));
  }
  if (blacklisted[code] === true) return true;
  return Object.entries(blacklisted).some(
    ([key, val]) => val === true && matchesLanguageCode(key, code),
  );
}

export function collectSelectedLanguages(
  params: CollectSelectedLanguagesParams,
): SelectedLanguageInputEntry[] {
  const map = new Map<string, SelectedLanguageInputEntry>();

  const addCode = (rawCode: string | undefined, role: LanguageSelectionRole) => {
    const clean = (rawCode || "").trim();
    if (!clean) return;
    const canonicalKey = clean.toLowerCase();
    const existing = map.get(canonicalKey);
    if (existing) {
      if (!existing.roles.includes(role)) {
        existing.roles.push(role);
      }
      return;
    }
    map.set(canonicalKey, {
      code: clean,
      roles: [role],
    });
  };

  if (Array.isArray(params.targetLanguages)) {
    params.targetLanguages.forEach((c) => addCode(c, "target"));
  }

  if (Array.isArray(params.spokenLanguages)) {
    params.spokenLanguages.forEach((c) => addCode(c, "spoken"));
  } else if (params.spokenLanguages && typeof params.spokenLanguages === "object") {
    Object.entries(params.spokenLanguages).forEach(([c, enabled]) => {
      if (enabled) addCode(c, "spoken");
    });
  }

  addCode(params.primaryTtsLang, "primary");
  addCode(params.baseLanguage, "base");

  if (map.size === 0) {
    addCode("en", "base");
  }

  return Array.from(map.values());
}

async function loadVoicesWithWait(
  synth: SpeechSynthesis,
  waitMs = 700,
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
      // ignore unsupported event listener
    }
    pollTimer = setInterval(checkVoices, 70);
    timeoutTimer = setTimeout(() => {
      finish(synth.getVoices?.() || []);
    }, waitMs);
  });
}

function buildAndroidFixSuggestions(
  code: string,
  langName: string,
  status: TtsLanguageValidationStatus,
  engineLabel: string,
  enginePkg: string,
  useAlternativeTts: boolean,
): { suggestions: string[]; target: AndroidRecommendedAppTarget } {
  const effectiveEngine = engineLabel || enginePkg || GOOGLE_TTS_LABEL;

  if (status === "missing_data") {
    return {
      suggestions: [
        `Download the offline voice pack for ${langName} (${code}) in Android Text-to-Speech settings.`,
        `Tap "Download Voice Data" or open ${effectiveEngine} → Install voice data → choose ${langName}.`,
        useAlternativeTts
          ? "External TTS fallback is enabled; downloading the offline voice still ensures instant native audio."
          : `Optionally enable External TTS (tts3) in Settings while ${langName} offline data finishes downloading.`,
      ],
      target: {
        label: `Install ${langName} Voice Data`,
        packageName: "install_tts_data",
        mode: "install_tts_data",
      },
    };
  }

  if (status === "unsupported") {
    return {
      suggestions: [
        `Active engine (${effectiveEngine}) does not support ${langName} (${code}).`,
        `Open Android TTS Settings and set Preferred engine to "${GOOGLE_TTS_LABEL}" (${GOOGLE_TTS_PACKAGE}).`,
        `If Google Speech Services is not installed yet, open it below to install & download ${langName} voices.`,
      ],
      target: {
        label: `Open ${GOOGLE_TTS_LABEL}`,
        packageName: GOOGLE_TTS_PACKAGE,
        mode: "app",
      },
    };
  }

  if (status === "error") {
    return {
      suggestions: [
        "Android TextToSpeech engine reported not ready.",
        `Open Android TTS Settings, select "${GOOGLE_TTS_LABEL}" as Preferred engine, and re-scan.`,
        "Ensure media volume is raised and a voice engine is installed on this Android device/emulator.",
      ],
      target: {
        label: "Open Android TTS Settings",
        packageName: enginePkg || GOOGLE_TTS_PACKAGE,
        mode: "tts_settings",
      },
    };
  }

  if (status === "warning") {
    return {
      suggestions: [
        `${langName} voice currently relies on a network connection or unverified voice pack.`,
        `Open ${effectiveEngine} / Install voice data to download an offline ${langName} voice for reliable playback.`,
      ],
      target: {
        label: `Manage ${langName} Voices`,
        packageName: "install_tts_data",
        mode: "install_tts_data",
      },
    };
  }

  return {
    suggestions: [
      `${langName} (${code}) is ready on ${effectiveEngine}. Use "Test Speak" to confirm audible output.`,
    ],
    target: {
      label: "Open TTS Engine Settings",
      packageName: enginePkg || GOOGLE_TTS_PACKAGE,
      mode: "tts_settings",
    },
  };
}

function buildWebFixSuggestions(
  code: string,
  langName: string,
  status: TtsLanguageValidationStatus,
  matchedVoicesCount: number,
  selectedVoiceUri: string | null,
  useAlternativeTts: boolean,
  isAndroidUa: boolean,
): { suggestions: string[]; target: AndroidRecommendedAppTarget } {
  if (status === "error") {
    return {
      suggestions: [
        "Web Speech API (window.speechSynthesis) is unavailable in this browser/WebView.",
        isAndroidUa
          ? "Open this experience in the Android App shell or open Android TTS Settings to configure speech output."
          : "Use Chrome/Edge/Safari with speech synthesis enabled, or enable External TTS (tts3) in Stage 4 Settings.",
      ],
      target: {
        label: "Open Android TTS App",
        packageName: GOOGLE_TTS_PACKAGE,
        mode: "app",
      },
    };
  }

  if (status === "unsupported" || status === "missing_data") {
    return {
      suggestions: [
        isAndroidUa
          ? `No ${langName} (${code}) voice found. Open Android TTS Settings → Install voice data → download ${langName}, or open "${GOOGLE_TTS_LABEL}".`
          : `No browser/OS speech voice found for ${langName} (${code}). Install the ${langName} speech pack in OS Accessibility / Language settings and restart your browser.`,
        useAlternativeTts
          ? "External TTS (tts3) is enabled and will pronounce this language when local Web Speech has no voice."
          : `Tip: Enable External TTS (tts3) in Stage 4 Settings as an immediate cloud fallback for ${langName}.`,
      ],
      target: {
        label: isAndroidUa ? `Install ${langName} Voice Data` : "Open Google Speech Services",
        packageName: GOOGLE_TTS_PACKAGE,
        mode: isAndroidUa ? "install_tts_data" : "app",
      },
    };
  }

  if (status === "warning") {
    const missingCustom = Boolean(selectedVoiceUri && matchedVoicesCount > 0);
    return {
      suggestions: missingCustom
        ? [
            `Saved voice (${selectedVoiceUri}) is unavailable, though ${matchedVoicesCount} other ${langName} voice(s) were found. Clear or re-pick voice in Learning Goals.`,
          ]
        : [
            useAlternativeTts
              ? `${langName} has no local device voice and relies on External TTS (tts3).`
              : `${langName} only matched cloud/network browser voices; offline playback may require installing a local OS voice.`,
          ],
      target: {
        label: "Open Android TTS Settings",
        packageName: GOOGLE_TTS_PACKAGE,
        mode: "tts_settings",
      },
    };
  }

  return {
    suggestions: [
      `${langName} (${code}) matched ${matchedVoicesCount} browser voice(s). Click "Test Speak" to verify audio playback.`,
    ],
    target: {
      label: "Open Android TTS Settings",
      packageName: GOOGLE_TTS_PACKAGE,
      mode: "tts_settings",
    },
  };
}

export async function scanSelectedLanguagesTts(
  options: TtsLanguageScanOptions = {},
): Promise<TtsLanguageScanReport> {
  const scannedAt = Date.now();
  const entries = collectSelectedLanguages(options);
  const win = typeof window !== "undefined" ? window : undefined;
  const shell = win?.AndroidNativeShell;
  const hasNativeBridge = Boolean(
    shell &&
    (typeof shell.isNativeShell === "function"
      ? shell.isNativeShell()
      : isAndroidNativeTtsAvailable()),
  );
  const isAndroidUa =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent || "");
  const platform: "android" | "web" = hasNativeBridge || options.isAndroidHint ? "android" : "web";

  const rates = options.rates || {};
  const voiceSelections = options.voiceSelections || {};
  const useAlternativeTts = Boolean(options.useAlternativeTts);

  let engineReady: boolean | null = null;
  let defaultEngine = platform === "android" ? GOOGLE_TTS_PACKAGE : "web-speech-api";
  let defaultEngineLabel = platform === "android" ? GOOGLE_TTS_LABEL : "Browser Web Speech API";
  let availableEngines: Array<{ name: string; label: string }> = [];

  const results: TtsLanguageValidationItem[] = [];

  if (platform === "android" && shell) {
    let nativePayload: NativeAndroidAvailabilityPayload | null = null;
    if (typeof shell.checkTtsLanguagesAvailability === "function") {
      try {
        const raw = shell.checkTtsLanguagesAvailability(JSON.stringify(entries.map((e) => e.code)));
        if (raw) {
          nativePayload = JSON.parse(raw) as NativeAndroidAvailabilityPayload;
        }
      } catch (err) {
        console.warn("Failed parsing checkTtsLanguagesAvailability:", err);
      }
    }

    if (nativePayload) {
      engineReady =
        typeof nativePayload.ready === "boolean"
          ? nativePayload.ready
          : typeof shell.isTtsReady === "function"
            ? Boolean(shell.isTtsReady())
            : true;
      defaultEngine = nativePayload.defaultEngine || GOOGLE_TTS_PACKAGE;
      defaultEngineLabel = nativePayload.defaultEngineLabel || defaultEngine;
      availableEngines = (nativePayload.engines || [])
        .filter((e) => e && (e.name || e.label))
        .map((e) => ({
          name: e.name || "",
          label: e.label || e.name || "",
        }));
    } else {
      try {
        engineReady = typeof shell.isTtsReady === "function" ? Boolean(shell.isTtsReady()) : true;
      } catch {
        engineReady = false;
      }
    }

    for (const entry of entries) {
      const meta = getLanguageDisplayMeta(entry.code);
      const nativeLang =
        nativePayload?.languages?.[entry.code] ||
        nativePayload?.languages?.[entry.code.toLowerCase()];
      const rate = rates[entry.code] ?? rates[meta.ttsTag] ?? 1.0;
      const selectedVoiceUri = voiceSelections[entry.code] || voiceSelections[meta.ttsTag] || null;
      const blacklisted = isCodeBlacklisted(entry.code, options.blacklistedLanguages);

      let status: TtsLanguageValidationStatus;
      let statusLabel: string;
      let headline: string;
      let details: string;

      const voicesCount = nativeLang?.voicesCount ?? 0;
      const localVoicesCount = nativeLang?.localVoicesCount ?? 0;
      const networkVoicesCount = nativeLang?.networkVoicesCount ?? 0;
      const voiceNames = Array.isArray(nativeLang?.voiceNames) ? nativeLang.voiceNames : [];
      const localeTag = nativeLang?.localeTag || meta.ttsTag;

      if (!engineReady || nativeLang?.status === "not_ready") {
        status = "error";
        statusLabel = "Engine Not Ready";
        headline = "Android TextToSpeech engine is not initialized or missing.";
        details = `Default engine: ${defaultEngineLabel}`;
      } else if (!nativeLang) {
        status = "warning";
        statusLabel = "Update APK Check";
        headline = "Native bridge connected (legacy APK lacks per-language scanner).";
        details = `Engine ready (${defaultEngineLabel}). Use "Test Speak" to confirm ${meta.name}.`;
      } else if (nativeLang.status === "missing_data") {
        status = "missing_data";
        statusLabel = "Missing Voice Data";
        headline = `Android TTS lacks offline voice data for ${meta.name} (${localeTag}).`;
        details = `${defaultEngineLabel} returned LANG_MISSING_DATA (${voicesCount} voices).`;
      } else if (nativeLang.status === "not_supported") {
        status = "unsupported";
        statusLabel = "Not Supported";
        headline = `${meta.name} (${localeTag}) is not supported by ${defaultEngineLabel}.`;
        details = `Switch engine or install voice support in Android TTS Settings.`;
      } else if (voicesCount > 0 && localVoicesCount === 0 && networkVoicesCount > 0) {
        status = "warning";
        statusLabel = "Network Only";
        headline = `${meta.name} has ${networkVoicesCount} network voice(s) only (no offline pack).`;
        details = `${defaultEngineLabel} · Locale ${localeTag}`;
      } else {
        status = "pass";
        statusLabel = "Ready";
        headline =
          voicesCount > 0
            ? `${meta.name} ready with ${voicesCount} Android voice${voicesCount === 1 ? "" : "s"}.`
            : `${meta.name} supported by ${defaultEngineLabel}.`;
        details = `${defaultEngineLabel} · Locale ${localeTag}${
          voiceNames[0] ? ` · ${voiceNames[0]}` : ""
        }`;
      }

      const { suggestions, target } = buildAndroidFixSuggestions(
        entry.code,
        meta.name,
        status,
        defaultEngineLabel,
        defaultEngine,
        useAlternativeTts,
      );

      results.push({
        code: entry.code,
        name: meta.name,
        ttsTag: meta.ttsTag,
        roles: entry.roles,
        isBlacklisted: blacklisted,
        rate,
        selectedVoiceUri,
        status,
        statusLabel,
        headline,
        details,
        voicesCount,
        localVoicesCount,
        networkVoicesCount,
        voiceNames,
        localeTag,
        fixSuggestions: suggestions,
        recommendedAndroidApp: target,
      });
    }
  } else {
    const webAvailable = isWebSpeechTtsAvailable();
    const synth = webAvailable ? win!.speechSynthesis : null;
    const allVoices = synth ? await loadVoicesWithWait(synth) : [];
    engineReady = webAvailable;

    for (const entry of entries) {
      const meta = getLanguageDisplayMeta(entry.code);
      const rate = rates[entry.code] ?? rates[meta.ttsTag] ?? 1.0;
      const selectedVoiceUri = voiceSelections[entry.code] || voiceSelections[meta.ttsTag] || null;
      const blacklisted = isCodeBlacklisted(entry.code, options.blacklistedLanguages);

      const matched = webAvailable ? getLanguageVoices(allVoices, entry.code, false) : [];
      const localVoicesCount = matched.filter((v) => v.localService).length;
      const networkVoicesCount = matched.filter((v) => !v.localService).length;
      const voiceNames = matched.map((v) => `${v.name} (${v.lang})`);
      const selectedVoiceFound = selectedVoiceUri
        ? matched.some((v) => v.voiceURI === selectedVoiceUri || v.name === selectedVoiceUri)
        : true;

      let status: TtsLanguageValidationStatus;
      let statusLabel: string;
      let headline: string;
      let details: string;

      if (!webAvailable) {
        status = "error";
        statusLabel = "API Unavailable";
        headline = "Browser Web Speech API is not supported in this runtime.";
        details = "window.speechSynthesis is unavailable.";
      } else if (matched.length === 0) {
        if (useAlternativeTts) {
          status = "warning";
          statusLabel = "External TTS Only";
          headline = `No browser voice for ${meta.name}; External TTS fallback will be used.`;
          details = `Web Speech voices: 0 · External TTS (${options.alternativeTtsMode || "fallback_only"}) active.`;
        } else {
          status = "missing_data";
          statusLabel = "No Voice Installed";
          headline = `No speech voice installed for ${meta.name} (${entry.code}).`;
          details = `Checked ${allVoices.length} installed browser voices — 0 matched ${meta.ttsTag}.`;
        }
      } else if (selectedVoiceUri && !selectedVoiceFound) {
        status = "warning";
        statusLabel = "Saved Voice Missing";
        headline = `Saved voice missing for ${meta.name}, ${matched.length} fallback voice(s) available.`;
        details = `Matched: ${matched[0]?.name || meta.ttsTag}`;
      } else if (localVoicesCount === 0 && networkVoicesCount > 0) {
        status = "warning";
        statusLabel = "Cloud Voice Only";
        headline = `${meta.name} has ${networkVoicesCount} online voice(s) only.`;
        details = `${matched[0]?.name || meta.ttsTag} (${matched[0]?.lang || entry.code})`;
      } else {
        status = "pass";
        statusLabel = "Ready";
        headline = `${meta.name} ready with ${matched.length} installed voice${matched.length === 1 ? "" : "s"}.`;
        details = `${matched[0]?.name || meta.ttsTag} (${matched[0]?.lang || entry.code})`;
      }

      const { suggestions, target } = buildWebFixSuggestions(
        entry.code,
        meta.name,
        status,
        matched.length,
        selectedVoiceUri,
        useAlternativeTts,
        isAndroidUa || Boolean(options.isAndroidHint),
      );

      results.push({
        code: entry.code,
        name: meta.name,
        ttsTag: meta.ttsTag,
        roles: entry.roles,
        isBlacklisted: blacklisted,
        rate,
        selectedVoiceUri,
        status,
        statusLabel,
        headline,
        details,
        voicesCount: matched.length,
        localVoicesCount,
        networkVoicesCount,
        voiceNames,
        localeTag: matched[0]?.lang || meta.ttsTag,
        fixSuggestions: suggestions,
        recommendedAndroidApp: target,
      });
    }
  }

  const summary = {
    total: results.length,
    pass: results.filter((r) => r.status === "pass").length,
    warning: results.filter((r) => r.status === "warning").length,
    missingData: results.filter((r) => r.status === "missing_data").length,
    unsupported: results.filter((r) => r.status === "unsupported").length,
    error: results.filter((r) => r.status === "error").length,
    needsAttention: results.filter((r) => r.status !== "pass").length,
  };

  logTTS(
    `TTS language scan (${platform}): ${summary.pass}/${summary.total} ready, ${summary.needsAttention} need attention`,
    {
      platform,
      defaultEngine,
      summary,
      languages: results.map((r) => ({ code: r.code, status: r.status, voices: r.voicesCount })),
    },
  );
  logStateMachineAction("TTS_SELECTED_LANGUAGES_SCANNED", {
    platform,
    total: summary.total,
    pass: summary.pass,
    needsAttention: summary.needsAttention,
  });

  return {
    scannedAt,
    platform,
    hasNativeBridge,
    engineReady,
    defaultEngine,
    defaultEngineLabel,
    availableEngines,
    summary,
    results,
  };
}

export function launchAndroidTtsSettings(): AndroidExternalLaunchResult {
  const win = typeof window !== "undefined" ? window : undefined;
  const shell = win?.AndroidNativeShell;
  if (shell && typeof shell.openTtsSettings === "function") {
    try {
      const ok = shell.openTtsSettings();
      logStateMachineAction("ANDROID_TTS_SETTINGS_LAUNCHED", { ok, via: "openTtsSettings" });
      return {
        launched: ok,
        target: "com.android.settings.TTS_SETTINGS",
        method: "native_bridge",
        message: ok
          ? "Opened Android Text-to-Speech Settings."
          : "Could not launch Android Text-to-Speech Settings directly. Open Device Settings → Accessibility / System → Text-to-speech output.",
      };
    } catch (err) {
      return {
        launched: false,
        target: "com.android.settings.TTS_SETTINGS",
        method: "native_bridge",
        message: `Failed launching Android TTS Settings: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  const isAndroidUa =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent || "");
  if (isAndroidUa && win?.location) {
    try {
      win.location.href = "intent:#Intent;action=com.android.settings.TTS_SETTINGS;end";
      return {
        launched: true,
        target: "com.android.settings.TTS_SETTINGS",
        method: "intent_url",
        message: "Requested Android Text-to-Speech Settings via intent.",
      };
    } catch {
      // fall through
    }
  }

  return {
    launched: false,
    target: "com.android.settings.TTS_SETTINGS",
    method: "unsupported_web",
    message:
      "Android TTS Settings shortcut runs inside the Android APK/device. On Android, go to Settings → System (or Accessibility) → Text-to-speech output.",
  };
}

export function launchAndroidExternalTtsApp(
  packageName: string = GOOGLE_TTS_PACKAGE,
): AndroidExternalLaunchResult {
  const target = (packageName || "").trim() || GOOGLE_TTS_PACKAGE;
  const win = typeof window !== "undefined" ? window : undefined;
  const shell = win?.AndroidNativeShell;

  if (shell && typeof shell.openExternalTtsApp === "function") {
    try {
      const ok = shell.openExternalTtsApp(target);
      logStateMachineAction("ANDROID_EXTERNAL_TTS_APP_LAUNCHED", {
        ok,
        target,
        via: "openExternalTtsApp",
      });
      return {
        launched: ok,
        target,
        method: "native_bridge",
        message: ok
          ? target === "install_tts_data"
            ? "Opened Android TTS voice pack downloader."
            : `Opened Android TTS app (${target}).`
          : `Could not open ${target}. Try opening Android TTS Settings instead.`,
      };
    } catch (err) {
      return {
        launched: false,
        target,
        method: "native_bridge",
        message: `Failed opening external TTS app (${target}): ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  if (shell && typeof shell.openInBrowser === "function") {
    const storeUrl =
      target === "install_tts_data"
        ? GOOGLE_TTS_PLAY_STORE_URL
        : `https://play.google.com/store/apps/details?id=${encodeURIComponent(target)}`;
    const ok = shell.openInBrowser(storeUrl);
    return {
      launched: ok,
      target,
      method: "native_bridge",
      message: ok
        ? `Opened Play Store listing for ${target}.`
        : "Unable to launch external browser for Google Speech Services.",
    };
  }

  const isAndroidUa =
    typeof navigator !== "undefined" && /android/i.test(navigator.userAgent || "");
  if (isAndroidUa && win?.location) {
    const pkg = target === "install_tts_data" ? GOOGLE_TTS_PACKAGE : target;
    win.location.href = `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}`;
    return {
      launched: true,
      target: pkg,
      method: "intent_url",
      message: `Opening ${GOOGLE_TTS_LABEL} (${pkg}) in Play Store.`,
    };
  }

  return {
    launched: false,
    target,
    method: "unsupported_web",
    message: `On Android, install or configure "${GOOGLE_TTS_LABEL}" (${GOOGLE_TTS_PACKAGE}) from Google Play / System TTS Settings.`,
  };
}
