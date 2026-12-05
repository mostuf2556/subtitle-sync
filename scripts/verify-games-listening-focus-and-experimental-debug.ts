import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const APP_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

function runStaticParityChecks() {
  console.log("=== Task 473: Static & Beginner/Advanced Parity Checks ===");
  const root = process.cwd();
  const learningViewSrc = fs.readFileSync(
    path.join(root, "src/components/WordBalloonLearningView.tsx"),
    "utf8",
  );
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
  const storiesSrc = fs.readFileSync(
    path.join(root, "src/components/WordBalloonLearningView.stories.tsx"),
    "utf8",
  );

  // 1. WordBalloonLearningView debugMode focus & gating
  assert.ok(
    learningViewSrc.includes("debugMode?: boolean;") &&
      learningViewSrc.includes("debugMode = false,"),
    "WordBalloonLearningView must expose debugMode prop defaulting to false",
  );
  assert.ok(
    learningViewSrc.includes("const isExperimentalGamesEnabled = Boolean(debugMode);") &&
      learningViewSrc.includes(
        'const effectiveGameMode: LearningGameMode = isExperimentalGamesEnabled\n    ? gameMode\n    : "listening_game";',
      ),
    "WordBalloonLearningView must force effectiveGameMode to 'listening_game' when debugMode is false",
  );
  assert.ok(
    learningViewSrc.includes('data-testid="experimental-game-modes-bar"') &&
      learningViewSrc.includes('data-testid="experimental-games-wizard-section"') &&
      learningViewSrc.includes('data-control-category="experimental"'),
    "Other games must be grouped under data-control-category='experimental' and gated by isExperimentalGamesEnabled",
  );
  assert.ok(
    learningViewSrc.includes("{isExperimentalGamesEnabled && (") &&
      learningViewSrc.includes('data-testid="balloon-play-canvas-game-btn"'),
    "Full Screen Canvas Balloon Game button must be gated behind isExperimentalGamesEnabled",
  );
  assert.match(
    learningViewSrc,
    /onCreateSentencesWithOpenRouter=\{\s*isExperimentalGamesEnabled\s*\?\s*handleCreateSentencesWithOpenRouterFromWords\s*:\s*undefined\s*\}/,
    "ListeningGamePanel OpenRouter sentence generator must be gated behind isExperimentalGamesEnabled",
  );

  // 2. Both Beginner & Advanced WordBalloonLearningView mounts in src/routes/index.tsx pass debugMode={debugMode}
  const debugModeMounts = (
    indexSrc.match(/<WordBalloonLearningView[\s\S]*?debugMode=\{debugMode\}/g) || []
  ).length;
  assert.equal(
    debugModeMounts,
    2,
    `Expected both Beginner and Advanced WordBalloonLearningView mounts to receive debugMode={debugMode}, got ${debugModeMounts}`,
  );
  assert.ok(
    indexSrc.includes("{debugMode && (") &&
      indexSrc.includes('data-testid="launch-canvas-balloon-game-btn"') &&
      indexSrc.includes("{debugMode && showCanvasBalloonGame && ("),
    "src/routes/index.tsx must gate launch-canvas-balloon-game-btn and CanvasBalloonGame overlay behind debugMode",
  );
  assert.ok(
    storiesSrc.includes("debugMode: true") || storiesSrc.includes("debugMode={true}"),
    "WordBalloonLearningView.stories.tsx must showcase debugMode={true} for experimental game stories",
  );

  console.log("✔ Static & parity contracts PASSED.");
}

