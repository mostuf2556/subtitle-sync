import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  createSpeechWordSyncController,
  doesSpeechProgressMatchLang,
  findSpokenTextRangeInSentence,
  resolveBoundaryRange,
  resolveSpeechProgressLang,
  tokenizeSpeechWords,
} from "../src/utils/ttsSpeechProgress";

console.log("=========================================================================");
console.log("🧪 Verifying Task 485: Native TTS In-Sync Word Highlighting");
console.log("=========================================================================");

// ---------------------------------------------------------------------------
// 1. Unit Tests: ttsSpeechProgress.ts
// ---------------------------------------------------------------------------
assert.equal(doesSpeechProgressMatchLang("pt-BR", "pt-BR"), true);
assert.equal(doesSpeechProgressMatchLang("pt-BR", "pt-br"), true);
assert.equal(doesSpeechProgressMatchLang("en-US", "en"), true);
assert.equal(doesSpeechProgressMatchLang("iw-IL", "he"), true);
assert.equal(doesSpeechProgressMatchLang("zh-CN", "zh-TW"), false);
assert.equal(doesSpeechProgressMatchLang("es", "en"), false);

assert.equal(resolveSpeechProgressLang("pt-BR"), "pt-BR");
assert.equal(resolveSpeechProgressLang("en-US", "en"), "en");
assert.equal(resolveSpeechProgressLang("zh-CN"), "zh-CN");

const latinSentence = "Hello, world! How are you?";
const latinTokens = tokenizeSpeechWords(latinSentence);
assert.deepEqual(
  latinTokens.map((t) => t.word),
  ["Hello,", "world!", "How", "are", "you?"],
);
assert.equal(latinSentence.slice(latinTokens[1].start, latinTokens[1].end), "world!");

const rtlTokens = tokenizeSpeechWords("שלום עולם טוב");
assert.equal(rtlTokens.length, 3);
assert.equal(rtlTokens[0].word, "שלום");

const cjkTokens = tokenizeSpeechWords("こんにちは世界です");
assert.ok(
  cjkTokens.length >= 2,
  "Unspaced CJK sentence must segment into multiple highlight chunks",
);

// Boundary range resolution for Android onRangeStart(start, end) and Web Speech onboundary
const androidWord2 = resolveBoundaryRange(latinSentence, 7, { endIndex: 12 }, latinTokens);
assert.deepEqual(androidWord2, { start: 7, end: 12 });
assert.equal(latinSentence.slice(androidWord2.start, androidWord2.end), "world");

const webSpeechWord3 = resolveBoundaryRange(latinSentence, 14, undefined, latinTokens);
assert.deepEqual(webSpeechWord3, { start: 14, end: 17 });
assert.equal(latinSentence.slice(webSpeechWord3.start, webSpeechWord3.end), "How");

const whitespaceSnap = resolveBoundaryRange(latinSentence, 6, undefined, latinTokens);
assert.deepEqual(whitespaceSnap, { start: 7, end: 13 });

// Zero-knowledge word mapping inside full sentence
const pickedRange = findSpokenTextRangeInSentence(
  "Welcome to our comprehensive tutorial today.",
  "tutorial",
);
assert.ok(pickedRange !== null);
assert.equal(
  "Welcome to our comprehensive tutorial today.".slice(pickedRange.start, pickedRange.end),
  "tutorial",
);

// Controller test A: Engine emits real boundaries -> yields fallback timer to exact engine boundaries
{
  const updates: Array<{ lang: string; row: number; start: number; end: number } | null> = [];
  const ctrl = createSpeechWordSyncController({
    text: "First second third word",
    lang: "pt-BR",
    progressLang: "pt-BR",
    rate: 1.0,
    row: 2,
    onProgress: (p) => updates.push(p),
    fallbackGraceMs: 40,
  });
  ctrl.onStart();
  assert.equal(updates.length, 1);
  assert.equal(updates[0]?.lang, "pt-BR");
  assert.equal("First second third word".slice(updates[0]!.start, updates[0]!.end), "First");

  ctrl.onBoundary(6, { endIndex: 12 });
  assert.equal(ctrl.hasReceivedNativeBoundary(), true);
  assert.equal("First second third word".slice(updates[1]!.start, updates[1]!.end), "second");

  await new Promise((r) => setTimeout(r, 120));
  assert.equal(
    updates.length,
    2,
    "Once native onBoundary fires, fallback timer must stop and not overwrite engine boundaries",
  );
  ctrl.stop();
}

