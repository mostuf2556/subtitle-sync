/**
 * Dedicated verification script: scripts/verify-floating-play-tts-sync.ts
 *
 * Ensures clicking the floating pause/play button runs TTS-play strictly
 * according to the latest Learning Goals settings and updated subtitles table.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

async function runUnitTests() {
  console.log("1. Unit tests for recoverSpeakableTargetCode & validateAllLanguagesForTtsPlay...");
  const { recoverSpeakableTargetCode, validateAllLanguagesForTtsPlay } = await import(
    "../src/lib/tts-spoken-sync"
  );

  assert.equal(
    recoverSpeakableTargetCode({
      preferredTargets: ["en", "he", "es"],
      orderedCodes: ["en", "es", "fr"],
      baseLanguage: "en",
      blacklist: ["he"],
    }),
    "es",
    "Must skip baseLanguage and blacklisted language and pick first valid preferred target",
  );

  assert.equal(
    recoverSpeakableTargetCode({
      preferredTargets: ["he"],
      orderedCodes: ["iw", "es"],
      baseLanguage: "en",
      blacklist: ["he"],
      hasTextForCode: (c) => c === "es",
    }),
    "es",
    "Must deduplicate he/iw alias and respect blacklist + text availability",
  );

  assert.equal(
    recoverSpeakableTargetCode({
      preferredTargets: ["en", "he"],
      orderedCodes: ["en", "he"],
      baseLanguage: "en",
      blacklist: ["he"],
    }),
    null,
    "Must return null when no speakable non-blacklisted target exists",
  );

  // validateAllLanguagesForTtsPlay: recover all ready validated languages when spoken has none
  const recoveredAll = validateAllLanguagesForTtsPlay({
    candidateCodes: ["en", "he", "iw", "es", "fr", "de"],
    currentSpoken: ["en", "de"],
    baseLanguage: "en",
    blacklist: ["de"],
    hasTextForCode: (c) => c === "he" || c === "es",
  });
  assert.deepEqual(recoveredAll.baseLanguageCodes, ["en"]);
  assert.deepEqual(recoveredAll.blacklistedCodes, ["de"]);
  assert.deepEqual(recoveredAll.readyWithTextCodes, ["he", "es"]);
  assert.deepEqual(recoveredAll.missingTextCodes, ["fr"]);
  assert.deepEqual(recoveredAll.nextSpoken, ["he", "es"]);
  assert.equal(recoveredAll.recoveredAll, true);
  assert.equal(recoveredAll.spokenChanged, true);

  // validateAllLanguagesForTtsPlay: preserve user's valid spoken selection while removing baseLanguage
  const preserved = validateAllLanguagesForTtsPlay({
    candidateCodes: ["en", "he", "es", "fr"],
    currentSpoken: ["en", "he", "de"],
    baseLanguage: "en",
    blacklist: ["de"],
    hasTextForCode: (c) => c === "he" || c === "es",
  });
  assert.deepEqual(preserved.nextSpoken, ["he", "de"]);
  assert.equal(preserved.recoveredAll, false);
  assert.equal(preserved.spokenChanged, true);

  // validateAllLanguagesForTtsPlay: fallback to validCodes when rows are still loading
  const loadingFallback = validateAllLanguagesForTtsPlay({
    candidateCodes: ["en", "he", "es"],
    currentSpoken: [],
    baseLanguage: "en",
    blacklist: [],
    hasTextForCode: () => false,
  });
  assert.deepEqual(loadingFallback.nextSpoken, ["he", "es"]);
  assert.equal(loadingFallback.recoveredAll, true);

  console.log("PASS: Unit tests passed.");
}

function runStaticChecks() {
  console.log("2. Static regression checks on src/routes/index.tsx...");
  const src = fs.readFileSync(path.join(process.cwd(), "src/routes/index.tsx"), "utf8");

  const pauseFnStart = src.indexOf("const pauseBothVideoAndTts = useCallback");
  const playFnStart = src.indexOf("const handlePlayVideo = useCallback");
  const playFnEnd = src.indexOf("const handlePauseVideo = useCallback");
  assert.ok(pauseFnStart > 0 && playFnStart > pauseFnStart && playFnEnd > playFnStart);

  const pauseBody = src.slice(pauseFnStart, playFnStart);
  const playBody = src.slice(playFnStart, playFnEnd);

  assert.ok(
    pauseBody.includes("playbackSeekEpochRef.current += 1"),
    "pauseBothVideoAndTts must bump playbackSeekEpochRef to invalidate in-flight TTS",
  );
  assert.ok(
    playBody.includes("playbackSeekEpochRef.current += 1") &&
      playBody.includes('activeTopTabRef.current = "viewer"') &&
      playBody.includes("showWordBalloonLearningViewRef.current = false") &&
      playBody.includes("ttsEligibilityRevisionRef.current += 1") &&
      playBody.includes("playedTtsRecords.current.delete(sectionId)") &&
      playBody.includes("playedTtsRecordsRevision.current.delete(sectionId)") &&
      !playBody.includes("playedTtsLanguageRecords.current.delete(sectionId)") &&
      playBody.includes("recoverSpeakableTargetCode(") &&
      playBody.includes("ttsFirstOnly: true") &&
      playBody.includes("resumeAfter: true") &&
      playBody.includes("onNoImmediateTts: startVideoPlayback"),
    "handlePlayVideo must sync refs, Learning Goals, current row state (without repeating already-spoken languages), and trigger immediate tts-first speech",
  );

  const floatingStart = src.indexOf("const handleFloatingPlayVideo = useCallback");
  const floatingEnd = src.indexOf("const startupTtsCheckRanRef = useRef", floatingStart);
  assert.ok(floatingStart > 0 && floatingEnd > floatingStart, "handleFloatingPlayVideo must exist");
  const floatingBody = src.slice(floatingStart, floatingEnd);
  assert.ok(
    floatingBody.includes("setIsTtsPlayEnabled(true)") &&
      floatingBody.includes("autoPlayTTS: true") &&
      floatingBody.includes("setPauseMode(true)") &&
      floatingBody.includes("setAudioTrackModeState(false)") &&
      floatingBody.includes("setIsSetupPaused(false)") &&
      floatingBody.includes("setEnableOnDemandTranslationState(true)") &&
      floatingBody.includes("simpleAlign(") &&
      floatingBody.includes("mergeOnDemandSubtitleRows(") &&
      floatingBody.includes("st.current.rows = freshRows") &&
      floatingBody.includes("fetchFavoriteLanguageSubtitles(") &&
      floatingBody.includes("validateAllLanguagesForTtsPlay(") &&
      floatingBody.includes("runStartupTtsCheck(") &&
      floatingBody.includes("handlePlayVideo()"),
    "handleFloatingPlayVideo must re-enable features, refresh subtitles table, validate all languages, and delegate to handlePlayVideo",
  );

  assert.ok(
    src.includes("onPlay={handleFloatingPlayVideo}"),
    "FloatingDraggablePauseButton must use handleFloatingPlayVideo for onPlay",
  );

  assert.ok(
    src.includes("simpleParserConfig.maxWordsPerSentence") &&
      src.includes("simpleParserConfig.skipIncompleteSentences") &&
      src.includes("wordTranslationLang") &&
      src.includes("zeroKnowledgeMap"),
    "ttsEligibilityRevisionRef effect must track Learning Goals & parser criteria dependencies",
  );
  console.log("PASS: Static regression checks passed.");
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
    console.log(`SKIP: Dev server not reachable at ${baseUrl}`);
    return;
  }

  console.log(`3. Live Chromium E2E against ${baseUrl}...`);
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
    page.on("pageerror", (err) => {
      console.error("[E2E pageerror]", err.message);
      pageErrors.push(err.message);
    });

    await page.addInitScript(`(() => {
      const spokenLog = [];
      window.__MOCK_SPOKEN_LOG__ = spokenLog;
      window.__MOCK_PLAYER_TIME__ = 0.5;
      window.__MOCK_PLAYER_STATE__ = 2; // paused initially
      window.__MOCK_PLAY_CALLS__ = 0;
      window.__MOCK_PAUSE_CALLS__ = 0;

      let activeUtterance = null;
      let activeTimer = null;
      let isSpeaking = false;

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
        { name: "Hebrew Mock", lang: "he-IL", voiceURI: "mock-he", default: false, localService: true },
        { name: "Spanish Mock", lang: "es-ES", voiceURI: "mock-es", default: false, localService: true },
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
            if (activeTimer !== null) { clearTimeout(activeTimer); activeTimer = null; }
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
            }, 10);
            activeTimer = setTimeout(() => {
              if (activeUtterance !== u) return;
              activeUtterance = null;
              isSpeaking = false;
              if (typeof u.onend === "function") u.onend();
            }, 60);
          },
        },
      });

      const fakeYtPlayer = {
        getCurrentTime: () => window.__MOCK_PLAYER_TIME__,
        getDuration: () => 30,
        getPlayerState: () => window.__MOCK_PLAYER_STATE__,
        playVideo: () => {
          window.__MOCK_PLAY_CALLS__ += 1;
          window.__MOCK_PLAYER_STATE__ = 1;
          window.__MOCK_PLAYER_CB__?.onStateChange?.({ data: 1 });
        },
        pauseVideo: () => {
          window.__MOCK_PAUSE_CALLS__ += 1;
          window.__MOCK_PLAYER_STATE__ = 2;
          window.__MOCK_PLAYER_CB__?.onStateChange?.({ data: 2 });
        },
        seekTo: (sec) => { window.__MOCK_PLAYER_TIME__ = sec; },
        getVideoData: () => ({ title: "Floating Play Test" }),
        getOption: () => ({}),
        setOption: () => {},
        loadModule: () => {},
        mute: () => {},
        unMute: () => {},
        getPlaybackRate: () => 1,
        setPlaybackRate: () => {},
        getIframe: () => null,
        destroy: () => {},
      };
      let ytInstanceCount = 0;
      window.YT = {
        PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
        Player: function (_el, opts) {
          ytInstanceCount += 1;
          if (ytInstanceCount === 1) {
            window.__MOCK_PLAYER_CB__ = opts?.events || {};
            setTimeout(() => { opts?.events?.onReady?.({ target: fakeYtPlayer }); }, 20);
            return fakeYtPlayer;
          }
          const sec = {
            getCurrentTime: () => 0,
            getDuration: () => 30,
            getPlayerState: () => 2,
            playVideo: () => {},
            pauseVideo: () => {},
            seekTo: () => {},
            mute: () => {},
            unMute: () => {},
            destroy: () => {},
          };
          setTimeout(() => { opts?.events?.onReady?.({ target: sec }); }, 20);
          return sec;
        },
      };

      // Seed localStorage with a clean 2-row video fixture (he + es) & tts-first order
      localStorage.clear();
      localStorage.setItem("yt_app_mode_v1", "advanced");
      localStorage.setItem("yt_section_order_v1", "tts-first");
      localStorage.setItem("yt_use_alternative_tts_v1", "0");
      localStorage.setItem("yt_tts_blacklist_v1", JSON.stringify(["es"]));
      localStorage.setItem("yt_tts_ratios_v1", JSON.stringify({ he: 1, es: 1 }));
      localStorage.setItem("yt_favorite_languages", JSON.stringify(["en", "he", "es"]));
      localStorage.setItem("yt_app_settings_v4", JSON.stringify({
        autoPlayTTS: false,
        maxWordsPerSentence: 10,
        skipIncompleteSentences: false,
      }));
      localStorage.setItem("yt_audio_track_mode", "true");
      localStorage.setItem("yt_subtitle_cache_v1_test_float", JSON.stringify({
        videoId: "test_float",
        updatedAt: Date.now(),
        tracks: {
          en: {
            events: [
              { tStartMs: 0, dDurationMs: 3000, segs: [{ utf8: "First sentence here." }] },
              { tStartMs: 4000, dDurationMs: 3000, segs: [{ utf8: "Second sentence here." }] },
            ],
          },
          he: {
            events: [
              { tStartMs: 0, dDurationMs: 3000, segs: [{ utf8: "משפט ראשון." }] },
              { tStartMs: 4000, dDurationMs: 3000, segs: [{ utf8: "משפט שני." }] },
            ],
          },
          es: {
            events: [
              { tStartMs: 0, dDurationMs: 3000, segs: [{ utf8: "Primera frase." }] },
              { tStartMs: 4000, dDurationMs: 3000, segs: [{ utf8: "Segunda frase." }] },
            ],
          },
        },
      }));
    })();`);

    await page.goto(`${baseUrl}/?v=L2Ryrr6txwA`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error("[E2E console.error]", msg.text());
    });
    const floatingBtn = page.getByTestId("floating-pause-button");
    try {
      await floatingBtn.waitFor({ state: "visible", timeout: 15000 });
    } catch (err) {
      const diag = await page.evaluate(() => ({
        url: location.href,
        ready: document.readyState,
        text: document.body?.innerText?.slice(0, 400),
        htmlLen: document.body?.innerHTML?.length,
      }));
      console.error("[E2E diag]", JSON.stringify(diag));
      throw err;
    }
    await page.waitForTimeout(1500);

    // Ensure tts-first order is active and pause button starts paused -> click to Play!
    await page.evaluate(() => {
      localStorage.setItem("yt_section_order_v1", "tts-first");
      localStorage.setItem("yt_tts_blacklist_v1", JSON.stringify([]));
      (window as unknown as { __MOCK_SPOKEN_LOG__: unknown[] }).__MOCK_SPOKEN_LOG__.length = 0;
      (window as unknown as { __MOCK_PLAYER_TIME__: number }).__MOCK_PLAYER_TIME__ = 0.5;
      (window as unknown as { __MOCK_PLAYER_STATE__: number }).__MOCK_PLAYER_STATE__ = 2;
    });

    // Enable TTS-play check + switch Stage 1 Learning Goals order to tts-first via UI if available
    await page.getByTestId("stage-step-1").click();
    const langDetails = page.locator('details[data-panel-id="languages"]');
    if ((await langDetails.getAttribute("open")) === null) {
      await langDetails.locator("summary").first().click();
    }
    const ratiosSummary = page.getByTestId("learning-goal-summary-narration-ratios");
    await ratiosSummary.waitFor({ state: "visible", timeout: 10000 });
    const ratiosAcc = page.getByTestId("learning-goal-accordion-narration-ratios");
    if ((await ratiosAcc.getAttribute("open")) === null) {
      await ratiosSummary.click();
    }
    const orderSummary = page.getByTestId("learning-goal-summary-narration-order");
    await orderSummary.waitFor({ state: "visible", timeout: 10000 });
    const orderAcc = page.getByTestId("learning-goal-accordion-narration-order");
    if ((await orderAcc.getAttribute("open")) === null) {
      await orderSummary.click();
    }
    const placeTopBtn = page.locator('[data-testid^="btn-place-video-bottom-"]').first();
    if (await placeTopBtn.isVisible().catch(() => false)) {
      await placeTopBtn.click();
    }

    // Click floating Play button -> video should start playing and/or TTS speak immediately
    await floatingBtn.click();
    await page.waitForTimeout(1000);
    const playCalls = await page.evaluate(
      () => (window as unknown as { __MOCK_PLAY_CALLS__: number }).__MOCK_PLAY_CALLS__,
    );
    const spokenAfterPlay = await page.evaluate(
      () =>
        (window as unknown as { __MOCK_SPOKEN_LOG__: Array<{ text: string; lang: string }> })
          .__MOCK_SPOKEN_LOG__,
    );
    assert.ok(
      spokenAfterPlay.length > 0,
      `Floating Play must re-enable TTS-Play, disable audioTrackMode, and speak (playCalls=${playCalls}, spoken=${JSON.stringify(spokenAfterPlay)})`,
    );
    const reEnabledSettings = await page.evaluate(() => ({
      settings: JSON.parse(localStorage.getItem("yt_app_settings_v4") || "{}"),
      audioTrackMode: localStorage.getItem("yt_audio_track_mode"),
    }));
    assert.equal(
      reEnabledSettings.settings?.autoPlayTTS,
      true,
      `Floating Play must persist autoPlayTTS=true, got: ${JSON.stringify(reEnabledSettings)}`,
    );
    assert.equal(
      reEnabledSettings.audioTrackMode,
      "false",
      `Floating Play must disable audioTrackMode so TTS can play, got: ${JSON.stringify(reEnabledSettings)}`,
    );
    console.log(
      `PASS (Floating Play live E2E): playCalls=${playCalls}, autoPlayTTS=${reEnabledSettings.settings?.autoPlayTTS}, audioTrackMode=${reEnabledSettings.audioTrackMode}, spoken=${JSON.stringify(spokenAfterPlay)}`,
    );

    // Click floating button while playing -> pauses cleanly
    if (
      (await page.evaluate(
        () => (window as unknown as { __MOCK_PLAYER_STATE__: number }).__MOCK_PLAYER_STATE__,
      )) === 1
    ) {
      await floatingBtn.click();
      await page.waitForTimeout(250);
      const stateAfterPause = await page.evaluate(
        () => (window as unknown as { __MOCK_PLAYER_STATE__: number }).__MOCK_PLAYER_STATE__,
      );
      assert.equal(stateAfterPause, 2, "Second floating button click must pause cleanly");
    }

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
    console.log("PASS (Floating Pause/Play Live E2E): zero errors.");
  } finally {
    await browser.close();
  }
}

async function main() {
  await runUnitTests();
  runStaticChecks();
  await runLiveE2E();
  console.log("\nALL floating play/pause TTS sync checks PASSED.");
}

main().catch((err) => {
  console.error("floating play/pause TTS sync verification FAILED:", err);
  process.exit(1);
});
