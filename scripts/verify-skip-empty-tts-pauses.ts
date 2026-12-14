import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  canResolveWordModeTts,
  hasSpeakableTtsText,
  hasUsableTtsEngineForLanguage,
  isRowLanguageSpeakableForTts,
  prepareRowSpeechPlan,
} from "../src/utils/ttsEligibilityPrecheck";

async function runUnitChecks() {
  console.log("\n[Test 1] Unit tests for ttsEligibilityPrecheck helpers...");

  // 1a. hasSpeakableTtsText
  assert.equal(hasSpeakableTtsText(""), false);
  assert.equal(hasSpeakableTtsText("   \n\t "), false);
  assert.equal(hasSpeakableTtsText("[Music]"), false);
  assert.equal(hasSpeakableTtsText("[Applause] (Laughter)"), false);
  assert.equal(hasSpeakableTtsText("♪ ♪ ... >> --"), false);
  assert.equal(hasSpeakableTtsText("<i>...</i>"), false);
  assert.equal(hasSpeakableTtsText("Hello world!"), true);
  assert.equal(hasSpeakableTtsText("[Music] שלום עולם"), true);
  assert.equal(hasSpeakableTtsText("مرحبا 123"), true);
  assert.equal(hasSpeakableTtsText("こんにちは"), true);

  // 1b. canResolveWordModeTts
  assert.equal(
    canResolveWordModeTts({
      targetSentence: "[Music]",
      baseSentence: "...",
      fallbackBaseSentence: "",
    }),
    false,
  );
  assert.equal(
    canResolveWordModeTts({
      targetSentence: "",
      baseSentence: "Watermelon",
      fallbackBaseSentence: "",
    }),
    true,
  );
  assert.equal(
    canResolveWordModeTts({
      targetSentence: "אבטיח",
      baseSentence: "",
      fallbackBaseSentence: "",
    }),
    true,
  );

  // 1c. hasUsableTtsEngineForLanguage
  assert.equal(
    hasUsableTtsEngineForLanguage({
      isAudioTrackMode: false,
      canFallbackToTts3: false,
      hasAndroidBridge: false,
      hasWebSpeech: false,
    }),
    false,
  );
  assert.equal(
    hasUsableTtsEngineForLanguage({
      isAudioTrackMode: false,
      canFallbackToTts3: true,
      hasAndroidBridge: false,
      hasWebSpeech: false,
    }),
    true,
  );
  assert.equal(
    hasUsableTtsEngineForLanguage({
      isAudioTrackMode: true,
      canFallbackToTts3: false,
      hasAndroidBridge: false,
      hasWebSpeech: false,
    }),
    true,
  );

  // 1d. isRowLanguageSpeakableForTts
  assert.equal(
    isRowLanguageSpeakableForTts({
      targetSentence: "[Music]",
      baseSentence: "Hello world",
      fallbackBaseSentence: "Hello world",
      isZeroKnowledge: false,
      isAudioTrackMode: false,
      canFallbackToTts3: true,
      hasAndroidBridge: false,
      hasWebSpeech: true,
    }),
    false,
  );
  assert.equal(
    isRowLanguageSpeakableForTts({
      targetSentence: "Hola mundo",
      baseSentence: "Hello world",
      fallbackBaseSentence: "Hello world",
      isZeroKnowledge: false,
      isAudioTrackMode: false,
      canFallbackToTts3: true,
      hasAndroidBridge: false,
      hasWebSpeech: true,
    }),
    true,
  );

  // 1e. prepareRowSpeechPlan (Sentence mode empty -> hasPlayableOutput: false)
  const langs = [
    { code: "he", name: "Hebrew", tts: "he-IL" },
    { code: "es", name: "Spanish", tts: "es-ES" },
  ];
  const emptySentencePlan = await prepareRowSpeechPlan({
    langs,
    rowTexts: { en: "Hello", he: "[Music]", es: "  " },
    subtitlesSourceLang: "en",
    isAudioTrackMode: false,
    isZeroKnowledgeLang: () => false,
    getStrategy: () => "longest",
    resolveEffectiveBaseLang: (src, ov) => ov || src,
  });
  assert.equal(emptySentencePlan.hasPlayableOutput, false);
  assert.equal(emptySentencePlan.playableLangs.length, 0);

  // 1f. prepareRowSpeechPlan (Word mode where translation returns "" and baseSentence is empty -> hasPlayableOutput: false)
  const emptyWordPlan = await prepareRowSpeechPlan({
    langs: [{ code: "he", name: "Hebrew", tts: "he-IL" }],
    rowTexts: { en: "", he: "..." },
    subtitlesSourceLang: "en",
    isAudioTrackMode: false,
    isZeroKnowledgeLang: () => true,
    getStrategy: () => "longest",
    resolveEffectiveBaseLang: (src, ov) => ov || src,
    translateFn: async () => "",
  });
  assert.equal(emptyWordPlan.hasPlayableOutput, false);
  assert.equal(emptyWordPlan.playableLangs.length, 0);

  // 1g. prepareRowSpeechPlan (Word mode with valid translation -> pre-resolved BEFORE pause)
  let translateCalls = 0;
  const playableWordPlan = await prepareRowSpeechPlan({
    langs: [{ code: "he", name: "Hebrew", tts: "he-IL" }],
    rowTexts: { en: "Good morning", he: "בוקר טוב" },
    subtitlesSourceLang: "en",
    isAudioTrackMode: false,
    isZeroKnowledgeLang: () => true,
    getStrategy: () => "longest",
    resolveEffectiveBaseLang: (src, ov) => ov || src,
    translateFn: async (w) => {
      translateCalls += 1;
      return `MOCK_HE_${w}`;
    },
  });
  assert.equal(playableWordPlan.hasPlayableOutput, true);
  assert.equal(playableWordPlan.playableLangs.length, 1);
  assert.equal(translateCalls, 1);
  const heEntry = playableWordPlan.wordEntriesByLang.get("he");
  assert.ok(heEntry && heEntry.utterances.length === 2);

  console.log("✅ PASS: All ttsEligibilityPrecheck unit tests passed.");
}

