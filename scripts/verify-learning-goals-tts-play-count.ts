import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  getEffectiveLanguageMaxWords,
  getEffectiveLanguageSkipIncomplete,
  getLanguageTtsRatio,
  isLanguageEligibleForTtsWithRole,
  resolveEffectivePrimaryTtsLang,
} from "../src/lib/playback-preferences";
import {
  DEFAULT_SIMPLE_PARSER_CONFIG,
  isCompleteSentence,
  simpleAlign,
} from "../src/utils/newSubtitlesParser";
import { buildTtsPlaybackQueue } from "../src/utils/ttsPlaybackQueue";

function runUnitTests() {
  console.log("\n[Test 1] resolveEffectivePrimaryTtsLang & ratio accuracy...");

  // Base language auto-assigned as primary MUST NOT throttle spoken targets
  assert.equal(
    resolveEffectivePrimaryTtsLang({
      primaryLang: "en",
      spoken: ["he", "es"],
      baseLanguage: "en",
      blacklist: [],
    }),
    "",
    "Base language must resolve to empty effective primary",
  );

  // Blacklisted primary MUST NOT throttle remaining spoken targets
  assert.equal(
    resolveEffectivePrimaryTtsLang({
      primaryLang: "es",
      spoken: ["he", "es"],
      baseLanguage: "en",
      blacklist: ["es"],
    }),
    "",
    "Blacklisted primary must resolve to empty effective primary",
  );

  // Unspoken primary MUST NOT throttle active spoken targets
  assert.equal(
    resolveEffectivePrimaryTtsLang({
      primaryLang: "fr",
      spoken: ["he", "es"],
      baseLanguage: "en",
      blacklist: [],
    }),
    "",
    "Unspoken primary must resolve to empty effective primary",
  );

  // Valid spoken, non-base, non-blacklisted primary IS preserved
  assert.equal(
    resolveEffectivePrimaryTtsLang({
      primaryLang: "it",
      spoken: ["it", "es"],
      baseLanguage: "en",
      blacklist: [],
    }),
    "it",
    "Active speakable primary must be preserved",
  );

  // Verify ratio simulation: en is base (ratio 3), he is spoken (ratio 1), es is spoken (ratio 2)
  const ratios = { en: 3, he: 1, es: 2 };
  const effectivePrimary = resolveEffectivePrimaryTtsLang({
    primaryLang: "en",
    spoken: ["he", "es"],
    baseLanguage: "en",
    blacklist: [],
  });
  const primaryRatio = effectivePrimary ? getLanguageTtsRatio(ratios, effectivePrimary) : 1;

  const hePlayedRows: number[] = [];
  const esPlayedRows: number[] = [];
  for (let rowIdx = 0; rowIdx < 6; rowIdx += 1) {
    if (
      isLanguageEligibleForTtsWithRole({
        rowIdx,
        langCode: "he",
        ratio: getLanguageTtsRatio(ratios, "he"),
        primaryLang: effectivePrimary,
        primaryRatio,
      })
    ) {
      hePlayedRows.push(rowIdx);
    }
    if (
      isLanguageEligibleForTtsWithRole({
        rowIdx,
        langCode: "es",
        ratio: getLanguageTtsRatio(ratios, "es"),
        primaryLang: effectivePrimary,
        primaryRatio,
      })
    ) {
      esPlayedRows.push(rowIdx);
    }
  }
  assert.deepEqual(hePlayedRows, [0, 1, 2, 3, 4, 5], "he (1:1) must play on every row");
  assert.deepEqual(esPlayedRows, [0, 2, 4], "es (1:2) must play on rows 0, 2, 4");
  console.log("✅ PASS: Effective primary resolution prevents silent throttling.");

  console.log("\n[Test 2] he/iw alias resolution for per-language Learning Goals criteria...");
  assert.equal(getEffectiveLanguageMaxWords("he", { iw: 14 }, 10), 14);
  assert.equal(getEffectiveLanguageMaxWords("iw", { he: 12 }, 10), 12);
  assert.equal(getEffectiveLanguageMaxWords("HE", { he: 8 }, 10), 8);
  assert.equal(getEffectiveLanguageSkipIncomplete("he", { iw: true }, false), true);
  assert.equal(getEffectiveLanguageSkipIncomplete("iw", { he: false }, true), false);
  console.log("✅ PASS: Per-language criteria lookup handles aliases and casing.");

  console.log("\n[Test 3] simpleAlign preserves trailing commas when per-language punct filter is on...");
  const tracks = {
    en: {
      events: [
        { tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: "First clause, second clause." }] },
      ],
    },
    he: {
      events: [
        { tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: "חלק ראשון, חלק שני." }] },
      ],
    },
  };
  const alignedWithComma = simpleAlign(
    tracks,
    "en",
    { ...DEFAULT_SIMPLE_PARSER_CONFIG, skipIncompleteSentences: false },
    { preserveTrailingComma: true },
  );
  assert.ok(alignedWithComma.length >= 2, `Expected >= 2 rows, got ${alignedWithComma.length}`);
  assert.equal(
    isCompleteSentence(alignedWithComma[0]?.texts.he || ""),
    true,
    `Expected comma-ended Hebrew row to remain complete, got: "${alignedWithComma[0]?.texts.he}"`,
  );
  console.log("✅ PASS: Trailing commas preserved for per-language complete-sentence filtering.");

  console.log("\n[Test 4] buildTtsPlaybackQueue matches Learning Goals & excludes base language...");
  const queue = buildTtsPlaybackQueue({
    rows: [
      { start: 0, end: 2000, texts: { en: "One two three four five six.", he: "שלום עולם." } },
      { start: 2000, end: 4000, texts: { en: "Short line.", he: "שורה קצרה." } },
      { start: 4000, end: 6000, texts: { en: "Third line.", he: "שורה שלישית." } },
    ],
    videoId: "test_vid",
    baseLanguage: "en",
    spokenLanguages: ["en", "he"],
    primaryTtsLang: "en",
    ttsRatios: { en: 3, he: 1 },
    maxWordsPerSentence: 4,
    languageMaxWords: { he: 4 },
    activeRowIndex: -1,
    speakingRow: -1,
    speakingLang: null,
    historyEntries: [],
  });
  assert.deepEqual(
    queue.items.map((item) => ({ rowIndex: item.rowIndex, langCode: item.langCode })),
    [
      { rowIndex: 1, langCode: "he" },
      { rowIndex: 2, langCode: "he" },
    ],
    "Queue must exclude base en, not throttle he by en's 1:3 ratio, and skip row 0 because source en has 6 words (>4)",
  );
  console.log("✅ PASS: TTS queue aligns with Learning Goals.");
}

