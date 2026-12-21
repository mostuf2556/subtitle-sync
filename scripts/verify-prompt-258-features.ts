import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { summarizeTtsStartupStatus } from "../src/utils/ttsStartupDiagnostics.ts";
import { buildTtsPlaybackQueue } from "../src/utils/ttsPlaybackQueue.ts";
import type { TtsLanguageScanReport } from "../src/utils/selectedLanguageTtsValidator.ts";
import type { TtsPlayHistoryEntry } from "../src/utils/ttsPlayHistory.ts";

console.log("=== Verify Prompt 258: Tasks 495, 496, 497 ===");

// ------------------------------------------------------------------
// Task 495: Startup TTS status summary & Android cold-start fix
// ------------------------------------------------------------------
const baseReport: TtsLanguageScanReport = {
  scannedAt: Date.now(),
  platform: "android",
  hasNativeBridge: true,
  engineReady: true,
  defaultEngine: "com.google.android.tts",
  defaultEngineLabel: "Speech Services by Google",
  availableEngines: [],
  summary: {
    total: 1,
    pass: 1,
    warning: 0,
    missingData: 0,
    unsupported: 0,
    error: 0,
    needsAttention: 0,
  },
  results: [],
};

assert.equal(
  summarizeTtsStartupStatus(baseReport, null).hasIssue,
  false,
  "Healthy TTS scan report should not raise a startup alert",
);

const notReadySummary = summarizeTtsStartupStatus({ ...baseReport, engineReady: false }, null);
assert.equal(notReadySummary.hasIssue, true);
assert.equal(notReadySummary.severity, "error");
assert.equal(notReadySummary.canRetry, true);

const initErrorSummary = summarizeTtsStartupStatus(baseReport, "TTS init failed (status=-1)");
assert.equal(initErrorSummary.hasIssue, true);
assert.equal(initErrorSummary.severity, "error");
assert.ok(initErrorSummary.description.includes("TTS init failed"));

const mainActivity = fs.readFileSync(
  path.resolve("android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt"),
  "utf8",
);
assert.ok(mainActivity.includes("initializeTextToSpeech(forceRestart"), "MainActivity must support forceRestart re-init");
assert.ok(mainActivity.includes("dispatchNativeTtsInitStatus"), "MainActivity must notify JS of init status");
assert.ok(mainActivity.includes("fun retryTtsInitialization(): Boolean"), "MainActivity must expose retryTtsInitialization()");
assert.ok(mainActivity.includes("fun getTtsLastInitError(): String"), "MainActivity must expose getTtsLastInitError()");
assert.ok(mainActivity.includes("ttsInitRetryCount < maxTtsInitRetries"), "MainActivity must auto-retry on cold-start init failure");
assert.ok(
  mainActivity.includes("if ((!isTtsReady || textToSpeech == null) && !isTtsInitializing)"),
  "MainActivity speak() must re-init when textToSpeech is non-null but unready",
);

const indexSrc = fs.readFileSync(path.resolve("src/routes/index.tsx"), "utf8");
assert.ok(indexSrc.includes("runStartupTtsCheck"), "index.tsx must run startup TTS check");
assert.ok(indexSrc.includes("window.onNativeTTSInitStatus"), "index.tsx must subscribe to native TTS init status");
assert.ok(indexSrc.includes("TtsStartupStatusAlert"), "index.tsx must render TtsStartupStatusAlert");

// ------------------------------------------------------------------
// Task 496: User Mode add/remove language & comparison view
// ------------------------------------------------------------------
const userModeSrc = fs.readFileSync(
  path.resolve("src/components/user-mode/UserModeView.tsx"),
  "utf8",
);
assert.ok(userModeSrc.includes("user-mode-selected-languages"), "UserModeView must show selected language chips");
assert.ok(userModeSrc.includes("user-mode-remove-lang-"), "UserModeView must provide remove button on selected chips");
assert.ok(userModeSrc.includes("user-mode-toggle-lang-"), "UserModeView must provide explicit Add/Remove buttons in catalog");
assert.ok(userModeSrc.includes("user-mode-view-compare-btn"), "UserModeView must provide comparison view toggle");
assert.ok(userModeSrc.includes("UserModeComparisonView"), "UserModeView must render UserModeComparisonView");
assert.ok(
  indexSrc.includes("if (selectedAlternativeTtsLang === langCode)"),
  "handleToggleUserLearningLanguage must fall back active language when removing the active one",
);

// ------------------------------------------------------------------
// Task 497: Future (upcoming) and played TTS-play queue
// ------------------------------------------------------------------
const historyEntry: TtsPlayHistoryEntry = {
  id: "h1",
  timestamp: 1700000000000,
  formattedTime: new Date(1700000000000).toISOString(),
  videoId: "L2Ryrr6txwA",
  videoTitle: "Demo",
  videoTimeSec: 1.5,
  rowIndex: 0,
  sentence: "Hello world.",
  playedText: "Hola mundo.",
  spokenLang: "es",
  baseLang: "en",
  translationText: "Hola mundo.",
  translationLang: "es",
  ttsProvider: "native",
  source: "auto_playback",
};

const queue = buildTtsPlaybackQueue({
  videoId: "L2Ryrr6txwA",
  baseLanguage: "en",
  spokenLanguages: ["es"],
  languageNames: { en: "English", es: "Spanish" },
  primaryTtsLang: "es",
  ttsRatios: { es: 1 },
  activeRowIndex: 1,
  speakingRow: 1,
  speakingLang: "es",
  rows: [
    { start: 1000, end: 3000, texts: { en: "Hello world.", es: "Hola mundo." } },
    { start: 3500, end: 6000, texts: { en: "How are you?", es: "¿Cómo estás?" } },
    { start: 6500, end: 9000, texts: { en: "See you soon.", es: "Hasta pronto." } },
  ],
  historyEntries: [historyEntry],
});

assert.equal(queue.counts.total, 3, "Queue should contain 3 scheduled records");
assert.equal(queue.counts.played, 1, "Row 0 should be marked played");
assert.equal(queue.counts.playing, 1, "Row 1 should be marked playing");
assert.equal(queue.counts.upcoming, 1, "Row 2 should be marked upcoming");
assert.equal(queue.items[0].status, "played");
assert.equal(queue.items[0].playedViaHistory, true);
assert.equal(queue.items[1].status, "playing");
assert.equal(queue.items[2].status, "upcoming");

assert.ok(userModeSrc.includes("user-mode-aside-tab-queue"), "UserModeView must provide TTS Queue tab");
assert.ok(userModeSrc.includes("UserModeTtsQueuePanel"), "UserModeView must render UserModeTtsQueuePanel");

console.log("PASS: Prompt 258 Tasks 495, 496, and 497 verified.");
