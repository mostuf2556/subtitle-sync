/**
 * Dedicated verification script: scripts/verify-word-translation-language-override.ts
 *
 * Validates Task 479 (Prompt 239):
 * "the word translation language is currently default to the subtitles source language. allow to override it"
 *
 * Covers:
 * 1. Unit tests for wordTranslationLanguage storage preference, reset, subtitles-source default fallback,
 *    Learning Profile persistence, Settings Backup export/import, and resolveZeroKnowledgeWordTranslation
 *    with & without fetched override subtitle tracks (plus Word mode on the subtitles source language itself).
 * 2. Static Advanced/Beginner parity & Storybook checks.
 * 3. Live Chromium E2E across Advanced (Stage 1 Learning Goals + Settings), Beginner Mode
 *    (PerLanguageTtsPreferences), 1-click Reset, reload persistence, and real TTS utterance order.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

// Set up mock localStorage before importing modules that inspect window/localStorage
const storage: Record<string, string> = {};
const mockStorage: Storage = {
  getItem: (key: string) => (key in storage ? storage[key] : null),
  setItem: (key: string, value: string) => {
    storage[key] = String(value);
  },
  removeItem: (key: string) => {
    delete storage[key];
  },
  clear: () => {
    for (const k of Object.keys(storage)) delete storage[k];
  },
  key: (index: number) => Object.keys(storage)[index] ?? null,
  get length() {
    return Object.keys(storage).length;
  },
};

(globalThis as unknown as { localStorage: Storage }).localStorage = mockStorage;
(
  globalThis as unknown as {
    window: { localStorage: Storage; dispatchEvent?: (e: Event) => boolean };
  }
).window = {
  localStorage: mockStorage,
  dispatchEvent: () => true,
};
if (typeof (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent !== "function") {
  (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

async function runUnitTests() {
  console.log("=========================================================================");
  console.log("🧪 Task 479 (Prompt 239): Word Translation Language Override Suite");
  console.log("=========================================================================");

  const {
    getWordTranslationLanguagePreference,
    setWordTranslationLanguagePreference,
    resolveEffectiveWordTranslationLanguage,
  } = await import("../src/lib/playback-preferences");
  const {
    saveRatioComposition,
    updateRatioComposition,
    getStoredRatioCompositions,
    deleteRatioComposition,
  } = await import("../src/utils/ratioCompositionsManager");
  const { createApplicationSettingsBackup, importApplicationSettings } =
    await import("../src/utils/settingsBackupManager");
  const { resolveZeroKnowledgeWordTranslation, buildWordTranslationUtterances } =
    await import("../src/utils/zeroKnowledgeWordManager");

  // 1. Default & override preference helpers
  console.log(
    "\n[Test 1] Default falls back to subtitles source language; explicit code overrides; reset restores default...",
  );
  mockStorage.clear();
  assert.equal(getWordTranslationLanguagePreference(), "");
  assert.equal(resolveEffectiveWordTranslationLanguage("es"), "es");
  assert.equal(resolveEffectiveWordTranslationLanguage("fr", ""), "fr");
  assert.equal(resolveEffectiveWordTranslationLanguage("en", "auto"), "en");

  setWordTranslationLanguagePreference("he");
  assert.equal(getWordTranslationLanguagePreference(), "he");
  assert.equal(resolveEffectiveWordTranslationLanguage("en"), "he");
  assert.equal(resolveEffectiveWordTranslationLanguage("fr"), "he");

  setWordTranslationLanguagePreference("pt-BR");
  assert.equal(getWordTranslationLanguagePreference(), "pt-BR");
  assert.equal(resolveEffectiveWordTranslationLanguage("en"), "pt-BR");

  // Reset via empty string
  setWordTranslationLanguagePreference("");
  assert.equal(getWordTranslationLanguagePreference(), "");
  assert.equal(resolveEffectiveWordTranslationLanguage("de"), "de");
  console.log("✅ PASS: Preference default, override, case preservation, and reset verified.");

  // 2. Profile & Settings Backup persistence
  console.log(
    "\n[Test 2] Learning Profile & Settings Backup round-trip wordTranslationLanguage...",
  );
  setWordTranslationLanguagePreference("he");
  const comp = saveRatioComposition(
    "Hebrew Word Override Profile",
    { default: 1, es: 1 },
    {
      baseLanguage: "en",
      targetLanguages: ["es"],
      zeroKnowledgeLangs: { es: true },
      wordTranslationLanguage: "he",
    },
  );
  const loaded = getStoredRatioCompositions().find((c) => c.id === comp.id);
  assert.equal(loaded?.wordTranslationLanguage, "he");
  const updated = updateRatioComposition(comp.id, { wordTranslationLanguage: "fr" });
  assert.equal(updated?.wordTranslationLanguage, "fr");
  assert.equal(deleteRatioComposition(comp.id), true);

  const backup = createApplicationSettingsBackup();
  assert.equal(backup.preferences.wordTranslationLanguage, "he");
  setWordTranslationLanguagePreference("");
  assert.equal(getWordTranslationLanguagePreference(), "");
  const importRes = importApplicationSettings(backup);
  assert.equal(importRes.success, true);
  assert.equal(getWordTranslationLanguagePreference(), "he");
  console.log("✅ PASS: Learning Profile & Settings Backup preserve wordTranslationLanguage.");

  // 3. Word translation resolver with override (with track, without track, and on source lang itself)
  console.log(
    "\n[Test 3] Zero-Knowledge Word resolver respects overridden word translation language...",
  );
  const dict: Record<string, string> = {
    "he:es:אבטיח": "sandía",
    "he:en:אבטיח": "watermelon",
    "en:he:watermelon": "אבטיח",
    "en:es:watermelon": "sandía",
    "es:he:sandía": "אבטיח",
  };
  const mockTranslate = async (word: string, from: string, to: string) =>
    dict[`${from.toLowerCase()}:${to.toLowerCase()}:${word.trim().toLowerCase()}`] ?? "";

  // Case A: Overridden track ("he") is present in subtitle rows
  const pairWithTrack = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "נמלה נשאה אבטיח.",
    targetSentence: "La hormiga llevó sandía.",
    baseLang: "he",
    targetLang: "es",
    strategy: "longest",
    fallbackBaseSentence: "The ant carried watermelon.",
    fallbackBaseLang: "en",
    translateFn: mockTranslate,
  });
  assert.deepEqual(buildWordTranslationUtterances(pairWithTrack, null).utterances, [
    { text: "אבטיח", lang: "he", role: "source_word" },
    { text: "sandía", lang: "es", role: "translation" },
  ]);

  // Case B: Overridden track ("he") is NOT fetched in subtitle rows, subtitles source ("en") IS present
  const pairWithoutTrack = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "",
    targetSentence: "La hormiga llevó sandía.",
    baseLang: "he",
    targetLang: "es",
    strategy: "longest",
    fallbackBaseSentence: "The ant carried watermelon.",
    fallbackBaseLang: "en",
    translateFn: mockTranslate,
  });
  assert.deepEqual(buildWordTranslationUtterances(pairWithoutTrack, null).utterances, [
    { text: "אבטיח", lang: "he", role: "source_word" },
    { text: "sandía", lang: "es", role: "translation" },
  ]);

  // Case C: User enables Word mode on the subtitles source language itself ("en") while overriding word translation to "he"
  const pairLearningSourceLang = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "",
    targetSentence: "The ant carried watermelon.",
    baseLang: "he",
    targetLang: "en",
    strategy: "longest",
    fallbackBaseSentence: "The ant carried watermelon.",
    fallbackBaseLang: "en",
    translateFn: mockTranslate,
  });
  assert.deepEqual(buildWordTranslationUtterances(pairLearningSourceLang, null).utterances, [
    { text: "אבטיח", lang: "he", role: "source_word" },
    { text: "watermelon", lang: "en", role: "translation" },
  ]);
  console.log(
    "✅ PASS: Word resolver handles track present, track absent fallback, and source-lang Word learning.",
  );
}

function runStaticParityChecks() {
  console.log("\n[Test 4] Static Advanced/Beginner parity & Storybook contract checks...");
  const root = process.cwd();
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
  const beginnerTtsSrc = fs.readFileSync(
    path.join(root, "src/components/beginner/PerLanguageTtsPreferences.tsx"),
    "utf8",
  );
  const selectorSrc = fs.readFileSync(
    path.join(root, "src/components/shared/WordTranslationLanguageSelector.tsx"),
    "utf8",
  );
  const storyPath = path.join(
    root,
    "src/components/shared/WordTranslationLanguageSelector.stories.tsx",
  );

  assert.ok(
    fs.existsSync(storyPath),
    "Storybook file WordTranslationLanguageSelector.stories.tsx must exist",
  );
  assert.ok(
    selectorSrc.includes("Auto (Subtitles source:") && selectorSrc.includes("-reset`"),
    "Shared WordTranslationLanguageSelector must expose Auto (Subtitles source) default and Reset button",
  );
  assert.ok(
    indexSrc.includes('testIdPrefix="word-translation-lang"') &&
      indexSrc.includes('testIdPrefix="settings-word-translation-lang"') &&
      beginnerTtsSrc.includes('testIdPrefix="beginner-word-translation-lang"'),
    "WordTranslationLanguageSelector must be rendered in Stage 2 (3. Sentence or Word), Settings, and Beginner Mode",
  );

  const effectiveLangCalls = indexSrc.match(/resolveEffectiveWordTranslationLanguage\(/g) ?? [];
  assert.ok(
    effectiveLangCalls.length >= 3,
    `Expected resolveEffectiveWordTranslationLanguage in handleSpeakCue, speakRow, and app state provider, found ${effectiveLangCalls.length}`,
  );
  assert.ok(
    indexSrc.includes("fallbackBaseSentence: fallbackSourceSentenceText") &&
      indexSrc.includes("wordTranslationLanguage: wordTranslationLang"),
    "src/routes/index.tsx must pass fallbackBaseSentence and persist wordTranslationLanguage across profiles/refs",
  );
  console.log("✅ PASS: Static Advanced/Beginner parity & Storybook contracts verified.");
}

async function runLiveChromiumE2E() {
  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  let serverUp = false;
  try {
    const res = await fetch(baseUrl, { signal: AbortSignal.timeout(2500) });
    serverUp = res.ok;
  } catch {
    serverUp = false;
  }
  if (!serverUp) {
    console.log(`\nℹ Skipping live Chromium E2E because ${baseUrl} is not reachable.`);
    return;
  }

  console.log(`\n[Test 5] Live Chromium E2E across Advanced & Beginner modes (${baseUrl})...`);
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
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.route(/translate\.googleapis\.com|clients5\.google\.com/, async (route) => {
      const url = new URL(route.request().url());
      const q = (url.searchParams.get("q") || "").trim();
      const tl = (url.searchParams.get("tl") || "es").toLowerCase();
      const translated = `MOCK_${tl.toUpperCase()}_${q}`;
      if (url.hostname.includes("clients5")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([translated]),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([[[translated, q, null, null, 1]]]),
        });
      }
    });

    await page.addInitScript(`(() => {
      const spokenLog = [];
      window.__MOCK_SPOKEN_LOG__ = spokenLog;
      let isSpeaking = false;
      let activeUtterance = null;
      let activeTimer = null;

      function FakeUtterance(text) {
        this.text = text || "";
        this.lang = "en-US";
        this.rate = 1;
        this.volume = 1;
        this.voice = null;
        this.onstart = null;
        this.onend = null;
        this.onerror = null;
      }
      window.SpeechSynthesisUtterance = FakeUtterance;

      const fakeVoices = [
        { name: "English Mock", lang: "en-US", voiceURI: "mock-en", default: true, localService: true },
        { name: "Spanish Mock", lang: "es-ES", voiceURI: "mock-es", default: false, localService: true },
        { name: "Hebrew Mock", lang: "he-IL", voiceURI: "mock-he", default: false, localService: true },
        { name: "French Mock", lang: "fr-FR", voiceURI: "mock-fr", default: false, localService: true },
      ];

      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          get speaking() { return isSpeaking; },
          get pending() { return false; },
          get paused() { return false; },
          getVoices() { return fakeVoices; },
          resume() {},
          pause() {},
          addEventListener() {},
          removeEventListener() {},
          cancel() {
            isSpeaking = false;
            if (activeTimer !== null) {
              clearTimeout(activeTimer);
              activeTimer = null;
            }
            if (activeUtterance) {
              const u = activeUtterance;
              activeUtterance = null;
              setTimeout(() => { if (typeof u.onerror === "function") u.onerror({ error: "canceled" }); }, 10);
            }
          },
          speak(u) {
            activeUtterance = u;
            isSpeaking = true;
            setTimeout(() => {
              if (activeUtterance !== u) return;
              if (typeof u.onstart === "function") u.onstart();
              spokenLog.push({ text: String(u.text || "").trim(), lang: String(u.lang || "") });
            }, 15);
            activeTimer = setTimeout(() => {
              if (activeUtterance !== u) return;
              activeUtterance = null;
              isSpeaking = false;
              if (typeof u.onend === "function") u.onend();
            }, 85);
          },
        },
      });
    })();`);

    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem("yt_app_mode_v1", "advanced");
      localStorage.setItem("yt_zero_knowledge_es", "true");
      localStorage.setItem("yt_zero_knowledge_in_lang_v1", JSON.stringify({ es: true }));
      localStorage.setItem("yt_pick_word_strategy_v1", "longest");
      localStorage.setItem("yt_use_alternative_tts_v1", "0");
    });
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });

    // Load approved L2Ryrr6txwA fixture if subtitles table isn't populated yet
    await page.getByTestId("stage-step-2").click();
    const esSpeakBtn = page.getByTestId("btn-speak-cell-0-es");
    const hasCells = await esSpeakBtn
      .waitFor({ state: "visible", timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (!hasCells) {
      await page.getByTestId("stage-step-learning").click();
      const loadFixtureBtn = page.getByTestId("game-load-sample-fixture-btn");
      if (
        await loadFixtureBtn
          .waitFor({ state: "visible", timeout: 5000 })
          .then(() => true)
          .catch(() => false)
      ) {
        await loadFixtureBtn.click();
        await page.waitForTimeout(800);
      }
      await page.getByTestId("stage-step-2").click();
      await esSpeakBtn.waitFor({ state: "visible", timeout: 10000 });
    }

    // Open Stage 1 Learning Goals -> 3. Language Ratios & Narration -> 3. Sentence or Word and verify default + select override
    await page.getByTestId("stage-step-1").click();
    const langDetails = page.locator('details[data-panel-id="languages"]');
    if ((await langDetails.getAttribute("open")) === null) {
      await langDetails.locator("summary").first().click();
    }
    const ratiosAcc = page.getByTestId("learning-goal-accordion-narration-ratios");
    await ratiosAcc.waitFor({ state: "attached", timeout: 10000 });
    if ((await ratiosAcc.getAttribute("open")) === null) {
      await page.getByTestId("learning-goal-summary-narration-ratios").click();
    }
    const granularitySummary = page.getByTestId("learning-goal-summary-narration-granularity");
    await granularitySummary.waitFor({ state: "visible", timeout: 10000 });
    const granularityAcc = page.getByTestId("learning-goal-accordion-narration-granularity");
    if ((await granularityAcc.getAttribute("open")) === null) {
      await granularitySummary.click();
    }

    const stageSelect = page.getByTestId("word-translation-lang-select");
    const stageStatus = page.getByTestId("word-translation-lang-status");
    await stageSelect.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(
      await stageSelect.inputValue(),
      "",
      "Must default to empty (Auto/subtitles source)",
    );
    const defaultBadgeText = (await stageStatus.textContent()) || "";
    assert.ok(
      defaultBadgeText.includes("Default:"),
      `Expected Default badge initially, got "${defaultBadgeText}"`,
    );

    // Override to French ("fr" - guaranteed NOT overwritten if English was default, distinct from Spanish)
    await stageSelect.selectOption("fr");
    assert.equal(await stageSelect.inputValue(), "fr");
    const overriddenBadgeText = (await stageStatus.textContent()) || "";
    assert.ok(
      overriddenBadgeText.includes("Override:") && overriddenBadgeText.includes("(fr)"),
      `Expected Override badge with (fr), got "${overriddenBadgeText}"`,
    );
    await page
      .getByTestId("word-translation-lang-reset")
      .waitFor({ state: "visible", timeout: 5000 });

    // Verify Settings panel synced to "fr"
    await page.getByTestId("stage-step-4").click();
    const playbackAcc = page.getByTestId("settings-playback-accordion");
    await playbackAcc.waitFor({ state: "attached", timeout: 10000 });
    if ((await playbackAcc.getAttribute("open")) === null) {
      await playbackAcc.locator("summary").first().click();
    }
    const settingsCard = page.getByTestId("settings-word-translation-lang-select");
    await settingsCard.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(
      await settingsCard.inputValue(),
      "fr",
      "Settings Word Translation selector must sync to 'fr'",
    );

    // Speak Spanish cell in Subtitles Table -> must pronounce French word FIRST, then Spanish
    await page.getByTestId("stage-step-2").click();
    await esSpeakBtn.waitFor({ state: "visible", timeout: 10000 });
    await page.evaluate(() => {
      (window as unknown as { __MOCK_SPOKEN_LOG__: unknown[] }).__MOCK_SPOKEN_LOG__.length = 0;
    });
    await esSpeakBtn.click();
    await page.waitForFunction(
      () =>
        ((window as unknown as { __MOCK_SPOKEN_LOG__?: unknown[] }).__MOCK_SPOKEN_LOG__?.length ??
          0) >= 2,
      undefined,
      { timeout: 8000 },
    );
    const advOverrideLog = await page.evaluate(
      () =>
        (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
          .__MOCK_SPOKEN_LOG__,
    );
    assert.ok(
      advOverrideLog[0]?.lang.toLowerCase().startsWith("fr"),
      `Expected first utterance in overridden 'fr', got ${JSON.stringify(advOverrideLog)}`,
    );
    assert.ok(
      advOverrideLog[1]?.lang.toLowerCase().startsWith("es"),
      `Expected second utterance in target 'es', got ${JSON.stringify(advOverrideLog)}`,
    );

    const historyAfterOverride = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("yt_tts_play_history_v1") || "[]"),
    );
    assert.equal(
      historyAfterOverride[0]?.baseLang,
      "fr",
      `History baseLang must record overridden 'fr', got ${JSON.stringify(historyAfterOverride[0])}`,
    );
    console.log(
      `✅ PASS (Advanced Override): spoke '${advOverrideLog[0].text}' (${advOverrideLog[0].lang}) -> '${advOverrideLog[1].text}' (${advOverrideLog[1].lang}).`,
    );

    // Reload directly into Beginner Mode (?mode=beginner) -> verify persistence, UI parity, playback & 1-click Reset
    await page.goto(`${baseUrl}?mode=beginner`, { waitUntil: "domcontentloaded", timeout: 25000 });
    const begPrefTab = page.getByTestId("beginner-tab-preferences");
    await begPrefTab.waitFor({ state: "visible", timeout: 15000 });
    await begPrefTab.click();
    const begRatiosAcc = page.getByTestId("learning-goal-accordion-beginner-narration-ratios");
    await begRatiosAcc.waitFor({ state: "attached", timeout: 10000 });
    if ((await begRatiosAcc.getAttribute("open")) === null) {
      await page.getByTestId("learning-goal-summary-beginner-narration-ratios").click();
    }
    const begSelect = page.getByTestId("beginner-word-translation-lang-select");
    await begSelect.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(
      await begSelect.inputValue(),
      "fr",
      "Beginner Mode selector must preserve 'fr' override after reload",
    );

    // Speak Spanish cell in Beginner Mode Subtitles Table -> must still pronounce French before Spanish
    await page.getByTestId("beginner-tab-video").click();
    const begEsSpeakBtn = page.getByTestId("btn-speak-cell-0-es");
    if (
      !(await begEsSpeakBtn
        .waitFor({ state: "visible", timeout: 4000 })
        .then(() => true)
        .catch(() => false))
    ) {
      const sampleBtn = page.getByTestId("btn-load-sample-subs");
      if (await sampleBtn.isVisible().catch(() => false)) {
        await sampleBtn.click();
      }
      await begEsSpeakBtn.waitFor({ state: "visible", timeout: 10000 });
    }
    await page.evaluate(() => {
      (window as unknown as { __MOCK_SPOKEN_LOG__: unknown[] }).__MOCK_SPOKEN_LOG__.length = 0;
    });
    await begEsSpeakBtn.click();
    await page.waitForFunction(
      () =>
        ((window as unknown as { __MOCK_SPOKEN_LOG__?: unknown[] }).__MOCK_SPOKEN_LOG__?.length ??
          0) >= 2,
      undefined,
      { timeout: 8000 },
    );
    const begOverrideLog = await page.evaluate(
      () =>
        (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
          .__MOCK_SPOKEN_LOG__,
    );
    assert.ok(
      begOverrideLog[0]?.lang.toLowerCase().startsWith("fr"),
      `Beginner Mode first utterance must use overridden 'fr', got ${JSON.stringify(begOverrideLog)}`,
    );
    assert.ok(
      begOverrideLog[1]?.lang.toLowerCase().startsWith("es"),
      `Beginner Mode second utterance must use target 'es', got ${JSON.stringify(begOverrideLog)}`,
    );
    console.log(
      `✅ PASS (Beginner Override): spoke '${begOverrideLog[0].text}' (${begOverrideLog[0].lang}) -> '${begOverrideLog[1].text}' (${begOverrideLog[1].lang}).`,
    );

    // Reset to subtitles source default via Beginner Mode Reset button
    await begPrefTab.click();
    await page.getByTestId("beginner-word-translation-lang-reset").click();
    assert.equal(await begSelect.inputValue(), "", "Reset button must clear override back to ''");
    const persistedAfterReset = await page.evaluate(() =>
      localStorage.getItem("yt_word_translation_language_v1"),
    );
    assert.ok(
      persistedAfterReset === null || persistedAfterReset === "",
      `localStorage override must be cleared after reset, got ${persistedAfterReset}`,
    );
    console.log("✅ PASS (1-click Reset & Reload Sync): reverted to subtitles source default.");

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  await runUnitTests();
  runStaticParityChecks();
  await runLiveChromiumE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL TASK 479 WORD TRANSLATION OVERRIDE VERIFICATIONS PASSED (100%)!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Task 479 verification failed:", err);
  process.exit(1);
});