async function runLiveE2E() {
  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  let serverUp = false;
  try {
    const res = await fetch(baseUrl, { signal: AbortSignal.timeout(2500) });
    serverUp = res.ok;
  } catch {
    serverUp = false;
  }
  if (!serverUp) {
    console.log(`\nℹ Skipping live Chromium E2E because ${baseUrl} is unreachable.`);
    return;
  }

  console.log(
    `\n[Test 5] Live Chromium E2E (${baseUrl}): TTS plays every matching row per Learning Goals setup...`,
  );
  const knownHeadlessPath =
    "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
  const executablePath = fs.existsSync(knownHeadlessPath) ? knownHeadlessPath : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => {
      console.error("[PAGEERROR]", err.message);
      pageErrors.push(err.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[CONSOLE_ERROR]", msg.text());
      }
    });

    await page.route("**/youtube.com/iframe_api*", (route) =>
      route.fulfill({ status: 200, contentType: "application/javascript", body: "/* mock */" }),
    );

    // 5 rows:
    // Row 0: en has 6 words (>4), he has 2 words ending with period -> MUST SKIP (word count uses source en!)
    // Row 1: en has 3 words (<=4), he has 2 words ending with comma -> MUST SPEAK (comma-ended target stays complete!)
    // Row 2: en has 3 words (<=4), he has 2 words ending with question mark -> MUST SPEAK (not throttled by en 1:3!)
    // Row 3: en has 3 words (<=4), he has 2 words with NO punctuation -> MUST SKIP (he skipIncomplete=true!)
    const mockEnJson3 = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "This English line has six words." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "Second short line," }] },
        { tStartMs: 6000, dDurationMs: 2000, segs: [{ utf8: "Third short line?" }] },
        { tStartMs: 8500, dDurationMs: 2000, segs: [{ utf8: "Fourth short line." }] },
      ],
    };
    const mockHeJson3 = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "שלום עולם." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "שורה שנייה," }] },
        { tStartMs: 6000, dDurationMs: 2000, segs: [{ utf8: "שורה שלישית?" }] },
        { tStartMs: 8500, dDurationMs: 2000, segs: [{ utf8: "ללא פיסוק" }] },
      ],
    };

    await page.route("**/fixtures/L2Ryrr6txwA/en.json*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.includes("/test/") || reqUrl.includes("?raw")) return route.continue();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockEnJson3),
      });
    });
    await page.route("**/fixtures/L2Ryrr6txwA/he.json*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.includes("/test/") || reqUrl.includes("?raw")) return route.continue();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockHeJson3),
      });
    });

    await page.addInitScript(`(() => {
      try {
        window.localStorage.setItem("app_workflow_mode", "expert");
        window.localStorage.setItem("yt_use_alternative_tts_v1", "0");
        window.localStorage.setItem("yt_tts_service_type_v1", "native");
        window.localStorage.setItem("yt_section_order_v1", "video-first");
        window.localStorage.setItem("yt_spoken_languages_v1", JSON.stringify(["he"]));
        window.localStorage.setItem("yt_target_languages_v1", JSON.stringify(["he"]));
        window.localStorage.setItem("yt_primary_tts_lang_v1", "en");
        window.localStorage.setItem("yt_tts_ratios_v1", JSON.stringify({ en: 3, he: 1 }));
        window.localStorage.setItem("yt_tts_ratio_en", "3");
        window.localStorage.setItem("yt_tts_ratio_he", "1");
        window.localStorage.setItem("yt_learning_goals_max_words_v1", "10");
        window.localStorage.setItem("yt_learning_goals_skip_incomplete_v1", "0");
        window.localStorage.setItem("yt_learning_goals_lang_max_words_v1", JSON.stringify({ he: 4 }));
        window.localStorage.setItem("yt_learning_goals_lang_skip_incomplete_v1", JSON.stringify({ he: true }));
      } catch (e) {}

      var spokenLog = [];
      window.__MOCK_SPOKEN_LOG__ = spokenLog;
      window.__MOCK_PLAYER_TIME__ = 0;
      window.__MOCK_PLAYER_STATE__ = 2;

      function MockYTPlayer(_el, opts) {
        this.opts = opts || {};
        var self = this;
        setTimeout(function () {
          if (self.opts && self.opts.events && self.opts.events.onReady) {
            self.opts.events.onReady({ target: self });
          }
        }, 30);
      }
      MockYTPlayer.prototype.getCurrentTime = function () { return window.__MOCK_PLAYER_TIME__; };
      MockYTPlayer.prototype.getDuration = function () { return 60; };
      MockYTPlayer.prototype.getPlayerState = function () { return window.__MOCK_PLAYER_STATE__; };
      MockYTPlayer.prototype.getPlaybackRate = function () { return 1; };
      MockYTPlayer.prototype.setPlaybackRate = function () {};
      MockYTPlayer.prototype.getVideoData = function () { return { title: "Mock Video" }; };
      MockYTPlayer.prototype.getOption = function () { return null; };
      MockYTPlayer.prototype.setOption = function () {};
      MockYTPlayer.prototype.loadModule = function () {};
      MockYTPlayer.prototype.getIframe = function () { return null; };
      MockYTPlayer.prototype.mute = function () {};
      MockYTPlayer.prototype.unMute = function () {};
      MockYTPlayer.prototype.isMuted = function () { return false; };
      MockYTPlayer.prototype.setVolume = function () {};
      MockYTPlayer.prototype.getVolume = function () { return 100; };
      MockYTPlayer.prototype.seekTo = function (sec) { window.__MOCK_PLAYER_TIME__ = sec; };
      MockYTPlayer.prototype.stopVideo = function () { window.__MOCK_PLAYER_STATE__ = 0; };
      MockYTPlayer.prototype.playVideo = function () {
        window.__MOCK_PLAYER_STATE__ = 1;
        if (this.opts && this.opts.events && this.opts.events.onStateChange) {
          this.opts.events.onStateChange({ data: 1 });
        }
      };
      MockYTPlayer.prototype.pauseVideo = function () {
        window.__MOCK_PLAYER_STATE__ = 2;
        if (this.opts && this.opts.events && this.opts.events.onStateChange) {
          this.opts.events.onStateChange({ data: 2 });
        }
      };
      MockYTPlayer.prototype.destroy = function () {};
      window.YT = { Player: MockYTPlayer };

      function FakeUtterance(text) {
        this.text = text || "";
        this.lang = "he-IL";
        this.rate = 1;
        this.volume = 1;
        this.onstart = null;
        this.onend = null;
        this.onerror = null;
      }
      window.SpeechSynthesisUtterance = FakeUtterance;
      var fakeVoices = [
        { name: "English Mock", lang: "en-US", voiceURI: "mock-en", default: true, localService: true },
        { name: "Hebrew Mock", lang: "he-IL", voiceURI: "mock-he", default: false, localService: true },
      ];
      var isSpeaking = false;
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          get speaking() { return isSpeaking; },
          get pending() { return false; },
          get paused() { return false; },
          getVoices: function () { return fakeVoices; },
          resume: function () {},
          pause: function () {},
          addEventListener: function () {},
          removeEventListener: function () {},
          cancel: function () { isSpeaking = false; },
          speak: function (u) {
            isSpeaking = true;
            setTimeout(function () {
              if (u && u.onstart) u.onstart();
              spokenLog.push({ text: String((u && u.text) || "").trim(), lang: String((u && u.lang) || "") });
            }, 10);
            setTimeout(function () {
              isSpeaking = false;
              if (u && u.onend) u.onend();
            }, 60);
          },
        },
      });
    })();`);

    await page.goto(`${baseUrl}/?v=L2Ryrr6txwA&dev_menus=full`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="stage-step-2"]', { timeout: 15000 });

    const quickLoaderBtn = page.getByTestId("quick-loader-button header-quick-loader-button");
    if ((await quickLoaderBtn.count()) > 0) {
      const drawerVisible = await page
        .locator('[data-testid="toggle-web-demo-subtitles-drawer"]')
        .isVisible()
        .catch(() => false);
      if (!drawerVisible) {
        await quickLoaderBtn.click();
        await page.waitForTimeout(300);
      }
    }
    await page.locator('[data-testid="toggle-web-demo-subtitles-drawer"]').click();
    await page
      .locator('[data-testid="web-demo-subtitles-urls-input"]')
      .fill(`/fixtures/L2Ryrr6txwA/en.json\n/fixtures/L2Ryrr6txwA/he.json`);
    await page.locator('[data-testid="fetch-web-demo-subtitles-button"]').click();
    await page
      .locator('[data-testid="web-demo-status-banner"]', { hasText: "Successfully loaded" })
      .first()
      .waitFor({ state: "visible" });
    await page.waitForTimeout(300);

    await page.getByTestId("stage-step-3").click();
    await page.waitForSelector('[data-testid="player-control-play-pause"]', { timeout: 15000 });
    await page.waitForTimeout(300);

    await page.evaluate(() => {
      window.__MOCK_SPOKEN_LOG__.length = 0;
      window.__MOCK_PLAYER_TIME__ = 0.5;
    });
    await page.getByTestId("player-control-play-pause").click();
    await page.waitForTimeout(220);

    for (const t of [1.2, 2.0, 2.95, 3.2, 3.8, 4.6, 5.45, 5.7, 6.3, 7.1, 7.95, 8.2, 8.8, 9.6, 10.6]) {
      await page.evaluate((sec) => {
        window.__MOCK_PLAYER_TIME__ = sec;
      }, t);
      await page.waitForTimeout(240);
    }
    await page.waitForTimeout(350);

    const spokenTexts: string[] = await page.evaluate(() =>
      window.__MOCK_SPOKEN_LOG__.map((s: { text: string }) => s.text),
    );
    console.log("Spoken texts in E2E:", spokenTexts);

    assert.ok(
      !spokenTexts.some((t) => t.includes("שלום עולם")),
      `Row 0 (source en=6w > 4) MUST be skipped even though he=2w, got: ${JSON.stringify(spokenTexts)}`,
    );
    assert.ok(
      spokenTexts.some((t) => t.includes("שורה שנייה")),
      `Row 1 (source en=3w, comma-ended he) MUST be spoken, got: ${JSON.stringify(spokenTexts)}`,
    );
    assert.ok(
      spokenTexts.some((t) => t.includes("שורה שלישית")),
      `Row 2 MUST be spoken (not throttled by en 1:3), got: ${JSON.stringify(spokenTexts)}`,
    );
    assert.ok(
      !spokenTexts.some((t) => t.includes("ללא פיסוק")),
      `Row 3 (incomplete he sentence) MUST be skipped, got: ${JSON.stringify(spokenTexts)}`,
    );
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    console.log("✅ PASS: Live Chromium E2E confirmed TTS follows Learning Goals setup.");
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=========================================================================");
  console.log("🧪 Verifying Learning Goals TTS-Play Accuracy & Parity");
  console.log("=========================================================================");
  runUnitTests();
  await runLiveE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL LEARNING GOALS TTS-PLAY CHECKS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
