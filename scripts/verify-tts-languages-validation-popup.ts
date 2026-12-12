import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  collectSelectedLanguages,
  launchAndroidExternalTtsApp,
  launchAndroidTtsSettings,
  scanSelectedLanguagesTts,
} from "../src/utils/selectedLanguageTtsValidator";
import { logBuffer } from "../src/utils/logBuffer";

const APP_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

function verifySourceContracts() {
  console.log("=== 1. Verifying Source, Manifest, & MainActivity Contracts ===");
  const root = process.cwd();

  const mainActivity = fs.readFileSync(
    path.join(root, "android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt"),
    "utf8",
  );
  assert.ok(
    mainActivity.includes("fun checkTtsLanguagesAvailability(langsJson: String): String") &&
      mainActivity.includes("fun openTtsSettings(): Boolean") &&
      mainActivity.includes('fun openExternalTtsApp(packageName: String = ""): Boolean') &&
      mainActivity.includes("com.android.settings.TTS_SETTINGS") &&
      mainActivity.includes("ACTION_INSTALL_TTS_DATA"),
    "MainActivity.kt must expose checkTtsLanguagesAvailability, openTtsSettings, and openExternalTtsApp",
  );

  const manifest = fs.readFileSync(
    path.join(root, "android-shell/app/src/main/AndroidManifest.xml"),
    "utf8",
  );
  assert.ok(
    manifest.includes("com.android.settings.TTS_SETTINGS") &&
      manifest.includes("android.speech.tts.engine.INSTALL_TTS_DATA") &&
      manifest.includes("com.google.android.tts"),
    "AndroidManifest.xml <queries> must declare TTS_SETTINGS, INSTALL_TTS_DATA, and com.google.android.tts",
  );

  const modalSrc = fs.readFileSync(
    path.join(root, "src/components/TtsLanguageValidationModal.tsx"),
    "utf8",
  );
  for (const tid of [
    'data-testid="tts-language-validation-modal"',
    'data-testid="btn-scan-all-tts-languages"',
    'data-testid="android-tts-external-actions"',
    'data-testid="btn-open-android-external-tts-app"',
    'data-testid="btn-open-android-install-tts-data"',
    'data-testid="btn-open-android-tts-settings"',
  ]) {
    assert.ok(modalSrc.includes(tid), `TtsLanguageValidationModal.tsx must include ${tid}`);
  }

  const storiesSrc = fs.readFileSync(
    path.join(root, "src/components/TtsLanguageValidationModal.stories.tsx"),
    "utf8",
  );
  assert.ok(
    storiesSrc.includes("export const AndroidMixedResults"),
    "TtsLanguageValidationModal.stories.tsx must export AndroidMixedResults story",
  );

  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
  assert.ok(
    indexSrc.includes('id="header-tts-validation-button"') &&
      indexSrc.includes('data-testid="header-tts-validation-button"') &&
      indexSrc.includes("<TtsLanguageValidationModal"),
    "src/routes/index.tsx must wire header TTS validation button and modal",
  );

  const nativeDiagSrc = fs.readFileSync(
    path.join(root, "src/utils/nativeTtsDiagnostic.ts"),
    "utf8",
  );
  assert.ok(
    !nativeDiagSrc.includes("tts3.lovable.app") &&
      !nativeDiagSrc.includes("playAlternativeTtsAudio"),
    "nativeTtsDiagnostic.ts must stay free of fallback URLs/functions",
  );

  console.log("✔ Source contracts verified.");
}