// Controller test B: Engine omits onBoundary -> progressive rate-scaled fallback advances words smoothly
{
  const text = "Alpha beta gamma";
  const updates: Array<{ lang: string; row: number; start: number; end: number } | null> = [];
  const ctrl = createSpeechWordSyncController({
    text,
    lang: "en-US",
    progressLang: "en",
    rate: 2.2,
    row: 0,
    onProgress: (p) => updates.push(p),
    fallbackGraceMs: 35,
  });
  ctrl.onStart();
  assert.equal(updates.length, 1);
  assert.equal(text.slice(updates[0]!.start, updates[0]!.end), "Alpha");
  assert.notEqual(
    updates[0]!.end,
    text.length,
    "Must highlight first word on start instead of static full-sentence highlight",
  );

  await new Promise((r) => setTimeout(r, 380));
  ctrl.stop();
  const seenWords = updates.map((u) => text.slice(u!.start, u!.end));
  assert.ok(
    seenWords.includes("beta") || seenWords.includes("gamma"),
    `Expected fallback controller to advance words in sync without boundary events, saw: ${JSON.stringify(seenWords)}`,
  );
}

// Controller test C: onPercentProgress advances across tokens instead of fixing start=0
{
  const text = "One two three four";
  const updates: Array<{ start: number; end: number }> = [];
  const ctrl = createSpeechWordSyncController({
    text,
    lang: "en",
    rate: 1.0,
    row: 1,
    onProgress: (p) => {
      if (p) updates.push({ start: p.start, end: p.end });
    },
  });
  ctrl.onPercentProgress(10);
  ctrl.onPercentProgress(65);
  assert.equal(updates.length, 2);
  assert.ok(
    updates[1].start > updates[0].start,
    `onPercentProgress must advance token start offset (saw ${JSON.stringify(updates)})`,
  );
  ctrl.stop();
}

console.log("✅ Step 1 PASS: All unit assertions for ttsSpeechProgress passed.");

// ---------------------------------------------------------------------------
// 2. Static Source & Parity Contracts
// ---------------------------------------------------------------------------
const root = process.cwd();
const mainActivitySrc = fs.readFileSync(
  path.join(root, "android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt"),
  "utf8",
);
const typesSrc = fs.readFileSync(path.join(root, "src/types.ts"), "utf8");
const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
const rowSrc = fs.readFileSync(path.join(root, "src/components/SubtitleRow.tsx"), "utf8");
const altViewSrc = fs.readFileSync(
  path.join(root, "src/components/AlternativeVideoPlayerView.tsx"),
  "utf8",
);
const altTtsSrc = fs.readFileSync(path.join(root, "src/lib/alternative-tts.ts"), "utf8");

assert.ok(
  mainActivitySrc.includes(
    "override fun onRangeStart(utteranceId: String?, start: Int, end: Int, frame: Int)",
  ) && mainActivitySrc.includes("window.onNativeTTSBoundary($uidLiteral, $start, $end)"),
  "MainActivity.kt must override onRangeStart and forward boundaries to window.onNativeTTSBoundary",
);
assert.ok(
  typesSrc.includes(
    "onNativeTTSBoundary?: (utteranceId: string, charIndex: number, endIndex?: number) => void;",
  ),
  "src/types.ts must declare endIndex on window.onNativeTTSBoundary",
);
assert.ok(
  indexSrc.includes("window.onNativeTTSBoundary = handleNativeBoundary;") &&
    indexSrc.includes("window.onNativeTTSDone = (uid: string) =>"),
  "src/routes/index.tsx must hook both window.onNativeTTSBoundary and window.onNativeTTSDone",
);
assert.ok(
  !indexSrc.includes("lang: lang.slice(0, 2)"),
  "src/routes/index.tsx must not truncate speechProgress.lang with lang.slice(0, 2)",
);
assert.equal(
  (
    indexSrc.match(
      /doesSpeechProgressMatchLang\(\s*speechProgress\.lang,\s*speakingLang,?\s*\)/g,
    ) || []
  ).length,
  2,
  "Both Beginner and Advanced subtitle overlays must use doesSpeechProgressMatchLang",
);
assert.ok(
  rowSrc.includes("doesSpeechProgressMatchLang(speechProgress.lang, l.code)") &&
    altViewSrc.includes("doesSpeechProgressMatchLang(") &&
    altTtsSrc.includes("onNativeBoundary"),
  "SubtitleRow, AlternativeVideoPlayerView, and alternative-tts must propagate boundary & language sync",
);

