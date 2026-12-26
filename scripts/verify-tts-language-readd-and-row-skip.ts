import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  hasSpokenLanguageEntry,
  isSectionExhaustedAtRevision,
  reconcileSpokenForBaseLanguage,
  toggleSpokenLanguageList,
} from "../src/lib/tts-spoken-sync";

function runUnitTests() {
  console.log("\n[Test 1] reconcileSpokenForBaseLanguage restores temporarily displaced languages...");
  // Start with ["he", "es"] spoken. Suppose "he" temporarily loads first and becomes baseLanguage.
  const step1 = reconcileSpokenForBaseLanguage({
    prevSpoken: ["he", "es"],
    baseLanguage: "he",
    autoRemovedByBase: new Set(),
    eligibleRestoreCodes: ["he", "es"],
  });
  assert.deepEqual(step1.nextSpoken, ["es"], "Temporary baseLanguage he must be excluded while active");
  assert.equal(step1.nextAutoRemoved.has("he"), true, "he must be remembered for restoration");

  // Milliseconds later, "en" finishes loading and wins King of Comma -> baseLanguage becomes "en".
  const step2 = reconcileSpokenForBaseLanguage({
    prevSpoken: step1.nextSpoken,
    baseLanguage: "en",
    autoRemovedByBase: step1.nextAutoRemoved,
    eligibleRestoreCodes: ["he", "es"],
  });
  assert.deepEqual(
    step2.nextSpoken,
    ["es", "he"],
    "he must be automatically restored without remove/re-add once baseLanguage settles to en",
  );
  assert.equal(step2.nextAutoRemoved.size, 0, "Restored language must be cleared from pending set");

  // If the user explicitly removed "he" from target/favorites while it was baseLanguage, do NOT restore it.
  const step3 = reconcileSpokenForBaseLanguage({
    prevSpoken: ["es"],
    baseLanguage: "en",
    autoRemovedByBase: new Set(["he"]),
    eligibleRestoreCodes: ["es"],
  });
  assert.deepEqual(step3.nextSpoken, ["es"], "Removed language must not be silently re-enabled");

  // Blacklisted language MUST remain in spoken state across baseLanguage changes.
  const origLs = (globalThis as { localStorage?: Storage }).localStorage;
  const mem = new Map<string, string>();
  (globalThis as { localStorage: Storage }).localStorage = {
    get length() { return mem.size; },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => { mem.delete(k); },
    setItem: (k: string, v: string) => { mem.set(k, v); },
  };
  try {
    mem.set("yt_tts_blacklist_v1", JSON.stringify(["es"]));
    const stepBl = reconcileSpokenForBaseLanguage({
      prevSpoken: ["he", "es"],
      baseLanguage: "en",
      autoRemovedByBase: new Set(),
      eligibleRestoreCodes: ["he", "es"],
    });
    assert.deepEqual(
      stepBl.nextSpoken,
      ["he", "es"],
      "Temporarily blacklisted language must NOT be permanently deleted from spoken",
    );
  } finally {
    if (origLs) {
      (globalThis as { localStorage: Storage }).localStorage = origLs;
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  }
  console.log("✅ PASS: Base-language and blacklist reconciliation preserves spoken selection.");

  console.log("\n[Test 2] toggleSpokenLanguageList & hasSpokenLanguageEntry handle he/iw aliases...");
  assert.deepEqual(
    toggleSpokenLanguageList(["iw", "es"], "he"),
    ["es"],
    "Unchecking he must remove iw alias instead of duplicating he",
  );
  assert.deepEqual(
    toggleSpokenLanguageList(["es"], "he"),
    ["es", "he"],
    "Checking he adds he when neither he nor iw is present",
  );
  assert.equal(hasSpokenLanguageEntry(new Set(["iw"]), "he"), true);
  assert.equal(hasSpokenLanguageEntry(new Set(["he"]), "iw"), true);
  assert.equal(hasSpokenLanguageEntry(new Set(["es"]), "he"), false);
  console.log("✅ PASS: Alias-safe spoken toggle and per-row spoken lookup verified.");

  console.log("\n[Test 3] isSectionExhaustedAtRevision unlocks rows for new languages without repeating...");
  const playedRecords = new Set<string>(["1000:3000"]);
  const sectionRevs = new Map<string, number>([["1000:3000", 1]]);
  assert.equal(
    isSectionExhaustedAtRevision("1000:3000", playedRecords, sectionRevs, 1),
    true,
    "Same revision remains skipped",
  );
  assert.equal(
    isSectionExhaustedAtRevision("1000:3000", playedRecords, sectionRevs, 2),
    false,
    "New eligibility revision unlocks section so newly added language can play without clicking row",
  );
  console.log("✅ PASS: Revision-scoped section guard works as expected.");

  console.log("\n[Test 4] Static integration checks on src/routes/index.tsx...");
  const indexSrc = fs.readFileSync(path.resolve("src/routes/index.tsx"), "utf8");
  assert.ok(
    indexSrc.includes("reconcileSpokenForBaseLanguage"),
    "index.tsx must use reconcileSpokenForBaseLanguage",
  );
  assert.ok(
    indexSrc.includes("isSectionExhaustedAtRevision"),
    "index.tsx must use isSectionExhaustedAtRevision",
  );
  assert.ok(
    indexSrc.includes("handleToggleSpokenLanguage("),
    "index.tsx Speak checkbox must use alias-safe handleToggleSpokenLanguage",
  );
  assert.ok(
    indexSrc.includes("const rawText = subtitleTextForColumn(rows[rowIdx]!, l.code) || \"\";"),
    "speakRow must read target text via alias-safe subtitleTextForColumn",
  );
  // Ensure processedSet.add is NOT inside setShown updater
  const syncEffectIdx = indexSrc.indexOf("const processedSet =");
  assert.ok(syncEffectIdx > 0, "processedDefaultFavsRef sync effect must exist");
  const syncBlock = indexSrc.slice(syncEffectIdx, syncEffectIdx + 900);
  const setShownIdx = syncBlock.indexOf("setShown((prevShown)");
  const processedAddIdx = syncBlock.indexOf("processedSet.add(l)");
  assert.ok(
    processedAddIdx > 0 && processedAddIdx < setShownIdx,
    "processedSet.add must run outside/before setShown updater so setSpoken receives new favorites",
  );
  console.log("✅ PASS: Static integration contracts verified.");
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
    `\n[Test 5] Live Chromium E2E (${baseUrl}): Newly enabled language plays on already-visited row & next rows without remove/re-add or row click...`,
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

    await page.route("**/youtube.com/iframe_api*", (route) =>
      route.fulfill({ status: 200, contentType: "application/javascript", body: "/* mock */" }),
    );

    const mockEn = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "First English sentence." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "Second English sentence." }] },
      ],
    };
    const mockHe = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "משפט ראשון בעברית." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "משפט שני בעברית." }] },
      ],
    };
    const mockEs = {
      events: [
        { tStartMs: 1000, dDurationMs: 2000, segs: [{ utf8: "Primera frase." }] },
        { tStartMs: 3500, dDurationMs: 2000, segs: [{ utf8: "Segunda frase." }] },
      ],
    };

    const routeFixture = (suffix: string, payload: unknown) =>
      page.route(`**/fixtures/L2Ryrr6txwA/${suffix}.json*`, (route) => {
        const reqUrl = route.request().url();
        if (reqUrl.includes("/test/") || reqUrl.includes("?raw")) return route.continue();
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(payload),
        });
      });

    await routeFixture("en", mockEn);
    await routeFixture("he", mockHe);
    await routeFixture("es", mockEs);

    await page.addInitScript(`(() => {
      try {
        window.localStorage.setItem("app_workflow_mode", "expert");
        window.localStorage.setItem("yt_use_alternative_tts_v1", "0");
        window.localStorage.setItem("yt_tts_service_type_v1", "native");
        window.localStorage.setItem("yt_section_order_v1", "video-first");
        window.localStorage.setItem("yt_spoken_languages_v1", JSON.stringify(["he"]));
        window.localStorage.setItem("yt_target_languages_v1", JSON.stringify(["he", "es"]));
        window.localStorage.setItem("yt_shown_languages_v1", JSON.stringify(["en", "he", "es"]));
        window.localStorage.setItem("yt_primary_tts_lang_v1", "");
        window.localStorage.setItem("yt_tts_ratios_v1", JSON.stringify({ he: 1, es: 1 }));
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
        { name: "Spanish Mock", lang: "es-ES", voiceURI: "mock-es", default: false, localService: true },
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
      .fill(`/fixtures/L2Ryrr6txwA/en.json\n/fixtures/L2Ryrr6txwA/he.json\n/fixtures/L2Ryrr6txwA/es.json`);
    await page.locator('[data-testid="fetch-web-demo-subtitles-button"]').click();
    await page
      .locator('[data-testid="web-demo-status-banner"]', { hasText: "Successfully loaded" })
      .first()
      .waitFor({ state: "visible" });
    await page.waitForTimeout(300);

    // Switch to Stage 1 -> open "2. Blacklisted Languages" -> blacklist es
    await page.getByTestId("stage-step-1").click();
    await page.waitForTimeout(250);
    const blacklistHeader = page.getByText(/2\.\s*Blacklisted Languages/i).first();
    await blacklistHeader.waitFor({ state: "visible", timeout: 10000 });
    await blacklistHeader.click();
    const esBlacklistBtn = page.getByTestId("stage-2-toggle-blacklist-es");
    await esBlacklistBtn.waitFor({ state: "visible", timeout: 10000 });
    await esBlacklistBtn.click();
    await page.waitForTimeout(200);

    // Go to Stage 3 and play row 0 (only he should be spoken)
    await page.getByTestId("stage-step-3").click();
    await page.waitForSelector('[data-testid="player-control-play-pause"]', { timeout: 15000 });
    await page.waitForTimeout(250);

    await page.evaluate(() => {
      window.__MOCK_SPOKEN_LOG__.length = 0;
      window.__MOCK_PLAYER_TIME__ = 0.5;
    });
    await page.getByTestId("player-control-play-pause").click();
    await page.waitForTimeout(220);

    for (const t of [1.2, 2.0, 2.95, 3.2]) {
      await page.evaluate((sec) => { window.__MOCK_PLAYER_TIME__ = sec; }, t);
      await page.waitForTimeout(240);
    }
    await page.waitForTimeout(300);

    const pass1: string[] = await page.evaluate(() =>
      window.__MOCK_SPOKEN_LOG__.map((s: { text: string }) => s.text),
    );
    console.log("Pass 1 (he only on row 0):", pass1);
    assert.ok(pass1.some((t) => t.includes("משפט ראשון")), "Row 0 he must be spoken on pass 1");
    assert.ok(!pass1.some((t) => t.includes("Primera frase")), "Row 0 es must not be spoken while blacklisted");

    // Pause video, switch to Stage 1, un-blacklist es ONLY (no remove/re-add, no table row click!)
    await page.getByTestId("player-control-play-pause").click();
    await page.waitForTimeout(150);
    await page.getByTestId("stage-step-1").click();
    await page.waitForTimeout(250);
    if (!(await esBlacklistBtn.isVisible().catch(() => false))) {
      await blacklistHeader.click();
      await esBlacklistBtn.waitFor({ state: "visible", timeout: 10000 });
    }
    await esBlacklistBtn.click();
    await page.waitForTimeout(200);

    // Return to Stage 3 and play back through row 0 and into row 1 without clicking any table row
    await page.getByTestId("stage-step-3").click();
    await page.waitForSelector('[data-testid="player-control-play-pause"]', { timeout: 15000 });
    await page.evaluate(() => {
      window.__MOCK_SPOKEN_LOG__.length = 0;
      window.__MOCK_PLAYER_TIME__ = 1.2;
    });
    await page.getByTestId("player-control-play-pause").click();
    await page.waitForTimeout(220);
    for (const t of [2.0, 2.95, 3.2, 3.8, 4.6, 5.45, 5.7]) {
      await page.evaluate((sec) => { window.__MOCK_PLAYER_TIME__ = sec; }, t);
      await page.waitForTimeout(240);
    }
    await page.waitForTimeout(350);

    const pass2: string[] = await page.evaluate(() =>
      window.__MOCK_SPOKEN_LOG__.map((s: { text: string }) => s.text),
    );
    console.log("Pass 2 (after enabling es without row click):", pass2);
    assert.ok(
      pass2.some((t) => t.includes("Primera frase")),
      `Row 0 es MUST play once enabled without clicking row, got: ${JSON.stringify(pass2)}`,
    );
    assert.ok(
      !pass2.some((t) => t.includes("משפט ראשון")),
      `Row 0 he MUST NOT repeat on pass 2, got: ${JSON.stringify(pass2)}`,
    );
    assert.ok(
      pass2.some((t) => t.includes("משפט שני")),
      `Row 1 he MUST play automatically without clicking row, got: ${JSON.stringify(pass2)}`,
    );
    assert.ok(
      pass2.some((t) => t.includes("Segunda frase")),
      `Row 1 es MUST play automatically without clicking row, got: ${JSON.stringify(pass2)}`,
    );
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join("; ")}`);
    console.log("✅ PASS: Live Chromium E2E confirmed newly enabled language & rows play automatically.");
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=========================================================================");
  console.log("🧪 Verifying TTS Language Re-Add & Row-Skip Regression Fixes");
  console.log("=========================================================================");
  runUnitTests();
  await runLiveE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL TTS LANGUAGE RE-ADD & ROW-SKIP CHECKS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