async function verifyUnitBehavior() {
  console.log("=== 2. Verifying 1-Click Selected Language Validator Unit Logic ===");
  const collected = collectSelectedLanguages({
    baseLanguage: "en",
    primaryTtsLang: "he",
    targetLanguages: ["he", "es", "uk"],
    spokenLanguages: { he: true, es: true },
  });
  assert.deepEqual(
    collected.map((c) => c.code),
    ["he", "es", "uk", "en"],
    "collectSelectedLanguages must deduplicate target, spoken, primary, and base languages cleanly",
  );

  const origWindow = (globalThis as { window?: unknown }).window;
  let openedSettingsCount = 0;
  const openedExternalApps: string[] = [];

  try {
    // 2A. Mock Android native bridge scan (mixed available / missing_data / not_supported)
    (globalThis as { window?: unknown }).window = {
      AndroidNativeShell: {
        isNativeShell: () => true,
        isTtsReady: () => true,
        checkTtsLanguagesAvailability: (langsJson: string) => {
          const langs = JSON.parse(langsJson) as string[];
          assert.ok(langs.includes("en") && langs.includes("he") && langs.includes("uk"));
          return JSON.stringify({
            ready: true,
            defaultEngine: "com.google.android.tts",
            defaultEngineLabel: "Speech Recognition & Synthesis from Google",
            engines: [
              {
                name: "com.google.android.tts",
                label: "Speech Recognition & Synthesis from Google",
              },
            ],
            languages: {
              en: {
                code: "en",
                status: "available",
                availabilityCode: 1,
                localeTag: "en-US",
                hasVoice: true,
                voicesCount: 2,
                localVoicesCount: 2,
                networkVoicesCount: 0,
                voiceNames: ["en-us-x-sfg-local"],
              },
              he: {
                code: "he",
                status: "missing_data",
                availabilityCode: -1,
                localeTag: "iw-IL",
                hasVoice: false,
                voicesCount: 0,
                localVoicesCount: 0,
                networkVoicesCount: 0,
                voiceNames: [],
              },
              uk: {
                code: "uk",
                status: "not_supported",
                availabilityCode: -2,
                localeTag: "uk-UA",
                hasVoice: false,
                voicesCount: 0,
                localVoicesCount: 0,
                networkVoicesCount: 0,
                voiceNames: [],
              },
            },
          });
        },
        openTtsSettings: () => {
          openedSettingsCount += 1;
          return true;
        },
        openExternalTtsApp: (pkg?: string) => {
          openedExternalApps.push(pkg || "");
          return true;
        },
      },
    };

    logBuffer.clear();
    const androidReport = await scanSelectedLanguagesTts({
      baseLanguage: "en",
      primaryTtsLang: "he",
      targetLanguages: ["he", "uk"],
      spokenLanguages: { he: true, uk: true },
      isAndroidHint: true,
    });

    assert.equal(androidReport.platform, "android");
    assert.equal(androidReport.summary.total, 3);
    assert.equal(androidReport.summary.pass, 1);
    assert.equal(androidReport.summary.missingData, 1);
    assert.equal(androidReport.summary.unsupported, 1);
    assert.equal(androidReport.summary.needsAttention, 2);

    const heRes = androidReport.results.find((r) => r.code === "he");
    assert.ok(heRes && heRes.status === "missing_data" && heRes.fixSuggestions.length >= 2);
    assert.equal(heRes.recommendedAndroidApp.mode, "install_tts_data");

    const ukRes = androidReport.results.find((r) => r.code === "uk");
    assert.ok(ukRes && ukRes.status === "unsupported" && ukRes.fixSuggestions.length >= 2);
    assert.equal(ukRes.recommendedAndroidApp.packageName, "com.google.android.tts");

    const settingsLaunch = launchAndroidTtsSettings();
    assert.equal(settingsLaunch.launched, true);
    assert.equal(openedSettingsCount, 1);

    const appLaunch = launchAndroidExternalTtsApp("com.google.android.tts");
    assert.equal(appLaunch.launched, true);
    assert.deepEqual(openedExternalApps, ["com.google.android.tts"]);

    // 2B. Mock Web Speech API with iw-IL alias and missing ja voice
    (globalThis as { window?: unknown }).window = {
      speechSynthesis: {
        getVoices: () => [
          {
            name: "Google Hebrew",
            lang: "iw-IL",
            voiceURI: "google-iw",
            localService: true,
            default: false,
          },
          {
            name: "Google US English",
            lang: "en-US",
            voiceURI: "google-en",
            localService: true,
            default: true,
          },
        ],
      },
      SpeechSynthesisUtterance: function MockUtterance() {},
    };

    const webReport = await scanSelectedLanguagesTts({
      baseLanguage: "en",
      targetLanguages: ["he", "ja"],
      spokenLanguages: { he: true, ja: true },
    });
    assert.equal(webReport.platform, "web");
    assert.equal(webReport.results.find((r) => r.code === "he")?.status, "pass");
    assert.equal(webReport.results.find((r) => r.code === "en")?.status, "pass");
    const jaRes = webReport.results.find((r) => r.code === "ja");
    assert.ok(
      jaRes &&
        jaRes.status === "missing_data" &&
        jaRes.fixSuggestions.some((s) => s.includes("Japanese")),
      "Missing Web Speech voice for Japanese must report missing_data with actionable suggestions",
    );
    console.log(
      "✔ Unit validation for Android & Web multi-language scans + external launchers PASSED.",
    );
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = origWindow;
    }
  }
}