console.log(
  "✅ Step 2 PASS: Static Android/Kotlin, types, and Beginner/Advanced parity contracts verified.",
);

// ---------------------------------------------------------------------------
// 3. Live Playwright Chromium E2E Tests
// ---------------------------------------------------------------------------
const APP_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const knownHeadlessPath =
  "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
const altHeadlessPath = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const executablePath = fs.existsSync(knownHeadlessPath)
  ? knownHeadlessPath
  : fs.existsSync(altHeadlessPath)
    ? altHeadlessPath
    : undefined;

const silentWavBuffer = Buffer.from(
  "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=",
  "base64",
);

async function installCommonRoutes(page: import("playwright").Page) {
  await page.route("**/youtube.com/iframe_api*", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "/* mocked youtube iframe_api */",
    });
  });
  await page.route("**/tts3.lovable.app/**", (route) => {
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentWavBuffer });
  });
  await page.route("**/*translate*", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([[["translated"]]]),
    });
  });
}

function buildScenarioInitScript(options: {
  mode: "expert" | "beginner";
  androidBoundaries?: boolean;
  omitWebBoundaries?: boolean;
  omitBoundaryEventName?: boolean;
}) {
  const {
    mode,
    androidBoundaries = false,
    omitWebBoundaries = false,
    omitBoundaryEventName = false,
  } = options;
  return `(() => {
    if (!window.sessionStorage.getItem("__seeded_once_485")) {
      window.sessionStorage.setItem("__seeded_once_485", "1");
      window.localStorage.clear();
    }
    window.localStorage.setItem("app_workflow_mode", ${JSON.stringify(mode)});
    window.localStorage.setItem("use_alternative_tts", "false");
    window.localStorage.setItem("tts_fallback_order", "native_tts3");

    window.__observedMarks = [];

    var mockSynth = {
      speaking: false,
      paused: false,
      pending: false,
      getVoices: function () {
        return [
          { name: "Google US English", lang: "en-US", voiceURI: "Google US English", localService: true, default: true },
          { name: "Google Hebrew", lang: "he-IL", voiceURI: "Google Hebrew", localService: true, default: false }
        ];
      },
      speak: function (u) {
        mockSynth.speaking = true;
        var text = (u && u.text) || "";
        var matches = Array.from(text.matchAll(/\\S+/g));
        setTimeout(function () {
          if (u && typeof u.onstart === "function") u.onstart();
        }, 25);
        if (${JSON.stringify(!omitWebBoundaries)}) {
          matches.forEach(function (m, idx) {
            setTimeout(function () {
              if (u && typeof u.onboundary === "function") {
                u.onboundary({
                  name: ${JSON.stringify(omitBoundaryEventName ? "" : "word")},
                  charIndex: m.index || 0,
                  charLength: m[0].length
                });
              }
            }, 90 + idx * 140);
          });
        }
        var totalDur = ${omitWebBoundaries ? 1800 : 350} + matches.length * 240;
        setTimeout(function () {
          mockSynth.speaking = false;
          if (u && typeof u.onend === "function") u.onend();
        }, totalDur);
      },
      cancel: function () { mockSynth.speaking = false; },
      pause: function () {},
      resume: function () {},
      addEventListener: function () {},
      removeEventListener: function () {},
    };
    try {
      Object.defineProperty(window, "speechSynthesis", { value: mockSynth, configurable: true });
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text;
        this.lang = "en-US";
        this.rate = 1;
        this.volume = 1;
      };
    } catch {}

    ${
      androidBoundaries
        ? `window.AndroidNativeShell = {
            isTtsReady: function () { return true; },
            speak: function (text, _lang, _rate, uid) {
              var matches = Array.from(String(text || "").matchAll(/\\S+/g));
              setTimeout(function () {
                if (typeof window.onNativeTTSStart === "function") window.onNativeTTSStart(uid);
              }, 30);
              matches.forEach(function (m, idx) {
                setTimeout(function () {
                  if (typeof window.onNativeTTSBoundary === "function") {
                    var start = m.index || 0;
                    window.onNativeTTSBoundary(uid, start, start + m[0].length);
                  }
                }, 140 + idx * 240);
              });
              setTimeout(function () {
                if (typeof window.onNativeTTSDone === "function") window.onNativeTTSDone(uid);
              }, 380 + matches.length * 240);
              return true;
            },
            stopSpeaking: function () {},
            checkTtsLanguagesAvailability: function () { return "{}"; }
          };`
        : ""
    }

    var state = { currentTime: 0, duration: 300, playerState: 2, playbackRate: 1, lastTickAt: Date.now() };
    function advanceTime() {
      var t = Date.now();
      if (state.playerState === 1) {
        state.currentTime = Math.min(state.duration, state.currentTime + ((t - state.lastTickAt) / 1000) * state.playbackRate);
      }
      state.lastTickAt = t;
    }
    function MockYTPlayer(_el, opts) {
      this.onStateChange = opts && opts.events && opts.events.onStateChange;
      try {
        if (_el && typeof _el.appendChild === "function" && !_el.querySelector("iframe")) {
          var iframeEl = document.createElement("iframe");
          iframeEl.style.display = "none";
          _el.appendChild(iframeEl);
        }
      } catch {}
      setTimeout(function () {
        if (opts && opts.events && opts.events.onReady) opts.events.onReady();
      }, 30);
    }
    MockYTPlayer.prototype.playVideo = function () {
      advanceTime(); state.playerState = 1; state.lastTickAt = Date.now();
      if (this.onStateChange) this.onStateChange({ data: 1 });
    };
    MockYTPlayer.prototype.pauseVideo = function () {
      advanceTime(); state.playerState = 2; state.lastTickAt = Date.now();
      if (this.onStateChange) this.onStateChange({ data: 2 });
    };
    MockYTPlayer.prototype.stopVideo = function () { state.playerState = 0; state.currentTime = 0; };
    MockYTPlayer.prototype.seekTo = function (sec) { state.currentTime = sec; state.lastTickAt = Date.now(); };
    MockYTPlayer.prototype.getCurrentTime = function () { advanceTime(); return state.currentTime; };
    MockYTPlayer.prototype.getDuration = function () { return state.duration; };
    MockYTPlayer.prototype.getPlayerState = function () { return state.playerState; };
    MockYTPlayer.prototype.getPlaybackRate = function () { return state.playbackRate; };
    MockYTPlayer.prototype.setPlaybackRate = function (r) { state.playbackRate = r; };
    MockYTPlayer.prototype.getVideoData = function () { return { title: "Demo Video" }; };
    MockYTPlayer.prototype.getOption = function () { return undefined; };
    MockYTPlayer.prototype.setOption = function () {};
    MockYTPlayer.prototype.loadModule = function () {};
    MockYTPlayer.prototype.mute = function () {};
    MockYTPlayer.prototype.unMute = function () {};
    MockYTPlayer.prototype.isMuted = function () { return false; };
    MockYTPlayer.prototype.destroy = function () {};
    window.YT = { Player: MockYTPlayer };
  })();`;
}

