import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  checkAndroidNativeTtsNoFallback,
  checkNativeTtsNoFallback,
  checkWebSpeechTtsNoFallback,
  EARLY_FALLBACK_WATCHDOG_MS,
  stopActiveNativeTtsDiagnostic,
} from "../src/utils/nativeTtsDiagnostic";
import { logBuffer } from "../src/utils/logBuffer";

console.log("=========================================================================");
console.log("🧪 Verifying Native TTS Check Menu Option (Android & Web, Zero Fallbacks)");
console.log("=========================================================================");

// -----------------------------------------------------------------------------
// 1. Source Contracts
// -----------------------------------------------------------------------------
console.log("1. Checking source contracts...");
const diagnosticSrc = fs.readFileSync(path.resolve("src/utils/nativeTtsDiagnostic.ts"), "utf-8");
assert.ok(
  !diagnosticSrc.includes("playAlternativeTtsAudio") &&
    !diagnosticSrc.includes("tts3.lovable.app") &&
    !diagnosticSrc.includes("translate_tts"),
  "nativeTtsDiagnostic.ts must never import or call TTS3 or Google Translate fallbacks",
);

const floatingBtnSrc = fs.readFileSync(
  path.resolve("src/components/FloatingDraggablePauseButton.tsx"),
  "utf-8",
);
for (const testId of [
  'data-testid="menu-option-check-native-tts"',
  'data-testid="btn-check-native-tts-android"',
  'data-testid="btn-check-native-tts-web"',
  'data-testid="btn-stop-check-native-tts"',
  'data-testid="native-tts-check-lang-select"',
  'data-testid="native-tts-check-result"',
  'data-testid="native-tts-early-fallback-warning"',
  'data-testid="explanation-check-native-tts"',
]) {
  assert.ok(
    floatingBtnSrc.includes(testId),
    `FloatingDraggablePauseButton.tsx must include ${testId}`,
  );
}

const storiesSrc = fs.readFileSync(
  path.resolve("src/components/FloatingDraggablePauseButton.stories.tsx"),
  "utf-8",
);
assert.ok(
  storiesSrc.includes("export const NativeTtsDiagnosticCheck"),
  "FloatingDraggablePauseButton.stories.tsx must export NativeTtsDiagnosticCheck story",
);

const indexSrc = fs.readFileSync(path.resolve("src/routes/index.tsx"), "utf-8");
assert.ok(
  indexSrc.includes("nativeTtsLang=") && indexSrc.includes("nativeTtsRate="),
  "src/routes/index.tsx must wire nativeTtsLang and nativeTtsRate to FloatingDraggablePauseButton",
);
console.log("✔ Source contracts verified.");

// -----------------------------------------------------------------------------
// 2. Runtime Unit Checks (Android & Web, No Fallbacks, Slow Start > 1800ms)
// -----------------------------------------------------------------------------
console.log("2. Running runtime checks for Android & Web without fallbacks...");

const origWindow = (globalThis as { window?: unknown }).window;
const origUtterance = (globalThis as { SpeechSynthesisUtterance?: unknown })
  .SpeechSynthesisUtterance;
const origFetch = globalThis.fetch;