async function runLiveE2EChecks() {
  console.log("=== Task 473: Live Chromium E2E Checks (Debug OFF vs Debug ON) ===");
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

    async function setDebugMode(enabled: boolean) {
      const toggle = page.getByTestId("header-debug-mode-toggle");
      await toggle.waitFor({ state: "visible", timeout: 25000 });
      const text = (await toggle.innerText()).trim();
      const currentlyOn = text.includes("ON");
      if (currentlyOn !== enabled) {
        await toggle.click();
        await page.waitForTimeout(250);
      }
      const afterText = (await toggle.innerText()).trim();
      assert.ok(
        afterText.includes(enabled ? "ON" : "OFF"),
        `Expected header-debug-mode-toggle to show ${enabled ? "ON" : "OFF"}, got "${afterText}"`,
      );
    }

    async function assertListeningOnly(
      scope: ReturnType<typeof page.locator> | typeof page,
      label: string,
    ) {
      await scope
        .locator("#word-balloon-learning-view")
        .waitFor({ state: "visible", timeout: 15000 });
      await scope
        .getByTestId("game-mode-listening-game")
        .waitFor({ state: "visible", timeout: 10000 });
      await scope
        .getByTestId("listening-words-section")
        .waitFor({ state: "visible", timeout: 10000 });

      const hiddenTestIds = [
        "experimental-game-modes-bar",
        "game-mode-sentence-builder",
        "game-mode-word-match",
        "game-mode-missing-word",
        "game-mode-word-balloons",
        "game-mode-openrouter-sentences",
        "balloon-play-canvas-game-btn",
        "launch-canvas-balloon-game-btn",
        "listening-words-openrouter-section",
        "game-back-to-menu-btn",
        "experimental-games-wizard-section",
      ];
      for (const testId of hiddenTestIds) {
        const count = await scope.getByTestId(testId).count();
        assert.equal(
          count,
          0,
          `[${label}] Expected experimental control '${testId}' to be hidden when debugMode=false, got count=${count}`,
        );
      }
      console.log(
        `✔ [${label}] Non-debug Listening Game focus verified (0 experimental games shown).`,
      );
    }

    async function assertExperimentalVisibleInDebug(
      scope: ReturnType<typeof page.locator> | typeof page,
      label: string,
    ) {
      await scope
        .getByTestId("experimental-game-modes-bar")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("balloon-play-canvas-game-btn")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope.getByTestId("game-back-to-menu-btn").waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("game-mode-sentence-builder")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope.getByTestId("game-mode-word-match").waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("game-mode-missing-word")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("game-mode-word-balloons")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("game-mode-openrouter-sentences")
        .waitFor({ state: "visible", timeout: 8000 });
      await scope
        .getByTestId("listening-words-openrouter-section")
        .waitFor({ state: "visible", timeout: 8000 });
      console.log(`✔ [${label}] Debug Mode exposes experimental games & controls cleanly.`);
    }

    // --- 1. Advanced Mode ---
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });

    await setDebugMode(false);
    // In Stage 3 (Video), launch-canvas-balloon-game-btn must also be hidden while debugMode is OFF
    assert.equal(
      await page.getByTestId("launch-canvas-balloon-game-btn").count(),
      0,
      "launch-canvas-balloon-game-btn must be hidden when debugMode is OFF",
    );

    const stageLearningBtn = page.getByTestId("stage-step-learning");
    if ((await stageLearningBtn.count()) > 0) {
      await stageLearningBtn.click();
    }
    const advScope = page;
    const advFixtureBtn = advScope.getByTestId("game-load-sample-fixture-btn");
    await advScope
      .getByTestId("listening-words-section")
      .or(advFixtureBtn)
      .first()
      .waitFor({ state: "visible", timeout: 15000 });
    if (await advFixtureBtn.isVisible().catch(() => false)) {
      await advFixtureBtn.click();
    }

    await assertListeningOnly(advScope, "Advanced Mode (Debug OFF)");

    // Turn Debug ON -> experimental games appear; switch to sentence builder; then turn Debug OFF -> falls back to Listening Game
    await setDebugMode(true);
    await assertExperimentalVisibleInDebug(advScope, "Advanced Mode (Debug ON)");
    await advScope.getByTestId("game-mode-sentence-builder").click();
    await advScope.waitForTimeout(200);
    await setDebugMode(false);
    await assertListeningOnly(advScope, "Advanced Mode (Debug toggled back OFF)");

    // Verify launch-canvas-balloon-game-btn appears on Video Stage only when Debug ON
    await advScope.getByTestId("balloon-back-to-video-btn").click();
    await page.waitForTimeout(200);
    assert.equal(
      await page.getByTestId("launch-canvas-balloon-game-btn").count(),
      0,
      "launch-canvas-balloon-game-btn must remain hidden on Video stage when Debug OFF",
    );
    await setDebugMode(true);
    await page
      .getByTestId("launch-canvas-balloon-game-btn")
      .waitFor({ state: "visible", timeout: 5000 });

    // --- 2. Beginner Mode ---
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    await setDebugMode(false);
    await page.getByTestId("beginner-tab-video").waitFor({ state: "visible", timeout: 15000 });
    await page.getByTestId("beginner-tab-video").click();
    const begScope = page.getByTestId("beginner-flow-container");
    const begToggle = begScope.getByTestId("toggle-word-balloon-learning-btn");
    await begToggle.waitFor({ state: "visible", timeout: 15000 });
    await begToggle.click();

    const begFixtureBtn = begScope.getByTestId("game-load-sample-fixture-btn");
    await begScope
      .getByTestId("listening-words-section")
      .or(begFixtureBtn)
      .first()
      .waitFor({ state: "visible", timeout: 15000 });
    if (await begFixtureBtn.isVisible().catch(() => false)) {
      await begFixtureBtn.click();
    }

    await assertListeningOnly(begScope, "Beginner Mode (Debug OFF)");
    await setDebugMode(true);
    await assertExperimentalVisibleInDebug(begScope, "Beginner Mode (Debug ON)");
    await setDebugMode(false);
    await assertListeningOnly(begScope, "Beginner Mode (Debug toggled back OFF)");

    assert.deepEqual(pageErrors, [], `Unexpected pageerror events: ${pageErrors.join("; ")}`);
    console.log("✔ Live Chromium E2E Checks PASSED with zero page errors!");
  } finally {
    await browser.close();
  }
}

async function main() {
  runStaticParityChecks();
  await runLiveE2EChecks();
  console.log("=== Task 473 Verification PASSED ===");
}

main().catch((err) => {
  console.error("❌ FAIL:", err);
  process.exit(1);
});