async function installMarkObserver(page: import("playwright").Page, cellSelector: string) {
  await page.evaluate(`(() => {
    var target = document.querySelector(${JSON.stringify(cellSelector)});
    if (!target) return;
    window.__observedMarks = [];
    var obs = new MutationObserver(function () {
      var m = target.querySelector("mark");
      var txt = (m && m.textContent ? m.textContent : "").trim();
      if (txt && window.__observedMarks[window.__observedMarks.length - 1] !== txt) {
        window.__observedMarks.push(txt);
      }
    });
    obs.observe(target, { childList: true, subtree: true, characterData: true });
    window.__markObserver = obs;
  })()`);
}

async function readObservedMarks(page: import("playwright").Page): Promise<string[]> {
  return page.evaluate(() => {
    (window as Window & { __markObserver?: MutationObserver }).__markObserver?.disconnect();
    return (window as Window & { __observedMarks?: string[] }).__observedMarks || [];
  });
}

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

try {
  // -------------------------------------------------------------------------
  // 3A. Android Native TTS Bridge (onRangeStart -> window.onNativeTTSBoundary)
  // -------------------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);
    await page.addInitScript(buildScenarioInitScript({ mode: "expert", androidBoundaries: true }));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("#subtitles-table-panel [data-testid='btn-speak-cell-0-he']", {
      timeout: 25000,
    });
    await page.waitForTimeout(450);

    const row0Text = (
      await page
        .getByTestId("subtitle-cell-0-he")
        .locator("[data-testid='sentence-text-wrapper']")
        .innerText()
    ).trim();
    const row0WordCount = row0Text.split(/\s+/).filter(Boolean).length;
    assert.ok(
      row0WordCount >= 2,
      `Expected multi-word fixture cell in row 0 he, got "${row0Text}"`,
    );

    await installMarkObserver(page, "[data-testid='subtitle-cell-0-he']");
    await page.getByTestId("btn-speak-cell-0-he").click();
    await page.waitForTimeout(1600);
    const seenMarks = await readObservedMarks(page);
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert.ok(
      seenMarks.length >= 2,
      `Android Native TTS must advance <mark> word-by-word instead of static full sentence (saw: ${JSON.stringify(seenMarks)} for "${row0Text}")`,
    );
    assert.ok(
      seenMarks.every((m) => m.length < row0Text.length),
      `Android Native TTS marks should highlight individual words rather than whole sentence "${row0Text}", saw ${JSON.stringify(seenMarks)}`,
    );
    const remainingMarkCount = await page
      .locator("[data-testid='subtitle-cell-0-he'] mark")
      .count();
    assert.equal(remainingMarkCount, 0, "Highlight <mark> must clear after utterance finishes");
    console.log(
      `✅ Step 3A PASS: Android Native onRangeStart/onNativeTTSBoundary highlighted words in sync: ${seenMarks.join(" -> ")}`,
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // 3B. Web Speech WITHOUT onboundary -> Progressive in-sync word fallback
  // -------------------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);
    await page.addInitScript(buildScenarioInitScript({ mode: "expert", omitWebBoundaries: true }));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("#subtitles-table-panel [data-testid='btn-speak-cell-0-he']", {
      timeout: 25000,
    });
    await page.waitForTimeout(450);

    const row0Text = (
      await page
        .getByTestId("subtitle-cell-0-he")
        .locator("[data-testid='sentence-text-wrapper']")
        .innerText()
    ).trim();
    await installMarkObserver(page, "[data-testid='subtitle-cell-0-he']");
    await page.getByTestId("btn-speak-cell-0-he").click();
    await page.waitForTimeout(2100);
    const seenMarks = await readObservedMarks(page);
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert.ok(
      seenMarks.length >= 2,
      `Web Speech voice without onboundary must step word highlights progressively (saw: ${JSON.stringify(seenMarks)} for "${row0Text}")`,
    );
    console.log(
      `✅ Step 3B PASS: Web Speech silent-onboundary fallback stepped words in sync: ${seenMarks.join(" -> ")}`,
    );
    await context.close();
  }

  // -------------------------------------------------------------------------
  // 3C. Beginner Mode Parity & empty event.name onboundary
  // -------------------------------------------------------------------------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);
    await page.addInitScript(
      buildScenarioInitScript({ mode: "beginner", omitBoundaryEventName: true }),
    );
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector('[data-testid="beginner-tab-video"]', { timeout: 25000 });
    await page.getByTestId("beginner-tab-video").click();
    await page.waitForSelector("#subtitles-table-panel [data-testid='btn-speak-cell-0-he']", {
      timeout: 25000,
    });
    await page.waitForTimeout(450);

    await installMarkObserver(page, "[data-testid='subtitle-cell-0-he']");
    await page.getByTestId("btn-speak-cell-0-he").click();
    await page.waitForTimeout(1600);
    const seenMarks = await readObservedMarks(page);
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    assert.ok(
      seenMarks.length >= 2,
      `Beginner Mode with empty event.name onboundary must highlight word-by-word (saw: ${JSON.stringify(seenMarks)})`,
    );
    console.log(
      `✅ Step 3C PASS: Beginner Mode & unnamed onboundary events synced cleanly: ${seenMarks.join(" -> ")}`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}

console.log("=========================================================================");
console.log("🎉 ALL TASK 485 NATIVE TTS SYNC HIGHLIGHTING CHECKS PASSED!");
console.log("=========================================================================");
