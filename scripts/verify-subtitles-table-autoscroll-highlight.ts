import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

console.log("=========================================================================");
console.log("🧪 Verifying Task 484: Subtitles Table Highlight & Auto-Scroll Accuracy");
console.log("=========================================================================");

// --- 1. Static Source & Parity Contracts ---
const root = process.cwd();
const tablePanelSrc = fs.readFileSync(
  path.join(root, "src/components/SubtitlesTablePanel.tsx"),
  "utf8",
);
const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");

assert.ok(
  tablePanelSrc.includes("speakingRow?: number;") &&
    tablePanelSrc.includes("effectiveDisplayedRowEntries") &&
    tablePanelSrc.includes("rowIndexMap") &&
    tablePanelSrc.includes("highlightedRowIndex"),
  "SubtitlesTablePanel must preserve true row indices across filtering and prioritize speakingRow for highlighting",
);

assert.ok(
  tablePanelSrc.includes("isActive={actualIndex === highlightedRowIndex}"),
  "SubtitlesTablePanel must pass actualIndex === highlightedRowIndex to SubtitleRow",
);

const speakingRowPropMatches =
  indexSrc.match(/<SubtitlesTablePanel[\s\S]*?speakingRow=\{speakingRow\}/g) || [];
assert.equal(
  speakingRowPropMatches.length,
  2,
  `Both Beginner and Advanced SubtitlesTablePanel instances must receive speakingRow={speakingRow} (found ${speakingRowPropMatches.length})`,
);

assert.ok(
  indexSrc.includes("const targetRowIdx = speakingRow >= 0 ? speakingRow : active;"),
  "src/routes/index.tsx auto-scroll & scroll-to-position handlers must prioritize speakingRow >= 0 over active",
);

assert.ok(
  indexSrc.includes("const currentActive = speakingRow >= 0 ? speakingRow : active;"),
  "src/routes/index.tsx Android pagination effect must prioritize speakingRow >= 0 over active",
);

assert.ok(
  indexSrc.includes("subtitlesPage,") && indexSrc.includes("criteriaMatchAction,"),
  "Auto-scroll useLayoutEffect must include subtitlesPage and criteriaMatchAction in dependencies",
);

console.log("✅ Step 1 PASS: Static source & Beginner/Advanced parity contracts verified.");

// --- 2. Live Playwright Chromium E2E Tests ---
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

