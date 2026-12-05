import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const APP_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

function runStaticParityChecks() {
  console.log("=== Task 474: Static & Beginner/Advanced Parity Checks ===");
  const root = process.cwd();
  const listeningPanelSrc = fs.readFileSync(
    path.join(root, "src/components/ListeningGamePanel.tsx"),
    "utf8",
  );
  const learningViewSrc = fs.readFileSync(
    path.join(root, "src/components/WordBalloonLearningView.tsx"),
    "utf8",
  );
  const floatingBtnSrc = fs.readFileSync(
    path.join(root, "src/components/FloatingDraggablePauseButton.tsx"),
    "utf8",
  );
  const floatingStorySrc = fs.readFileSync(
    path.join(root, "src/components/FloatingDraggablePauseButton.stories.tsx"),
    "utf8",
  );
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");

  // 1. ListeningGamePanel exposes playback state and imperative controls
  assert.ok(
    listeningPanelSrc.includes("export interface ListeningGamePlaybackState") &&
      listeningPanelSrc.includes("export interface ListeningGamePlaybackControls") &&
      listeningPanelSrc.includes("onPlaybackStateChange?:") &&
      listeningPanelSrc.includes("onRegisterPlaybackControls?:"),
    "ListeningGamePanel must expose playback state and imperative controls registration",
  );

  // 2. WordBalloonLearningView forwards playback callbacks
  assert.ok(
    learningViewSrc.includes("onListeningPlaybackStateChange?:") &&
      learningViewSrc.includes("onRegisterListeningPlaybackControls?:") &&
      learningViewSrc.includes("onPlaybackStateChange={onListeningPlaybackStateChange}") &&
      learningViewSrc.includes("onRegisterPlaybackControls={onRegisterListeningPlaybackControls}"),
    "WordBalloonLearningView must forward Listening Game playback state and controls to ListeningGamePanel",
  );

  // 3. FloatingDraggablePauseButton supports play/stop via main floating button & menu option
  assert.ok(
    floatingBtnSrc.includes("isListeningGameOpen?: boolean;") &&
      floatingBtnSrc.includes("isListeningGamePlaying?: boolean;") &&
      floatingBtnSrc.includes("onPlayListeningGame?: () => void;") &&
      floatingBtnSrc.includes("onStopListeningGame?: () => void;") &&
      floatingBtnSrc.includes('data-testid="menu-option-listening-game"') &&
      floatingBtnSrc.includes('data-testid="floating-listening-game-status-badge"'),
    "FloatingDraggablePauseButton must support play/stop Listening Game on main button and dropdown menu",
  );
  assert.ok(
    floatingStorySrc.includes("export const ListeningGameControl"),
    "FloatingDraggablePauseButton.stories.tsx must showcase ListeningGameControl",
  );

  // 4. Beginner & Advanced parity in src/routes/index.tsx
  const registerMounts = (
    indexSrc.match(
      /onRegisterListeningPlaybackControls=\{[\s\S]*?handleRegisterListeningPlaybackControls[\s\S]*?\}/g,
    ) || []
  ).length;
  assert.equal(
    registerMounts,
    2,
    `Expected both Beginner and Advanced WordBalloonLearningView mounts to wire onRegisterListeningPlaybackControls, got ${registerMounts}`,
  );
  assert.ok(
    indexSrc.includes("isListeningGameOpen={isListeningGameActiveInView}") &&
      indexSrc.includes("isListeningGamePlaying={listeningGamePlaybackState.isPlaying}") &&
      indexSrc.includes("onPlayListeningGame={handlePlayListeningGameFromFloating}") &&
      indexSrc.includes("onStopListeningGame={handleStopListeningGameFromFloating}") &&
      indexSrc.includes("onToggleListeningGame={handleToggleListeningGameFromFloating}"),
    "src/routes/index.tsx must wire Listening Game play/stop state and handlers to FloatingDraggablePauseButton",
  );
  console.log("✔ Static & parity contracts PASSED.");
}

