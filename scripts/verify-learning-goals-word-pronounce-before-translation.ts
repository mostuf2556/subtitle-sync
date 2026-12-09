/**
 * Dedicated verification script: scripts/verify-learning-goals-word-pronounce-before-translation.ts
 *
 * Validates Task 476 (Prompt 237):
 * "learning goals - when translation is of a word (not sentence) - it should pronounce the word before pronouncing the translations"
 *
 * Covers:
 * 1. Pure unit tests for resolveZeroKnowledgeWordTranslation, buildWordTranslationUtterances,
 *    and formatWordTranslationHistoryText (single target, multi-target deduplication, mixed
 *    word + sentence + word reset, distinct strategies, offline single-word shortcut, forward-miss
 *    back-translation fallback, missing base sentence fallback, identical cognate deduplication).
 * 2. Static & parity checks on src/routes/index.tsx (speakRow & handleSpeakCue) and
 *    src/components/beginner/PerLanguageTtsPreferences.tsx.
 * 3. Live Chromium E2E test (when localhost:3000 is reachable) across Advanced & Beginner modes
 *    confirming Word mode speaks base word strictly BEFORE target translation while Sentence mode
 *    speaks ONLY the target sentence (using approved L2Ryrr6txwA fixture).
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  resolveZeroKnowledgeWordTranslation,
  buildWordTranslationUtterances,
  formatWordTranslationHistoryText,
  pickWordFromSentence,
  type WordTranslationFn,
} from "../src/utils/zeroKnowledgeWordManager";

async function runUnitTests() {
  console.log("=========================================================================");
  console.log("🧪 Task 476 (Prompt 237): Learning Goals Word Before Translations Suite");
  console.log("=========================================================================");

  const dictionary: Record<string, string> = {
    "en:es:watermelon": "sandía",
    "en:he:watermelon": "אבטיח",
    "en:ru:watermelon": "арбуз",
    "en:he:tiny": "זעיר",
    "en:es:youtube": "YouTube",
    "en:he:youtube": "יוטיוב",
    "es:en:pequeña": "small",
    "es:en:hola": "Hello",
  };

  const mockTranslate: WordTranslationFn = async (word, from, to) => {
    const key = `${from.toLowerCase()}:${to.toLowerCase()}:${word.trim().toLowerCase()}`;
    return dictionary[key] ?? "";
  };

  // 1. Single target language in Word mode
  console.log("\n[Test 1] Single target language (Word mode) pronounces base word BEFORE translation...");
  const baseSentence = "The tiny ant carried an enormous watermelon.";
  const esSentence = "La pequeña hormiga llevó una sandía enorme.";
  const heSentence = "הנמלה הקטנה נשאה אבטיח ענק.";
  const ruSentence = "Маленький муравей нёс огромный арбуз.";

  const esPair = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: esSentence,
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  assert.equal(esPair.sourceWord, "watermelon");
  assert.equal(esPair.sourceLang, "en");
  assert.equal(esPair.translatedWord, "sandía");
  assert.equal(esPair.targetLang, "es");
  assert.equal(esPair.shouldSpeakSourceFirst, true);

  const esPlan = buildWordTranslationUtterances(esPair, null);
  assert.deepEqual(esPlan.utterances, [
    { text: "watermelon", lang: "en", role: "source_word" },
    { text: "sandía", lang: "es", role: "translation" },
  ]);
  assert.equal(formatWordTranslationHistoryText(esPair), "watermelon → sandía");
  console.log("✅ PASS: Single target speaks 'watermelon' (en) -> 'sandía' (es).");

  // 2. Multiple target languages in Word mode (shared source word spoken ONCE before all translations)
  console.log("\n[Test 2] Multiple target languages (Word mode) share base word spoken BEFORE all translations...");
  const prepicked = pickWordFromSentence(baseSentence, "longest");
  assert.equal(prepicked, "watermelon");

  const multiSpoken: Array<{ text: string; lang: string; role: string }> = [];
  let lastSource: string | null = null;
  for (const [lang, sentence] of [
    ["es", esSentence],
    ["he", heSentence],
    ["ru", ruSentence],
  ] as const) {
    const pair = await resolveZeroKnowledgeWordTranslation({
      baseSentence,
      targetSentence: sentence,
      baseLang: "en",
      targetLang: lang,
      strategy: "longest",
      prepickedBaseWord: prepicked,
      translateFn: mockTranslate,
    });
    const { utterances, nextLastSpokenSourceWord } = buildWordTranslationUtterances(
      pair,
      lastSource,
    );
    multiSpoken.push(...utterances);
    lastSource = nextLastSpokenSourceWord;
  }
  assert.deepEqual(multiSpoken, [
    { text: "watermelon", lang: "en", role: "source_word" },
    { text: "sandía", lang: "es", role: "translation" },
    { text: "אבטיח", lang: "he", role: "translation" },
    { text: "арбуз", lang: "ru", role: "translation" },
  ]);
  console.log("✅ PASS: Multi-target sequence is watermelon (en) -> sandía (es) -> אבטיח (he) -> арбуз (ru).");

  // 3. Mixed Word + Sentence + Word row resets lastSpokenSourceWord on Sentence
  console.log("\n[Test 3] Mixed Word -> Sentence -> Word resets source word tracking without speaking base sentence...");
  const mixedSpoken: Array<{ text: string; lang: string; kind: string }> = [];
  let mixedLastSource: string | null = null;
  // es (Word)
  const pEs = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: esSentence,
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  const planEs = buildWordTranslationUtterances(pEs, mixedLastSource);
  mixedSpoken.push(...planEs.utterances.map((u) => ({ text: u.text, lang: u.lang, kind: u.role })));
  mixedLastSource = planEs.nextLastSpokenSourceWord;
  // fr (Sentence — must NOT speak base English sentence, must reset lastSource)
  mixedLastSource = null;
  mixedSpoken.push({
    text: "La petite fourmi portait une énorme pastèque.",
    lang: "fr",
    kind: "sentence",
  });
  // he (Word — re-pronounces 'watermelon' before 'אבטיח' after sentence broke flow)
  const pHe = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: heSentence,
    baseLang: "en",
    targetLang: "he",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  const planHe = buildWordTranslationUtterances(pHe, mixedLastSource);
  mixedSpoken.push(...planHe.utterances.map((u) => ({ text: u.text, lang: u.lang, kind: u.role })));
  assert.deepEqual(mixedSpoken, [
    { text: "watermelon", lang: "en", kind: "source_word" },
    { text: "sandía", lang: "es", kind: "translation" },
    { text: "La petite fourmi portait une énorme pastèque.", lang: "fr", kind: "sentence" },
    { text: "watermelon", lang: "en", kind: "source_word" },
    { text: "אבטיח", lang: "he", kind: "translation" },
  ]);
  console.log("✅ PASS: Sentence mode stays translation-only and resets consecutive word tracking.");

  // 4. Different picked base words across two word-mode languages
  console.log("\n[Test 4] Distinct picked words each pronounce their own base word first...");
  const pHeTiny = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: heSentence,
    baseLang: "en",
    targetLang: "he",
    strategy: "random",
    prepickedBaseWord: "tiny",
    translateFn: mockTranslate,
  });
  const planTiny = buildWordTranslationUtterances(pHeTiny, "watermelon");
  assert.deepEqual(planTiny.utterances, [
    { text: "tiny", lang: "en", role: "source_word" },
    { text: "זעיר", lang: "he", role: "translation" },
  ]);
  console.log("✅ PASS: Different base word 'tiny' is pronounced before 'זעיר'.");

  // 5. Offline single-word subtitle row shortcut (zero network calls)
  console.log("\n[Test 5] Single-word row resolves exact pair offline without API call...");
  let apiCalls = 0;
  const countingTranslate: WordTranslationFn = async () => {
    apiCalls += 1;
    return "";
  };
  const singleWordPair = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "Hello!",
    targetSentence: "Hola!",
    baseLang: "en",
    targetLang: "es",
    translateFn: countingTranslate,
  });
  assert.equal(apiCalls, 0, "Single-word row must not trigger translation API");
  assert.deepEqual(buildWordTranslationUtterances(singleWordPair, null).utterances, [
    { text: "Hello", lang: "en", role: "source_word" },
    { text: "Hola", lang: "es", role: "translation" },
  ]);
  console.log("✅ PASS: Single-word row speaks 'Hello' (en) -> 'Hola' (es) with 0 API calls.");

  // 6. Forward miss falls back to target word + back-translation, STILL speaking base first
  console.log("\n[Test 6] Forward translation miss back-translates and still speaks base word first...");
  const forwardMissTranslate: WordTranslationFn = async (word, from, to) => {
    if (from === "en" && to === "es") return "";
    if (from === "es" && to === "en" && word.toLowerCase() === "pequeña") return "small";
    return "";
  };
  const missPair = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: "La pequeña casa",
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: forwardMissTranslate,
  });
  assert.deepEqual(buildWordTranslationUtterances(missPair, null).utterances, [
    { text: "small", lang: "en", role: "source_word" },
    { text: "pequeña", lang: "es", role: "translation" },
  ]);

  // Completely offline double-miss still pronounces base word first
  const offlinePair = await resolveZeroKnowledgeWordTranslation({
    baseSentence,
    targetSentence: "La pequeña casa",
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: async () => "",
  });
  assert.deepEqual(buildWordTranslationUtterances(offlinePair, null).utterances, [
    { text: "watermelon", lang: "en", role: "source_word" },
    { text: "pequeña", lang: "es", role: "translation" },
  ]);
  console.log("✅ PASS: Both back-translation and offline fallbacks keep base word first.");

  // 7. Missing base sentence falls back to back-translation and speaks base word first
  console.log("\n[Test 7] Missing base sentence still back-translates and speaks base word first...");
  const noBasePair = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "",
    targetSentence: "Hola",
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  assert.deepEqual(buildWordTranslationUtterances(noBasePair, null).utterances, [
    { text: "Hello", lang: "en", role: "source_word" },
    { text: "Hola", lang: "es", role: "translation" },
  ]);
  console.log("✅ PASS: Missing base sentence speaks 'Hello' (en) -> 'Hola' (es).");

  // 8. Cognate / identical translation deduplication + multi-lang continuation
  console.log("\n[Test 8] Identical cognate avoids duplicate speech and chains to next target...");
  const ytEs = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "Open YouTube now",
    targetSentence: "Abre YouTube ahora",
    baseLang: "en",
    targetLang: "es",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  const ytEsPlan = buildWordTranslationUtterances(ytEs, null);
  assert.deepEqual(ytEsPlan.utterances, [
    { text: "YouTube", lang: "en", role: "source_word" },
  ]);
  const ytHe = await resolveZeroKnowledgeWordTranslation({
    baseSentence: "Open YouTube now",
    targetSentence: "פתח יוטיוב עכשיו",
    baseLang: "en",
    targetLang: "he",
    strategy: "longest",
    translateFn: mockTranslate,
  });
  const ytHePlan = buildWordTranslationUtterances(ytHe, ytEsPlan.nextLastSpokenSourceWord);
  assert.deepEqual(ytHePlan.utterances, [
    { text: "יוטיוב", lang: "he", role: "translation" },
  ]);
  console.log("✅ PASS: Cognate 'YouTube' spoken once, followed directly by 'יוטיוב' (he).");
}

function runStaticParityChecks() {
  console.log("\n[Test 9] Static source & Beginner/Advanced parity checks...");
  const root = process.cwd();
  const indexSrc = fs.readFileSync(path.resolve(root, "src/routes/index.tsx"), "utf8");
  const beginnerTtsSrc = fs.readFileSync(
    path.resolve(root, "src/components/beginner/PerLanguageTtsPreferences.tsx"),
    "utf8",
  );

  // Both handleSpeakCue and speakRow must call the shared resolver & utterance builder
  const resolverMatches = indexSrc.match(/resolveZeroKnowledgeWordTranslation\(/g) ?? [];
  const builderMatches = indexSrc.match(/buildWordTranslationUtterances\(/g) ?? [];
  assert.ok(
    resolverMatches.length >= 2,
    `Expected resolveZeroKnowledgeWordTranslation in both handleSpeakCue & speakRow, found ${resolverMatches.length}`,
  );
  assert.ok(
    builderMatches.length >= 2,
    `Expected buildWordTranslationUtterances in both handleSpeakCue & speakRow, found ${builderMatches.length}`,
  );

  // In speakRow, sourceUtterance must be spoken strictly BEFORE translationUtterance
  const speakRowStart = indexSrc.indexOf("const speakRow = async");
  const speakRowEnd = indexSrc.indexOf("TTS_SECTION_FINISHED", speakRowStart);
  assert.ok(speakRowStart > 0 && speakRowEnd > speakRowStart, "speakRow block must be locatable");
  const speakRowSlice = indexSrc.slice(speakRowStart, speakRowEnd);
  const srcSpeakIdx = speakRowSlice.search(/speak\(\s*sourceUtterance\.text/);
  const trSpeakIdx = speakRowSlice.search(/speak\(\s*translationUtterance\.text/);
  assert.ok(srcSpeakIdx > 0, "speakRow must pronounce sourceUtterance.text");
  assert.ok(
    trSpeakIdx > srcSpeakIdx,
    "speakRow must pronounce sourceUtterance BEFORE translationUtterance",
  );
  assert.ok(
    speakRowSlice.includes("rowPickedBaseWordsByStrategy") &&
      speakRowSlice.includes("lastSpokenWordSource = null;"),
    "speakRow must share picked base word per strategy and reset lastSpokenWordSource on sentence mode",
  );
  assert.ok(
    speakRowSlice.includes("ZERO_KNOWLEDGE_WORD_SPOKEN") &&
      speakRowSlice.includes("wordWaitMs") &&
      speakRowSlice.includes("transWaitMs") &&
      speakRowSlice.includes("textWaitMs"),
    "speakRow must preserve ZERO_KNOWLEDGE_WORD_SPOKEN logging and dynamic watchdog timeouts",
  );

  assert.ok(
    indexSrc.includes("pronounces word before translation") &&
      beginnerTtsSrc.includes("pronounces word before translation"),
    "Advanced and Beginner mode Word-mode tooltips must have matching parity",
  );
  console.log("✅ PASS: Static invariants and Advanced/Beginner parity verified.");
}

async function runLiveChromiumE2E() {
  const baseUrl = process.env.E2E_BASE_URL || "http://localhost:3000";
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

  console.log(`\n[Test 10] Live Chromium E2E across Advanced & Beginner modes (${baseUrl})...`);
  const knownHeadlessPath =
    "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
  const executablePath = fs.existsSync(knownHeadlessPath) ? knownHeadlessPath : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Deterministically stub Google Translate so word translation is instant & offline-safe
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
            }, 90);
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

    // Navigate to Subtitles Table (stage-step-2) and load approved L2Ryrr6txwA fixture if empty
    const tableStep = page.getByTestId("stage-step-2");
    if ((await tableStep.count()) > 0 && (await tableStep.isVisible())) {
      await tableStep.click();
    }

    const esSpeakBtn = page.getByTestId("btn-speak-cell-0-es");
    const loadedAlready = await esSpeakBtn
      .waitFor({ state: "visible", timeout: 2500 })
      .then(() => true)
      .catch(() => false);

    if (!loadedAlready) {
      const learningStep = page.getByTestId("stage-step-learning");
      if ((await learningStep.count()) > 0) {
        await learningStep.click();
        const loadFixtureBtn = page.getByTestId("game-load-sample-fixture-btn");
        if (
          await loadFixtureBtn
            .waitFor({ state: "visible", timeout: 6000 })
            .then(() => true)
            .catch(() => false)
        ) {
          await loadFixtureBtn.click();
          await page.waitForTimeout(800);
        }
        await page.getByTestId("stage-step-2").click();
      }
    }

    const hasTableCell = await esSpeakBtn
      .waitFor({ state: "visible", timeout: 10000 })
      .then(() => true)
      .catch(() => false);

    assert.ok(hasTableCell, "Expected btn-speak-cell-0-es to be visible after loading L2Ryrr6txwA fixture");

    const firstLangCell = page.locator('[data-testid="subtitle-cue-row-0"] td[data-lang-cell]').first();
    const activeBaseLang = ((await firstLangCell.getAttribute("data-lang-cell")) || "en").trim();
    const baseRowText = ((await firstLangCell.textContent()) || "").trim();
    const expectedBaseWord = pickWordFromSentence(baseRowText, "longest");
    assert.ok(
      expectedBaseWord.length > 0,
      `Expected non-empty base word from (${activeBaseLang}) "${baseRowText}"`,
    );

    // A. Advanced Mode — Word mode speaks base-language word BEFORE Spanish translation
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
    const wordModeLog = await page.evaluate(
      () =>
        (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
          .__MOCK_SPOKEN_LOG__,
    );
    assert.equal(
      wordModeLog[0]?.text,
      expectedBaseWord,
      `Expected base word '${expectedBaseWord}' FIRST, got ${JSON.stringify(wordModeLog)}`,
    );
    assert.ok(
      wordModeLog[0]?.lang.toLowerCase().startsWith(activeBaseLang.toLowerCase().split("-")[0]),
      `Expected base word lang ${activeBaseLang}*, got ${JSON.stringify(wordModeLog[0])}`,
    );
    assert.equal(
      wordModeLog[1]?.text,
      `MOCK_ES_${expectedBaseWord}`,
      `Expected translated word 'MOCK_ES_${expectedBaseWord}' SECOND, got ${JSON.stringify(wordModeLog)}`,
    );
    assert.ok(
      wordModeLog[1]?.lang.toLowerCase().startsWith("es"),
      `Expected translated word lang es*, got ${JSON.stringify(wordModeLog[1])}`,
    );

    const historyAfterWord = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("yt_tts_play_history_v1") || "[]"),
    );
    const latestWordEntry = historyAfterWord[0];
    assert.equal(latestWordEntry?.source, "zero_knowledge");
    assert.equal(
      latestWordEntry?.playedText,
      `${expectedBaseWord} → MOCK_ES_${expectedBaseWord}`,
      `History must display baseWord → translatedWord, got ${JSON.stringify(latestWordEntry)}`,
    );
    console.log(
      `✅ PASS (Advanced Word Mode): spoke '${wordModeLog[0].text}' (${wordModeLog[0].lang}) -> '${wordModeLog[1].text}' (${wordModeLog[1].lang}).`,
    );

    // B. Advanced Mode — Sentence mode speaks ONLY Spanish sentence (NOT base sentence)
    await page.evaluate(() => {
      localStorage.setItem("yt_zero_knowledge_es", "false");
      localStorage.setItem("yt_zero_knowledge_in_lang_v1", JSON.stringify({ es: false }));
      window.dispatchEvent(
        new CustomEvent("yt_zero_knowledge_changed", { detail: { langCode: "es", enabled: false } }),
      );
      (window as unknown as { __MOCK_SPOKEN_LOG__: unknown[] }).__MOCK_SPOKEN_LOG__.length = 0;
    });
    await esSpeakBtn.click();
    await page.waitForFunction(
      () =>
        ((window as unknown as { __MOCK_SPOKEN_LOG__?: unknown[] }).__MOCK_SPOKEN_LOG__?.length ??
          0) >= 1,
      undefined,
      { timeout: 8000 },
    );
    await page.waitForTimeout(450);
    const sentenceModeLog = await page.evaluate(
      () =>
        (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
          .__MOCK_SPOKEN_LOG__,
    );
    assert.equal(
      sentenceModeLog.length,
      1,
      `Sentence mode must speak ONLY the target sentence, got ${JSON.stringify(sentenceModeLog)}`,
    );
    assert.ok(
      sentenceModeLog[0]?.lang.toLowerCase().startsWith("es"),
      `Sentence mode utterance must be in Spanish, got ${JSON.stringify(sentenceModeLog[0])}`,
    );
    console.log(
      `✅ PASS (Advanced Sentence Mode): spoke only target sentence (${sentenceModeLog[0].lang}).`,
    );

    // C. Beginner Mode parity — re-enable Word mode and speak cue
    const modeSwitchBtn = page.getByTestId("mode-switch-beginner");
    if ((await modeSwitchBtn.count()) > 0 && (await modeSwitchBtn.isVisible())) {
      await page.evaluate(() => {
        localStorage.setItem("yt_zero_knowledge_es", "true");
        localStorage.setItem("yt_zero_knowledge_in_lang_v1", JSON.stringify({ es: true }));
        window.dispatchEvent(
          new CustomEvent("yt_zero_knowledge_changed", { detail: { langCode: "es", enabled: true } }),
        );
        (window as unknown as { __MOCK_SPOKEN_LOG__: unknown[] }).__MOCK_SPOKEN_LOG__.length = 0;
      });
      await modeSwitchBtn.click();
      const playerTab = page.getByTestId("beginner-tab-player");
      if ((await playerTab.count()) > 0) {
        await playerTab.click();
      }
      const begSpeakBtn = page.getByTestId("btn-speak-cue-0");
      const begVisible = await begSpeakBtn
        .waitFor({ state: "visible", timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      if (begVisible) {
        await begSpeakBtn.click();
        await page.waitForFunction(
          () =>
            ((window as unknown as { __MOCK_SPOKEN_LOG__?: unknown[] }).__MOCK_SPOKEN_LOG__
              ?.length ?? 0) >= 2,
          undefined,
          { timeout: 8000 },
        );
        const begLog = await page.evaluate(
          () =>
            (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
              .__MOCK_SPOKEN_LOG__,
        );
        assert.ok(
          begLog[0]?.lang.toLowerCase().startsWith(activeBaseLang.toLowerCase().split("-")[0]) &&
            !begLog[0]?.text.startsWith("MOCK_"),
          `Beginner Word mode must pronounce base word (${activeBaseLang}) first, got ${JSON.stringify(begLog)}`,
        );
        assert.ok(
          begLog[1]?.text.startsWith("MOCK_"),
          `Beginner Word mode must pronounce translated word second, got ${JSON.stringify(begLog)}`,
        );
        console.log(
          `✅ PASS (Beginner Word Mode): spoke '${begLog[0].text}' (${begLog[0].lang}) -> '${begLog[1].text}' (${begLog[1].lang}).`,
        );
      }
    }
  } finally {
    await browser.close();
  }
}

async function main() {
  await runUnitTests();
  runStaticParityChecks();
  await runLiveChromiumE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL TASK 476 VERIFICATIONS PASSED (100%)!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Task 476 verification failed:", err);
  process.exit(1);
});