function runStaticContractChecks() {
  console.log("\n[Test 2] Static contracts in src/routes/index.tsx...");
  const indexSrc = fs.readFileSync(path.join(process.cwd(), "src/routes/index.tsx"), "utf8");

  assert.ok(
    indexSrc.includes("isRowLanguageSpeakableForTts"),
    "getEligibleLangs must use isRowLanguageSpeakableForTts",
  );
  assert.ok(
    indexSrc.includes("preparePlayableLangsBeforePause"),
    "Playback loop must pre-resolve playable languages before calling p.pauseVideo()",
  );
  assert.ok(
    indexSrc.includes("!preparedPlan?.hasPlayableOutput"),
    "Playback loop must skip pausing when preparedPlan.hasPlayableOutput is false",
  );
  assert.ok(
    indexSrc.includes("hasSpeakableTtsText(rawText)"),
    "speakRow must guard against non-speakable text in Sentence mode",
  );

  console.log("✅ PASS: Static contracts verified.");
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
    console.log(`\nℹ Skipping live Chromium E2E because ${baseUrl} is unreachable.`);
    return;
  }

  console.log(
    `\n[Test 3] Live Chromium E2E (${baseUrl}) verifying empty/non-speakable rows never pause video...`,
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

    // Intercept YouTube iframe_api so our mock YT.Player controls time & records every pauseVideo()
    await page.route("**/youtube.com/iframe_api*", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* mocked youtube iframe_api */",
      });
    });

    // Customize L2Ryrr6txwA fixtures for this test:
    // Row 0 (1.0s-3.0s): en="Intro music playing.", he="[Music]" (non-speakable!)
    // Row 1 (3.5s-5.5s): en="First real line, yes.", he="..." (non-speakable!)
    // Row 2 (6.0s-8.5s): en="Second real line, ok.", he="שלום עולם." (speakable!)
    const mockEnJson3 = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "Intro music playing." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "First real line now." }] },
        { tStartMs: 6000, dDurationMs: 2500, segs: [{ utf8: "Second real line now." }] },
      ],
    };
    const mockHeJson3 = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "[Music]" }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "..." }] },
        { tStartMs: 6000, dDurationMs: 2500, segs: [{ utf8: "שלום עולם." }] },
      ],
    };

    await page.route("**/fixtures/L2Ryrr6txwA/en.json*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.includes("/test/") || reqUrl.includes("?raw")) {
        return route.continue();
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(mockEnJson3),
      });
    });
    await page.route("**/fixtures/L2Ryrr6txwA/he.json*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.includes("/test/") || reqUrl.includes("?raw")) {
        return route.continue();
      }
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
      } catch (e) {}

      var pauseEvents = [];
      var spokenLog = [];
      window.__MOCK_PAUSE_EVENTS__ = pauseEvents;
      window.__MOCK_SPOKEN_LOG__ = spokenLog;
      window.__MOCK_PLAYER_TIME__ = 0;
      window.__MOCK_PLAYER_STATE__ = 2;

      function MockYTPlayer(_el, opts) {
        this.opts = opts || {};
        window.__MOCK_PLAYER_INSTANCE__ = this;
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
      MockYTPlayer.prototype.stopVideo = function () {
        window.__MOCK_PLAYER_STATE__ = 0;
        window.__MOCK_PLAYER_TIME__ = 0;
      };
      MockYTPlayer.prototype.playVideo = function () {
        window.__MOCK_PLAYER_STATE__ = 1;
        if (this.opts && this.opts.events && this.opts.events.onStateChange) {
          this.opts.events.onStateChange({ data: 1 });
        }
      };
      MockYTPlayer.prototype.pauseVideo = function () {
        pauseEvents.push({ timeSec: window.__MOCK_PLAYER_TIME__, at: Date.now() });
        window.__MOCK_PLAYER_STATE__ = 2;
        if (this.opts && this.opts.events && this.opts.events.onStateChange) {
          this.opts.events.onStateChange({ data: 2 });
        }
      };
      MockYTPlayer.prototype.destroy = function () {};
      window.YT = { Player: MockYTPlayer };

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
              spokenLog.push({ text: String((u && u.text) || "").trim(), lang: String((u && u.lang) || ""), timeSec: window.__MOCK_PLAYER_TIME__ });
            }, 10);
            setTimeout(function () {
              isSpeaking = false;
              if (u && u.onend) u.onend();
            }, 60);
          },
        },
      });
    })();`);

    await page.goto(`${baseUrl}/?v=L2Ryrr6txwA`, { waitUntil: "domcontentloaded" });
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

    // Verify Stage 2 loaded our 3 rows
    await page.getByTestId("stage-step-2").click();
    await page.waitForTimeout(250);
    const loadedRows = await page.locator("[data-row]").count();
    assert.ok(loadedRows >= 3, `Expected at least 3 rows in Stage 2, got ${loadedRows}`);

    // Open Stage 3 (Video & Playback) so YouTube player & playback controls are mounted
    await page.getByTestId("stage-step-3").click();
    await page.waitForSelector('[data-testid="player-control-play-pause"]', { timeout: 15000 });
    await page.waitForTimeout(300);

    // Start playback cleanly via UI button, then reset counters and walk smoothly through Rows 0 -> 1 -> 2
    await page.evaluate(() => {
      window.__MOCK_PAUSE_EVENTS__.length = 0;
      window.__MOCK_SPOKEN_LOG__.length = 0;
      window.__MOCK_PLAYER_TIME__ = 0.4;
    });
    await page.getByTestId("player-control-play-pause").click();
    await page.waitForTimeout(200);

    // Walk smoothly (<=0.9s steps) across Row 0 (1.0-3.0) and Row 1 (3.5-5.5) without triggering manual seek detection
    for (const t of [1.2, 2.1, 2.95, 3.6, 4.5, 5.45, 5.8]) {
      await page.evaluate((sec) => {
        window.__MOCK_PLAYER_TIME__ = sec;
      }, t);
      await page.waitForTimeout(220);
    }

    const beforeRow2 = await page.evaluate(() => ({
      pauses: [...window.__MOCK_PAUSE_EVENTS__],
      spoken: [...window.__MOCK_SPOKEN_LOG__],
    }));

    assert.equal(
      beforeRow2.pauses.length,
      0,
      `Rows 0 ([Music]) and 1 (...) must NOT trigger any pauseVideo(), got: ${JSON.stringify(beforeRow2.pauses)}`,
    );
    assert.equal(
      beforeRow2.spoken.length,
      0,
      `Rows 0 and 1 must NOT trigger any speak(), got: ${JSON.stringify(beforeRow2.spoken)}`,
    );

    // Now walk through Row 2 ("שלום עולם.", 6.0-8.5) past its end (8.6s) -> MUST pause AND speak!
    for (const t of [6.3, 7.2, 8.1, 8.6]) {
      await page.evaluate((sec) => {
        window.__MOCK_PLAYER_TIME__ = sec;
      }, t);
      await page.waitForTimeout(240);
    }
    await page.waitForTimeout(350);

    const afterRow2 = await page.evaluate(() => ({
      pauses: [...window.__MOCK_PAUSE_EVENTS__],
      spoken: [...window.__MOCK_SPOKEN_LOG__],
    }));

    assert.equal(
      afterRow2.pauses.length,
      1,
      `Row 2 (speakable text) must trigger exactly 1 pauseVideo(), got: ${JSON.stringify(afterRow2.pauses)}`,
    );
    assert.ok(
      afterRow2.spoken.some((s: { text: string }) => s.text.includes("שלום עולם")),
      `Row 2 must speak 'שלום עולם.', got: ${JSON.stringify(afterRow2.spoken)}`,
    );

    assert.equal(
      pageErrors.length,
      0,
      `Expected zero uncaught page errors, got: ${pageErrors.join("; ")}`,
    );
    console.log(
      "✅ PASS: Live Chromium E2E confirmed 0 spurious pauses on empty/non-speakable rows and normal pause+TTS on speakable rows.",
    );
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=========================================================================");
  console.log("🧪 Verifying Pre-Calculated Skip of Empty/Non-Speakable TTS Pauses (Task 482)");
  console.log("=========================================================================");
  await runUnitChecks();
  runStaticContractChecks();
  await runLiveChromiumE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL EMPTY-TTS PAUSE SKIP CHECKS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