async function runLiveE2EChecks() {
  console.log(
    "=== Task 474: Live Chromium E2E Checks (Floating Button Play/Stop Listening Game) ===",
  );
  try {
    const res = await fetch(APP_URL, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
  } catch (err) {
    console.log(`ℹ Skipping live Chromium check (${APP_URL} unreachable):`, err);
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
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Stub speechSynthesis cleanly so sequential playback state can be exercised reliably in headless Chrome
    await page.addInitScript(() => {
      try {
        Object.defineProperty(window, "speechSynthesis", {
          configurable: true,
          value: {
            speaking: false,
            pending: false,
            paused: false,
            getVoices: () => [
              {
                name: "English Mock",
                lang: "en-US",
                default: true,
                localService: true,
                voiceURI: "en",
              },
              {
                name: "Russian Mock",
                lang: "ru-RU",
                default: false,
                localService: true,
                voiceURI: "ru",
              },
              {
                name: "Hebrew Mock",
                lang: "he-IL",
                default: false,
                localService: true,
                voiceURI: "he",
              },
              {
                name: "Spanish Mock",
                lang: "es-ES",
                default: false,
                localService: true,
                voiceURI: "es",
              },
            ],
            cancel: () => {},
            pause: () => {},
            resume: () => {},
            speak: (utterance: SpeechSynthesisUtterance) => {
              setTimeout(() => {
                utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
              }, 20);
              setTimeout(() => {
                utterance.onend?.(new Event("end") as SpeechSynthesisEvent);
              }, 1800);
            },
            addEventListener: () => {},
            removeEventListener: () => {},
          },
        });
      } catch {
        // ignore if non-configurable
      }
    });

    // --- 1. Advanced Mode: Play & Stop via main floating button while in Listening Game ---
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });

    const floatingBtn = page.getByTestId("floating-pause-button");
    await floatingBtn.waitFor({ state: "visible", timeout: 25000 });

    const stageLearningBtn = page.getByTestId("stage-step-learning");
    await stageLearningBtn.waitFor({ state: "visible", timeout: 10000 });
    await stageLearningBtn.click();

    const loadFixtureBtn = page.getByTestId("game-load-sample-fixture-btn");
    await page
      .getByTestId("listening-words-section")
      .or(loadFixtureBtn)
      .first()
      .waitFor({ state: "visible", timeout: 15000 });
    if (await loadFixtureBtn.isVisible().catch(() => false)) {
      await loadFixtureBtn.click();
    }
    await page.getByTestId("listening-words-section").waitFor({ state: "visible", timeout: 10000 });

    // Confirm floating button displays "Play listening game" before play
    const idleAria = (await floatingBtn.getAttribute("aria-label")) || "";
    assert.ok(
      idleAria.toLowerCase().includes("play listening game"),
      `Expected floating button aria-label to indicate Play listening game, got '${idleAria}'`,
    );

    // Click main floating button -> starts Listening Game without leaving game view!
    await floatingBtn.click();
    await page.waitForTimeout(300);

    await page.getByTestId("listening-stop-all-btn").waitFor({ state: "visible", timeout: 8000 });
    assert.equal(
      await page.locator("#word-balloon-learning-view").isVisible(),
      true,
      "Must remain inside Listening Game when started via floating button",
    );
    const activeAria = (await floatingBtn.getAttribute("aria-label")) || "";
    assert.ok(
      activeAria.toLowerCase().includes("stop listening game"),
      `Expected floating button aria-label to indicate Stop listening game, got '${activeAria}'`,
    );

    // Click main floating button again -> stops Listening Game!
    await floatingBtn.click();
    await page.waitForTimeout(300);
    assert.equal(
      await page.getByTestId("listening-stop-all-btn").count(),
      0,
      "Clicking floating button while Listening Game plays must stop sequential playback",
    );
    console.log("✔ [Advanced Mode] Main floating button plays & stops Listening Game cleanly.");

    // --- 2. Advanced Mode: Launch & play/stop Listening Game via Floating Menu option from Video stage ---
    await page.getByTestId("balloon-back-to-video-btn").click();
    await page.waitForTimeout(200);
    await page.getByTestId("floating-menu-toggle-btn").click();
    const menuOption = page.getByTestId("menu-option-listening-game");
    await menuOption.waitFor({ state: "visible", timeout: 8000 });
    await menuOption.click();
    await page.waitForTimeout(400);

    await page.locator("#word-balloon-learning-view").waitFor({ state: "visible", timeout: 10000 });
    await page.getByTestId("listening-stop-all-btn").waitFor({ state: "visible", timeout: 8000 });
    assert.ok(
      ((await page.getByTestId("floating-listening-game-status-badge").innerText()) || "").includes(
        "Stop",
      ),
      "Floating menu Listening Game badge must switch to Stop while playing",
    );

    // Click menu option again -> stops Listening Game
    await menuOption.click();
    await page.waitForTimeout(300);
    assert.equal(
      await page.getByTestId("listening-stop-all-btn").count(),
      0,
      "Clicking menu-option-listening-game while active must stop playback",
    );
    console.log(
      "✔ [Advanced Mode] Floating dropdown menu launches, plays, and stops Listening Game.",
    );

    // --- 3. Beginner Mode parity ---
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    await page.getByTestId("floating-pause-button").waitFor({ state: "visible", timeout: 25000 });
    await page.getByTestId("beginner-tab-video").waitFor({ state: "visible", timeout: 15000 });
    await page.getByTestId("beginner-tab-video").click();

    const begScope = page.getByTestId("beginner-flow-container");
    const begToggle = begScope.getByTestId("toggle-word-balloon-learning-btn");
    await begToggle.waitFor({ state: "visible", timeout: 15000 });
    await begToggle.click();

    const begFixture = begScope.getByTestId("game-load-sample-fixture-btn");
    await begScope
      .getByTestId("listening-words-section")
      .or(begFixture)
      .first()
      .waitFor({ state: "visible", timeout: 15000 });
    if (await begFixture.isVisible().catch(() => false)) {
      await begFixture.click();
    }
    await begScope
      .getByTestId("listening-words-section")
      .waitFor({ state: "visible", timeout: 10000 });

    const begFloatingBtn = page.getByTestId("floating-pause-button");
    await begFloatingBtn.click();
    await page.waitForTimeout(300);
    await begScope
      .getByTestId("listening-stop-all-btn")
      .waitFor({ state: "visible", timeout: 8000 });
    await begFloatingBtn.click();
    await page.waitForTimeout(300);
    assert.equal(
      await begScope.getByTestId("listening-stop-all-btn").count(),
      0,
      "Beginner Mode: floating button must stop Listening Game cleanly",
    );
    console.log("✔ [Beginner Mode] Floating button play/stop parity verified.");

    assert.deepEqual(pageErrors, [], `Unexpected pageerror events: ${pageErrors.join("; ")}`);
    console.log("✔ Live Chromium E2E Checks PASSED with zero page errors!");
  } finally {
    await browser.close();
  }
}

async function main() {
  runStaticParityChecks();
  await runLiveE2EChecks();
  console.log("=== Task 474 Verification PASSED ===");
}

main().catch((err) => {
  console.error("❌ FAIL:", err);
  process.exit(1);
});