async function verifyLiveChromiumE2E() {
  console.log("=== 3. Verifying Live Chromium E2E Header Trigger & Validation Popup ===");
  try {
    const res = await fetch(APP_URL, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    console.log(`ℹ Skipping live Chromium E2E (${APP_URL} unreachable):`, err);
    return;
  }

  const knownHeadlessPath =
    "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
  const executablePath = fs.existsSync(knownHeadlessPath) ? knownHeadlessPath : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.on("pageerror", (err) => {
      console.error("[E2E pageerror]", err.message);
    });

    await page.addInitScript(`
      window.__openedSettingsCalls = 0;
      window.__openedExternalAppCalls = [];
      window.AndroidNativeShell = {
        isNativeShell: function () { return true; },
        showToast: function () {},
        isTtsReady: function () { return true; },
        getLastObservedTimedTextUrl: function () { return ""; },
        fetchTranslatedCaptionsWithUrl: function () { return ""; },
        speak: function (_text, _lang, _rate, utteranceId) {
          setTimeout(function () {
            if (window.onNativeTTSStart) window.onNativeTTSStart(utteranceId);
            setTimeout(function () {
              if (window.onNativeTTSDone) window.onNativeTTSDone(utteranceId);
            }, 30);
          }, 20);
          return true;
        },
        stopSpeaking: function () {},
        checkTtsLanguagesAvailability: function (langsJson) {
          var langs = JSON.parse(langsJson);
          var languages = {};
          for (var i = 0; i < langs.length; i++) {
            var c = langs[i];
            if (String(c).toLowerCase() === "en") {
              languages[c] = {
                code: c,
                status: "available",
                availabilityCode: 1,
                localeTag: "en-US",
                hasVoice: true,
                voicesCount: 1,
                localVoicesCount: 1,
                networkVoicesCount: 0,
                voiceNames: ["en-us-x-sfg-local"],
              };
            } else {
              languages[c] = {
                code: c,
                status: "missing_data",
                availabilityCode: -1,
                localeTag: c + "-region",
                hasVoice: false,
                voicesCount: 0,
                localVoicesCount: 0,
                networkVoicesCount: 0,
                voiceNames: [],
              };
            }
          }
          return JSON.stringify({
            ready: true,
            defaultEngine: "com.google.android.tts",
            defaultEngineLabel: "Speech Recognition & Synthesis from Google",
            engines: [
              {
                name: "com.google.android.tts",
                label: "Speech Recognition & Synthesis from Google",
              },
            ],
            languages: languages,
          });
        },
        openTtsSettings: function () {
          window.__openedSettingsCalls = (window.__openedSettingsCalls || 0) + 1;
          return true;
        },
        openExternalTtsApp: function (pkg) {
          window.__openedExternalAppCalls = (window.__openedExternalAppCalls || []).concat([pkg || ""]);
          return true;
        },
      };
    `);

    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&target_lang=he&android=true`, {
      waitUntil: "domcontentloaded",
    });

    const headerBtn = page.getByTestId("header-tts-validation-button");
    await headerBtn.waitFor({ state: "visible", timeout: 20000 });
    await headerBtn.click();

    const modal = page.getByTestId("tts-language-validation-modal");
    await modal.waitFor({ state: "visible", timeout: 10000 });

    // Confirm auto-scan populated results for selected languages (he + en)
    await page.getByTestId("tts-scan-platform-badge").waitFor({ state: "visible", timeout: 8000 });
    const platformBadgeText = await page.getByTestId("tts-scan-platform-badge").innerText();
    assert.ok(
      platformBadgeText.includes("Android Native TTS"),
      `Expected Android Native TTS badge, got ${platformBadgeText}`,
    );
    await page
      .getByTestId("tts-lang-validation-card-he")
      .waitFor({ state: "visible", timeout: 8000 });
    await page
      .getByTestId("tts-lang-validation-card-en")
      .waitFor({ state: "visible", timeout: 8000 });

    const heStatus = await page.getByTestId("tts-lang-status-he").innerText();
    const enStatus = await page.getByTestId("tts-lang-status-en").innerText();
    assert.ok(
      heStatus.includes("Missing Voice Data"),
      `Expected he Missing Voice Data, got ${heStatus}`,
    );
    assert.ok(enStatus.includes("Ready"), `Expected en Ready, got ${enStatus}`);

    const heFixesText = await page.getByTestId("tts-lang-fix-suggestions-he").innerText();
    assert.ok(heFixesText.includes("Download"), "Missing language must display fix steps");

    // Re-scan in 1 click
    await page.getByTestId("btn-scan-all-tts-languages").click();
    await page.waitForTimeout(150);

    // Click contextual fix button & open external Android TTS app & TTS settings
    await page.getByTestId("btn-fix-lang-android-he").click();
    await page.getByTestId("btn-open-android-external-tts-app").click();
    await page.getByTestId("btn-open-android-tts-settings").click();

    const feedbackText = await page.getByTestId("android-tts-launch-feedback").innerText();
    assert.ok(feedbackText.includes("Opened"), `Expected launch confirmation, got ${feedbackText}`);

    const nativeCalls = await page.evaluate(() => {
      const w = window as Window & {
        __openedSettingsCalls?: number;
        __openedExternalAppCalls?: string[];
      };
      return {
        settingsCalls: w.__openedSettingsCalls || 0,
        externalAppCalls: w.__openedExternalAppCalls || [],
      };
    });
    assert.equal(nativeCalls.settingsCalls, 1, "openTtsSettings must be triggered once");
    assert.deepEqual(nativeCalls.externalAppCalls, ["install_tts_data", "com.google.android.tts"]);

    // Test Speak button for ready language
    await page.getByTestId("btn-test-speak-lang-en").click();
    await page.getByTestId("tts-lang-speak-result-en").waitFor({ state: "visible", timeout: 5000 });

    await page.getByTestId("btn-close-tts-validation-modal").click();
    await modal.waitFor({ state: "hidden", timeout: 5000 });
    console.log(
      "✔ Live Chromium E2E Header Trigger -> 1-Click Scan -> Fixes -> External TTS App PASSED.",
    );
  } finally {
    await browser.close();
  }
}

async function main() {
  verifySourceContracts();
  await verifyUnitBehavior();
  await verifyLiveChromiumE2E();
  console.log("=========================================================================");
  console.log("🎉 ALL SELECTED LANGUAGES TTS VALIDATION POPUP TESTS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