const buildMockInitScript = (
  mode: "expert" | "beginner",
  options: { ttsDurationMs?: number; androidNative?: boolean } = {},
) => {
  const ttsDurationMs = options.ttsDurationMs ?? 60;
  const androidNative = options.androidNative ?? false;
  return `(() => {
    if (!window.sessionStorage.getItem("__seeded_once_484")) {
      window.sessionStorage.setItem("__seeded_once_484", "1");
      window.localStorage.clear();
    }
    window.localStorage.setItem("app_workflow_mode", ${JSON.stringify(mode)});

    var mockSynth = {
      speaking: false,
      paused: false,
      pending: false,
      getVoices: function () {
        return [
          { name: "Google US English", lang: "en-US", voiceURI: "Google US English", localService: false, default: true },
          { name: "Google Hebrew", lang: "he-IL", voiceURI: "Google Hebrew", localService: false, default: false }
        ];
      },
      speak: function (u) {
        mockSynth.speaking = true;
        window.__mockTtsSpeakCount = (window.__mockTtsSpeakCount || 0) + 1;
        setTimeout(function () {
          if (u && typeof u.onstart === "function") u.onstart();
        }, 10);
        setTimeout(function () {
          mockSynth.speaking = false;
          if (u && typeof u.onend === "function") u.onend();
        }, ${ttsDurationMs});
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
      androidNative
        ? `window.AndroidNativeShell = {
            isTtsReady: function () { return true; },
            speak: function (_text, _lang, _rate, uid) {
              setTimeout(function () {
                if (typeof window.onNativeTTSDone === "function") window.onNativeTTSDone(uid);
              }, ${ttsDurationMs});
              return true;
            },
            stopSpeaking: function () {},
            checkTtsLanguagesAvailability: function () { return "{}"; }
          };`
        : ""
    }

    var state = { currentTime: 0, duration: 300, playerState: 2, playbackRate: 1, lastTickAt: Date.now() };
    window.__mockYtState = state;
    function advanceTime() {
      var t = Date.now();
      if (state.playerState === 1) {
        state.currentTime = Math.min(state.duration, state.currentTime + ((t - state.lastTickAt) / 1000) * state.playbackRate);
      }
      state.lastTickAt = t;
    }
    function MockYTPlayer(_el, opts) {
      this.onStateChange = opts && opts.events && opts.events.onStateChange;
      window.__mockYtPlayer = this;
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
      advanceTime();
      state.playerState = 1;
      state.lastTickAt = Date.now();
      if (this.onStateChange) this.onStateChange({ data: 1 });
    };
    MockYTPlayer.prototype.pauseVideo = function () {
      advanceTime();
      state.playerState = 2;
      state.lastTickAt = Date.now();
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
};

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

function parseTimestampRangeSec(txt: string): { startSec: number; endSec: number } {
  const matches = Array.from(txt.matchAll(/(\d+):(\d{2})/g));
  if (matches.length < 2) {
    const startSec = matches[0] ? Number(matches[0][1]) * 60 + Number(matches[0][2]) : -1;
    return { startSec, endSec: startSec };
  }
  const startSec = Number(matches[0]![1]) * 60 + Number(matches[0]![2]);
  const endSec = Number(matches[1]![1]) * 60 + Number(matches[1]![2]);
  return { startSec, endSec };
}

function parseTimestampStartSec(txt: string): number {
  return parseTimestampRangeSec(txt).startSec;
}

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

try {
  // =========================================================================
  // 2A. Advanced Mode: Filtered rows + Auto-Scroll ON highlights true row
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);

    await page.addInitScript(buildMockInitScript("expert"));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("#subtitles-table-panel [data-row='25']", { timeout: 25000 });

    // Apply Filter Out mode & max-words=5 BEFORE enabling auto-scroll so cooldown stays clear
    await page.getByTestId("btn-criteria-action-filter").click();
    const enMaxInput = page
      .locator('[data-testid^="learning-goals-lang-max-words-input-"]')
      .first();
    await enMaxInput.fill("5");
    await enMaxInput.blur();
    await page.waitForTimeout(250);

    // Disable TTS-Play so mock clock advances cleanly, and enable Auto-Scroll Subtitles (resets cooldown)
    await page.getByTestId("floating-menu-toggle-btn").click();
    await page.waitForSelector('[data-testid="menu-option-tts-play"]', { timeout: 10000 });
    const ttsText = (await page.getByTestId("menu-option-tts-play").textContent()) || "";
    if (ttsText.includes("Enabled")) {
      await page.getByTestId("menu-option-tts-play").click();
    }
    await page.getByTestId("menu-option-auto-scroll").click();
    await page.getByTestId("floating-menu-toggle-btn").click();

    // Pick a surviving row whose true `data-row` index strictly exceeds its filtered DOM index AND lasts >= 2s
    const targetInfo = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const domRows = Array.from(panel.querySelectorAll("tbody tr[data-row]"));
      const candidateIdx = domRows.findIndex((tr, domPos) => {
        const trueIdx = Number(tr.getAttribute("data-row"));
        const tsText = tr.querySelector('[data-testid="cue-row-timestamp"]')?.textContent || "";
        const m = Array.from(tsText.matchAll(/(\d+):(\d{2})/g));
        const dur =
          m.length >= 2
            ? Number(m[1]![1]) * 60 + Number(m[1]![2]) - (Number(m[0]![1]) * 60 + Number(m[0]![2]))
            : 0;
        return trueIdx >= 15 && trueIdx > domPos + 3 && dur >= 2;
      });
      if (candidateIdx < 0) return null;
      const tr = domRows[candidateIdx]!;
      const trueIdx = Number(tr.getAttribute("data-row"));
      const tsText = tr.querySelector('[data-testid="cue-row-timestamp"]')?.textContent || "";
      const indexText = tr.querySelector('[data-testid="cue-row-index"] span')?.textContent || "";
      return { domPos: candidateIdx, trueIdx, tsText, indexText, totalDomRows: domRows.length };
    });

    assert.ok(
      targetInfo !== null,
      "Expected surviving filtered rows whose true data-row index exceeds their DOM position",
    );
    const { startSec, endSec } = parseTimestampRangeSec(targetInfo.tsText);
    assert.ok(
      startSec >= 0 && endSec - startSec >= 2,
      `Expected >=2s timestamp range from '${targetInfo.tsText}'`,
    );
    const midSec = startSec + (endSec - startSec) / 2;

    // Seek inside the target row and play
    await page.evaluate((sec) => {
      const p = (
        window as unknown as {
          __mockYtPlayer: { seekTo: (s: number) => void; playVideo: () => void };
        }
      ).__mockYtPlayer;
      p.seekTo(sec);
      p.playVideo();
    }, midSec);

    await page.waitForFunction(
      (expectedIdx) => {
        const panel = document.getElementById("subtitles-table-panel");
        const activeRows = panel?.querySelectorAll('tbody tr[data-active="true"]') ?? [];
        return (
          activeRows.length === 1 &&
          Number(activeRows[0]!.getAttribute("data-row")) >= expectedIdx &&
          (panel?.scrollTop ?? 0) > 0
        );
      },
      targetInfo.trueIdx,
      { timeout: 6000 },
    );

    const activeState = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const thead = panel.querySelector("thead") as HTMLElement | null;
      const activeRows = Array.from(panel.querySelectorAll('tbody tr[data-active="true"]'));
      const activeRow = activeRows[0] as HTMLElement | undefined;
      const panelRect = panel.getBoundingClientRect();
      const theadRect = thead?.getBoundingClientRect();
      const rowRect = activeRow?.getBoundingClientRect();
      const activeIdx = activeRow ? Number(activeRow.getAttribute("data-row")) : -1;
      const displayedNum = activeRow
        ?.querySelector('[data-testid="cue-row-index"] span')
        ?.textContent?.trim();
      const currentTime = (window as unknown as { __mockYtState: { currentTime: number } })
        .__mockYtState.currentTime;
      const rowTs =
        activeRow?.querySelector('[data-testid="cue-row-timestamp"]')?.textContent || "";
      return {
        activeCount: activeRows.length,
        activeIdx,
        displayedNum,
        scrollTop: panel.scrollTop,
        currentTime,
        rowTs,
        visibleBelowHeader: Boolean(
          rowRect &&
          rowRect.top >= (theadRect?.bottom ?? panelRect.top) - 2 &&
          rowRect.bottom <= panelRect.bottom + 2,
        ),
      };
    });

    assert.equal(activeState.activeCount, 1, "Exactly 1 row must be highlighted as active");
    assert.ok(
      activeState.activeIdx >= targetInfo.trueIdx,
      `Highlighted data-row (${activeState.activeIdx}) must match true row index (>= ${targetInfo.trueIdx}), not shifted DOM index (${targetInfo.domPos})`,
    );
    assert.equal(
      activeState.displayedNum,
      String(activeState.activeIdx + 1),
      "Running index cell must match true 1-based row number",
    );
    assert.ok(activeState.scrollTop > 0, "Panel must have auto-scrolled to the highlighted row");
    assert.ok(
      activeState.visibleBelowHeader,
      `Highlighted row ${activeState.activeIdx} must be visible inside panel below sticky thead`,
    );
    assert.equal(
      pageErrors.length,
      0,
      `Expected 0 pageerrors in 2A, got: ${pageErrors.join("; ")}`,
    );
    console.log(
      `✅ Step 2A PASS: Filtered table highlighted true row #${activeState.displayedNum} (data-row=${activeState.activeIdx}, domPos=${targetInfo.domPos}, ts=${activeState.rowTs}) and scrolled below thead.`,
    );
    await context.close();
  }

  // =========================================================================
  // 2B. TTS-Play speakingRow vs next-row active + Auto-Scroll ON
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);

    // Hold mock speechSynthesis for 900ms so we inspect mid-speech
    await page.addInitScript(buildMockInitScript("expert", { ttsDurationMs: 900 }));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector("#subtitles-table-panel [data-row='16']", { timeout: 25000 });

    // Enable Auto-Scroll Subtitles via Floating Menu (TTS-Play is enabled by default)
    await page.getByTestId("floating-menu-toggle-btn").click();
    await page.waitForSelector('[data-testid="menu-option-auto-scroll"]', { timeout: 10000 });
    await page.getByTestId("menu-option-auto-scroll").click();
    await page.getByTestId("floating-menu-toggle-btn").click();

    // Pick row 12's start time and row 13's start time; start playing inside row 12 near its end so video-first fires for row 12 while video enters row 13
    const row12And13 = await page.evaluate(() => {
      const r12 =
        document.querySelector(
          '#subtitles-table-panel [data-row="12"] [data-testid="cue-row-timestamp"]',
        )?.textContent || "";
      const r13 =
        document.querySelector(
          '#subtitles-table-panel [data-row="13"] [data-testid="cue-row-timestamp"]',
        )?.textContent || "";
      return { r12, r13 };
    });
    const r12Start = parseTimestampStartSec(row12And13.r12);
    const r13Start = parseTimestampStartSec(row12And13.r13);
    assert.ok(r12Start >= 0 && r13Start > r12Start, "Row 12 and 13 timestamps must be valid");

    // Seek to 0.25s before row 13 starts (inside row 12) and play -> crosses into row 13 -> video-first speaks row 12!
    await page.evaluate(
      (sec) => {
        const p = (
          window as unknown as {
            __mockYtPlayer: { seekTo: (s: number) => void; playVideo: () => void };
          }
        ).__mockYtPlayer;
        p.seekTo(sec);
        p.playVideo();
      },
      Math.max(0, r13Start - 0.25),
    );

    // Wait until speechSynthesis.speaking is true AND row 12 is highlighted/scrolled
    await page.waitForFunction(
      () =>
        Boolean((window.speechSynthesis as { speaking?: boolean }).speaking) &&
        (document.getElementById("subtitles-table-panel")?.scrollTop ?? 0) > 0,
      undefined,
      { timeout: 6000 },
    );

    const midSpeechState = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const activeRows = Array.from(panel.querySelectorAll('tbody tr[data-active="true"]'));
      const activeIdx = activeRows[0] ? Number(activeRows[0].getAttribute("data-row")) : -1;
      const panelRect = panel.getBoundingClientRect();
      const theadRect = (
        panel.querySelector("thead") as HTMLElement | null
      )?.getBoundingClientRect();
      const rowRect = activeRows[0]?.getBoundingClientRect();
      return {
        speaking: Boolean((window.speechSynthesis as { speaking?: boolean }).speaking),
        activeCount: activeRows.length,
        activeIdx,
        visibleBelowHeader: Boolean(
          rowRect &&
          rowRect.top >= (theadRect?.bottom ?? panelRect.top) - 2 &&
          rowRect.bottom <= panelRect.bottom + 2,
        ),
      };
    });

    assert.equal(
      midSpeechState.activeCount,
      1,
      "Exactly 1 row must be highlighted during TTS speech",
    );
    assert.equal(
      midSpeechState.activeIdx,
      12,
      `While TTS speaks row 12 (video-first), highlighted row must be 12, NOT next row 13 (got ${midSpeechState.activeIdx})`,
    );
    assert.ok(
      midSpeechState.visibleBelowHeader,
      "Row 12 must be scrolled into visible bounds below sticky thead while speaking",
    );
    assert.equal(
      pageErrors.length,
      0,
      `Expected 0 pageerrors in 2B, got: ${pageErrors.join("; ")}`,
    );
    console.log(
      "✅ Step 2B PASS: Mid-speech highlight & auto-scroll stayed locked on speaking row 12 (not next row 13).",
    );
    await context.close();
  }

  // =========================================================================
  // 2C. Android Mode Pagination + Auto-Scroll ON (390x844 portrait)
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);

    await page.addInitScript(buildMockInitScript("expert", { androidNative: true }));
    await page.goto(
      `${APP_URL}/?v=L2Ryrr6txwA&subtitles_url=/fixtures/L2Ryrr6txwA/en.json&android=true&mode=expert&stage=2`,
      {
        waitUntil: "domcontentloaded",
      },
    );
    await page.waitForSelector('[data-testid="android-subtitles-pagination-bar"]', {
      timeout: 25000,
    });

    // Advance to page 2 BEFORE enabling auto-scroll so Prev/Next clicks don't start an interaction cooldown
    await page
      .locator('[data-testid="android-subtitles-pagination-bar"] button:has-text("Next")')
      .click();
    await page.waitForSelector('#subtitles-table-panel [data-row="12"]', { timeout: 10000 });
    const row12Ts = await page.evaluate(
      () =>
        document.querySelector(
          '#subtitles-table-panel [data-row="12"] [data-testid="cue-row-timestamp"]',
        )?.textContent || "",
    );
    const { startSec: row12Start, endSec: row12End } = parseTimestampRangeSec(row12Ts);
    assert.ok(
      row12Start > 0 && row12End > row12Start,
      `Expected valid row 12 range on Android page 2, got '${row12Ts}'`,
    );
    await page
      .locator('[data-testid="android-subtitles-pagination-bar"] button:has-text("Prev")')
      .click();
    await page.waitForSelector('#subtitles-table-panel [data-row="0"]', { timeout: 10000 });

    // Disable TTS-Play and enable Auto-Scroll (resets cooldown)
    await page.getByTestId("floating-menu-toggle-btn").click();
    await page.waitForSelector('[data-testid="menu-option-auto-scroll"]', { timeout: 10000 });
    const ttsLabel = (await page.getByTestId("menu-option-tts-play").textContent()) || "";
    if (ttsLabel.includes("Enabled")) {
      await page.getByTestId("menu-option-tts-play").click();
    }
    await page.getByTestId("menu-option-auto-scroll").click();
    await page.getByTestId("floating-menu-toggle-btn").click();

    // Seek into row 12 and play -> page must flip to 2, highlight row 12, and scroll row 12 into view
    await page.evaluate(
      (sec) => {
        const p = (
          window as unknown as {
            __mockYtPlayer: { seekTo: (s: number) => void; playVideo: () => void };
          }
        ).__mockYtPlayer;
        p.seekTo(sec);
        p.playVideo();
      },
      row12Start + (row12End - row12Start) / 2,
    );

    await page.waitForFunction(
      () => {
        const panel = document.getElementById("subtitles-table-panel");
        const activeRow = panel?.querySelector('tbody tr[data-active="true"]');
        return Boolean(activeRow && Number(activeRow.getAttribute("data-row")) >= 12);
      },
      undefined,
      { timeout: 6000 },
    );

    const androidState = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const activeRow = panel.querySelector('tbody tr[data-active="true"]') as HTMLElement | null;
      const panelRect = panel.getBoundingClientRect();
      const theadRect = (
        panel.querySelector("thead") as HTMLElement | null
      )?.getBoundingClientRect();
      const rowRect = activeRow?.getBoundingClientRect();
      const paginationText =
        document.querySelector('[data-testid="android-subtitles-pagination-bar"]')?.textContent ||
        "";
      return {
        activeIdx: activeRow ? Number(activeRow.getAttribute("data-row")) : -1,
        paginationText,
        visibleBelowHeader: Boolean(
          rowRect &&
          rowRect.top >= (theadRect?.bottom ?? panelRect.top) - 2 &&
          rowRect.bottom <= panelRect.bottom + 2,
        ),
      };
    });

    assert.ok(
      androidState.activeIdx >= 12,
      `Android page 2 must highlight true row >= 12 (got ${androidState.activeIdx})`,
    );
    assert.ok(
      androidState.paginationText.includes("11–20"),
      `Android pagination must flip to page 2 (11–20), got: ${androidState.paginationText}`,
    );
    assert.ok(
      androidState.visibleBelowHeader,
      `Android highlighted row ${androidState.activeIdx} must be scrolled into visible bounds below sticky thead`,
    );
    assert.equal(
      pageErrors.length,
      0,
      `Expected 0 pageerrors in 2C, got: ${pageErrors.join("; ")}`,
    );
    console.log(
      `✅ Step 2C PASS: Android pagination flipped to page 2, highlighted row ${androidState.activeIdx}, and scrolled into view.`,
    );
    await context.close();
  }

  // =========================================================================
  // 2D. Beginner Mode Parity: Filtered rows + Auto-Scroll ON
  // =========================================================================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    await installCommonRoutes(page);

    await page.addInitScript(buildMockInitScript("beginner"));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`, {
      waitUntil: "domcontentloaded",
    });
    await page.waitForSelector('[data-testid="beginner-tab-video"]', { timeout: 25000 });
    await page.getByTestId("beginner-tab-video").click();
    await page.waitForSelector("#subtitles-table-panel [data-row='25']", { timeout: 25000 });

    await page.getByTestId("btn-criteria-action-filter").click();
    const enMaxInput = page
      .locator('[data-testid^="learning-goals-lang-max-words-input-"]')
      .first();
    await enMaxInput.fill("5");
    await enMaxInput.blur();
    await page.waitForTimeout(250);

    await page.getByTestId("floating-menu-toggle-btn").click();
    await page.waitForSelector('[data-testid="menu-option-auto-scroll"]', { timeout: 10000 });
    const ttsText = (await page.getByTestId("menu-option-tts-play").textContent()) || "";
    if (ttsText.includes("Enabled")) {
      await page.getByTestId("menu-option-tts-play").click();
    }
    await page.getByTestId("menu-option-auto-scroll").click();
    await page.getByTestId("floating-menu-toggle-btn").click();

    const targetInfo = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const domRows = Array.from(panel.querySelectorAll("tbody tr[data-row]"));
      const candidateIdx = domRows.findIndex((tr, domPos) => {
        const trueIdx = Number(tr.getAttribute("data-row"));
        const tsText = tr.querySelector('[data-testid="cue-row-timestamp"]')?.textContent || "";
        const m = Array.from(tsText.matchAll(/(\d+):(\d{2})/g));
        const dur =
          m.length >= 2
            ? Number(m[1]![1]) * 60 + Number(m[1]![2]) - (Number(m[0]![1]) * 60 + Number(m[0]![2]))
            : 0;
        return trueIdx >= 15 && trueIdx > domPos + 3 && dur >= 2;
      });
      if (candidateIdx < 0) return null;
      const tr = domRows[candidateIdx]!;
      return {
        domPos: candidateIdx,
        trueIdx: Number(tr.getAttribute("data-row")),
        tsText: tr.querySelector('[data-testid="cue-row-timestamp"]')?.textContent || "",
      };
    });
    assert.ok(
      targetInfo !== null,
      "Beginner mode must have surviving filtered rows with trueIdx > domPos",
    );
    const { startSec, endSec } = parseTimestampRangeSec(targetInfo.tsText);
    assert.ok(startSec >= 0 && endSec - startSec >= 2);
    const midSec = startSec + (endSec - startSec) / 2;

    await page.evaluate((sec) => {
      const p = (
        window as unknown as {
          __mockYtPlayer: { seekTo: (s: number) => void; playVideo: () => void };
        }
      ).__mockYtPlayer;
      p.seekTo(sec);
      p.playVideo();
    }, midSec);

    await page.waitForFunction(
      (expectedIdx) => {
        const panel = document.getElementById("subtitles-table-panel");
        const activeRows = panel?.querySelectorAll('tbody tr[data-active="true"]') ?? [];
        return (
          activeRows.length === 1 &&
          Number(activeRows[0]!.getAttribute("data-row")) >= expectedIdx &&
          (panel?.scrollTop ?? 0) > 0
        );
      },
      targetInfo.trueIdx,
      { timeout: 6000 },
    );

    const begState = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const activeRow = panel.querySelector('tbody tr[data-active="true"]') as HTMLElement | null;
      const panelRect = panel.getBoundingClientRect();
      const theadRect = (
        panel.querySelector("thead") as HTMLElement | null
      )?.getBoundingClientRect();
      const rowRect = activeRow?.getBoundingClientRect();
      return {
        activeIdx: activeRow ? Number(activeRow.getAttribute("data-row")) : -1,
        displayedNum: activeRow
          ?.querySelector('[data-testid="cue-row-index"] span')
          ?.textContent?.trim(),
        visibleBelowHeader: Boolean(
          rowRect &&
          rowRect.top >= (theadRect?.bottom ?? panelRect.top) - 2 &&
          rowRect.bottom <= panelRect.bottom + 2,
        ),
      };
    });

    assert.ok(
      begState.activeIdx >= targetInfo.trueIdx,
      `Beginner mode highlighted data-row (${begState.activeIdx}) must match true row index >= ${targetInfo.trueIdx}`,
    );
    assert.equal(begState.displayedNum, String(begState.activeIdx + 1));
    assert.ok(
      begState.visibleBelowHeader,
      "Beginner mode highlighted row must be visible below sticky thead",
    );
    assert.equal(
      pageErrors.length,
      0,
      `Expected 0 pageerrors in 2D, got: ${pageErrors.join("; ")}`,
    );
    console.log(
      `✅ Step 2D PASS: Beginner mode highlighted true row #${begState.displayedNum} (data-row=${begState.activeIdx}) and scrolled into view.`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}

console.log("=========================================================================");
console.log("🎉 ALL TASK 484 SUBTITLES TABLE AUTO-SCROLL & HIGHLIGHT TESTS PASSED!");
console.log("=========================================================================");