try {
  let networkCalls = 0;
  globalThis.fetch = (async () => {
    networkCalls += 1;
    throw new Error("Zero-fallback diagnostic must never make network calls");
  }) as typeof fetch;

  // 2A. Unavailable Android check on Web
  (globalThis as { window?: unknown }).window = {};
  logBuffer.clear();
  const unavailAndroid = await checkAndroidNativeTtsNoFallback({ lang: "es", timeoutMs: 3000 });
  assert.equal(unavailAndroid.platform, "android");
  assert.equal(unavailAndroid.status, "unavailable");
  assert.equal(unavailAndroid.fallbackUsed, false);
  assert.equal(networkCalls, 0);
  console.log("✔ 2A: Unavailable Android bridge reports cleanly without Web/TTS3 fallback.");

  // 2B. Android Native TTS slow start (> 1800ms) succeeds with 0 stopSpeaking & 0 fallbacks
  let androidStops = 0;
  let webSpeechCalls = 0;
  const mockWinAndroid: Record<string, unknown> = {
    AndroidNativeShell: {
      isNativeShell: () => true,
      isTtsReady: () => true,
      speak: (_text: string, _lang: string, _rate: number, uid: string) => {
        setTimeout(() => {
          (mockWinAndroid.onNativeTTSStart as ((u: string) => void) | undefined)?.(uid);
          setTimeout(() => {
            (mockWinAndroid.onNativeTTSDone as ((u: string) => void) | undefined)?.(uid);
          }, 40);
        }, 1920);
        return true;
      },
      stopSpeaking: () => {
        androidStops += 1;
      },
    },
    speechSynthesis: {
      getVoices: () => [],
      speak: () => {
        webSpeechCalls += 1;
      },
    },
  };
  (globalThis as { window?: unknown }).window = mockWinAndroid;

  const slowAndroidRes = await checkNativeTtsNoFallback({
    target: "android",
    lang: "he",
    timeoutMs: 5000,
  });
  assert.equal(slowAndroidRes.platform, "android");
  assert.equal(slowAndroidRes.status, "passed");
  assert.equal(slowAndroidRes.fallbackUsed, false);
  assert.ok(
    (slowAndroidRes.startLatencyMs ?? 0) > EARLY_FALLBACK_WATCHDOG_MS,
    `Expected startLatencyMs > ${EARLY_FALLBACK_WATCHDOG_MS}, got ${slowAndroidRes.startLatencyMs}`,
  );
  assert.equal(slowAndroidRes.wouldTriggerEarlyFallback, true);
  assert.equal(androidStops, 0, "Slow Android native start must NOT be stopped at 1800ms");
  assert.equal(webSpeechCalls, 0, "Android check must NOT fall back to Web Speech");
  assert.equal(networkCalls, 0, "Android check must NOT fall back to TTS3");
  console.log(
    `✔ 2B: Android slow start (${slowAndroidRes.startLatencyMs}ms > 1800ms) passed with 0 cancellations & 0 fallbacks.`,
  );

  // 2C. Android Native TTS explicit error (-4) surfaces directly with 0 fallbacks
  mockWinAndroid.AndroidNativeShell = {
    isNativeShell: () => true,
    isTtsReady: () => true,
    speak: (_text: string, _lang: string, _rate: number, uid: string) => {
      setTimeout(() => {
        (mockWinAndroid.onNativeTTSError as ((u: string, msg?: string) => void) | undefined)?.(
          uid,
          "Error code: -4",
        );
      }, 40);
      return true;
    },
    stopSpeaking: () => {
      androidStops += 1;
    },
  };
  const failedAndroidRes = await checkAndroidNativeTtsNoFallback({
    target: undefined,
    lang: "es",
    timeoutMs: 3000,
  } as { lang: string; timeoutMs: number });
  assert.equal(failedAndroidRes.status, "failed");
  assert.equal(failedAndroidRes.fallbackUsed, false);
  assert.equal(failedAndroidRes.error, "Error code: -4");
  assert.equal(webSpeechCalls, 0);
  assert.equal(networkCalls, 0);
  console.log("✔ 2C: Android native error ('Error code: -4') surfaced directly without fallback.");

  // 2D. Web Speech slow start (> 1800ms) + async voiceschanged + iw/he alias succeeds without cancel
  let webCancelCalls = 0;
  let webVoicesLoaded = false;
  const voiceListeners = new Set<() => void>();
  let spokenVoiceUri = "";

  const mockSynth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () =>
      webVoicesLoaded
        ? [
            {
              name: "Mock Hebrew",
              lang: "iw-IL",
              voiceURI: "mock-iw-il",
              localService: true,
              default: false,
            },
          ]
        : [],
    addEventListener: (_evt: string, cb: () => void) => {
      voiceListeners.add(cb);
    },
    removeEventListener: (_evt: string, cb: () => void) => {
      voiceListeners.delete(cb);
    },
    cancel: () => {
      webCancelCalls += 1;
    },
    resume: () => {},
    speak: (u: { voice?: { voiceURI?: string }; onstart?: () => void; onend?: () => void }) => {
      spokenVoiceUri = u.voice?.voiceURI || "";
      setTimeout(() => {
        mockSynth.speaking = true;
        u.onstart?.();
        setTimeout(() => {
          mockSynth.speaking = false;
          u.onend?.();
        }, 40);
      }, 1920);
    },
  };

  class MockUtterance {
    text: string;
    lang = "";
    rate = 1;
    volume = 1;
    voice: unknown = null;
    onstart: (() => void) | null = null;
    onboundary: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: ((evt: { error?: string }) => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  (globalThis as { window?: unknown }).window = {
    speechSynthesis: mockSynth,
    SpeechSynthesisUtterance: MockUtterance,
  };
  (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance = MockUtterance;

  setTimeout(() => {
    webVoicesLoaded = true;
    for (const cb of voiceListeners) cb();
  }, 60);

  const slowWebRes = await checkWebSpeechTtsNoFallback({
    lang: "he",
    timeoutMs: 5000,
  });
  assert.equal(slowWebRes.platform, "web");
  assert.equal(slowWebRes.status, "passed");
  assert.equal(slowWebRes.fallbackUsed, false);
  assert.equal(spokenVoiceUri, "mock-iw-il");
  assert.ok(
    (slowWebRes.startLatencyMs ?? 0) > EARLY_FALLBACK_WATCHDOG_MS,
    `Expected Web startLatencyMs > ${EARLY_FALLBACK_WATCHDOG_MS}, got ${slowWebRes.startLatencyMs}`,
  );
  assert.equal(slowWebRes.wouldTriggerEarlyFallback, true);
  assert.equal(webCancelCalls, 0, "Slow Web Speech must NOT be cancelled at 1800ms");
  assert.equal(networkCalls, 0, "Web Speech check must NOT fall back to TTS3");
  console.log(
    `✔ 2D: Web Speech slow start (${slowWebRes.startLatencyMs}ms > 1800ms) passed with 0 cancels & 0 fallbacks.`,
  );

  // 2E. Web Speech error + Stop/Cancel mid-flight
  mockSynth.speak = (u: { onerror?: (evt: { error?: string }) => void }) => {
    setTimeout(() => {
      u.onerror?.({ error: "not-allowed" });
    }, 30);
  };
  const failedWebRes = await checkNativeTtsNoFallback({
    target: "web",
    lang: "en",
    timeoutMs: 3000,
  });
  assert.equal(failedWebRes.status, "failed");
  assert.equal(failedWebRes.error, "not-allowed");
  assert.equal(failedWebRes.fallbackUsed, false);

  mockSynth.speak = () => {
    // intentionally never fires onstart/onend until stopped
  };
  const pendingCancelPromise = checkWebSpeechTtsNoFallback({
    lang: "en",
    timeoutMs: 5000,
  });
  setTimeout(() => {
    stopActiveNativeTtsDiagnostic();
  }, 50);
  const cancelledRes = await pendingCancelPromise;
  assert.equal(cancelledRes.status, "cancelled");
  assert.ok(webCancelCalls >= 1, "Stop must cancel active speechSynthesis");

  const entries = logBuffer.getEntries();
  assert.ok(
    entries.some((e) => e.message.includes("NATIVE_TTS_CHECK_STARTED")),
    "logBuffer must record NATIVE_TTS_CHECK_STARTED",
  );
  assert.ok(
    entries.some((e) => e.message.includes("NATIVE_TTS_CHECK_EXCEEDED_EARLY_WATCHDOG")),
    "logBuffer must record NATIVE_TTS_CHECK_EXCEEDED_EARLY_WATCHDOG when start > 1800ms",
  );
  console.log("✔ 2E: Web error, user cancellation, and Log Viewer diagnostics verified.");
} finally {
  globalThis.fetch = origFetch;
  if (origWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = origWindow;
  }
  if (origUtterance === undefined) {
    delete (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
  } else {
    (globalThis as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance = origUtterance;
  }
}

console.log("=========================================================================");
console.log("🎉 ALL NATIVE TTS CHECK MENU OPTION TESTS PASSED!");
console.log("=========================================================================");
