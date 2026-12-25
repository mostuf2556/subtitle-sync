/**
 * Dedicated verification script: scripts/verify-developer-menu-modes.ts
 *
 * Verifies dividing Developer Mode into:
 * 1. All Menus ("full"): current menus unchanged.
 * 2. Filtered ("filtered"): rarely used menus tucked behind unfold buttons without resetting state.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

async function runUnitTests() {
  console.log("1. Unit tests for resolveInitialDeveloperMenuMode...");
  const { resolveInitialDeveloperMenuMode } = await import("../src/utils/developerMenuMode");

  assert.equal(resolveInitialDeveloperMenuMode(""), "filtered");
  assert.equal(resolveInitialDeveloperMenuMode("?dev_menus=filtered"), "filtered");
  assert.equal(resolveInitialDeveloperMenuMode("?dev_menus=clean"), "filtered");
  assert.equal(resolveInitialDeveloperMenuMode("?dev_menus=full"), "full");
  assert.equal(resolveInitialDeveloperMenuMode("?dev_menus=all"), "full");
  console.log("PASS: Unit tests for developerMenuMode passed.");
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

  console.log(`2. Live Chromium E2E against ${baseUrl}...`);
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

    await page.goto(`${baseUrl}/?v=L2Ryrr6txwA`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });

    const toggleGroup = page.getByTestId("dev-menu-mode-toggle");
    await toggleGroup.waitFor({ state: "visible", timeout: 15000 });

    // Default mode is now Filtered Menus
    assert.equal(await toggleGroup.getAttribute("data-dev-menu-mode"), "filtered");
    assert.equal(await page.getByTestId("dev-filtered-header-menus-toggle").count(), 1);
    console.log("PASS (Default - Filtered): Rarely used menus start folded.");

    // Switch to Mode 1: Full Menus
    const initialVideoId = await page.getByTestId("header-active-video-id").first().textContent();
    await page.getByTestId("toggle-dev-menus-full-btn").click();
    assert.equal(await toggleGroup.getAttribute("data-dev-menu-mode"), "full");
    assert.equal(await page.locator("#quick-loader-button").isVisible(), true);
    assert.equal(await page.locator("#header-toggle-log-button").isVisible(), true);
    assert.equal(await page.getByTestId("stage-step-learning").isVisible(), true);
    assert.equal(await page.getByTestId("dev-filtered-header-menus-toggle").count(), 0);
    console.log("PASS (Mode 1 - All Menus): Current menus intact with no unfold clutter.");

    // Switch back to Mode 2: Filtered Menus
    await page.getByTestId("toggle-dev-menus-filtered-btn").click();
    assert.equal(await toggleGroup.getAttribute("data-dev-menu-mode"), "filtered");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("yt_dev_menu_mode_v1")),
      "filtered",
    );
    assert.equal(
      await page.getByTestId("header-active-video-id").first().textContent(),
      initialVideoId,
      "Active video ID must persist across Developer menu mode switch",
    );

    // Header: rare menus folded, core menus visible
    assert.equal(await page.locator("#quick-loader-button").isVisible(), false);
    assert.equal(await page.locator("#header-toggle-log-button").isVisible(), false);
    assert.equal(await page.locator("#header-performance-level-btn").isVisible(), false);
    assert.equal(await page.getByTestId("header-tts-validation-button").isVisible(), true);
    assert.equal(await page.getByTestId("open-share-modal-button").isVisible(), true);

    const headerUnfoldBtn = page.getByTestId("dev-filtered-header-menus-toggle");
    await headerUnfoldBtn.waitFor({ state: "visible", timeout: 5000 });
    await headerUnfoldBtn.click();
    assert.equal(await page.locator("#quick-loader-button").isVisible(), true);
    assert.equal(await page.locator("#header-toggle-log-button").isVisible(), true);
    await headerUnfoldBtn.click();
    assert.equal(await page.locator("#quick-loader-button").isVisible(), false);
    console.log("PASS (Header Filtered & Unfold): rare tools hidden until unfolded.");

    // Stage Stepper: secondary stages folded
    assert.equal(await page.getByTestId("stage-step-1").isVisible(), true);
    assert.equal(await page.getByTestId("stage-step-2").isVisible(), true);
    assert.equal(await page.getByTestId("stage-step-3").isVisible(), true);
    assert.equal(await page.getByTestId("stage-step-4").isVisible(), true);
    assert.equal(await page.getByTestId("stage-step-learning").isVisible(), false);
    const stageUnfoldBtn = page.getByTestId("dev-filtered-stage-menus-toggle");
    await stageUnfoldBtn.click();
    assert.equal(await page.getByTestId("stage-step-learning").isVisible(), true);
    console.log("PASS (Stage Stepper Filtered & Unfold): extra stages hidden until unfolded.");

    // Stage 4 Settings: core visible, 6 filtered accordions hidden until unfolded
    await page.getByTestId("stage-step-4").click();
    await page.getByTestId("settings-tts-service-accordion").waitFor({ state: "visible" });
    assert.equal(await page.getByTestId("settings-playback-accordion").isVisible(), true);
    assert.equal(await page.getByTestId("settings-openrouter-accordion").isVisible(), false);
    assert.equal(await page.getByTestId("settings-chars-removal-accordion").isVisible(), false);
    assert.equal(await page.getByTestId("settings-parser-accordion").isVisible(), false);
    assert.equal(await page.getByTestId("settings-fetched-subtitles-accordion").isVisible(), false);
    assert.equal(await page.getByTestId("settings-subtitle-fetching-accordion").isVisible(), false);

    const settingsUnfoldBtn = page.getByTestId("dev-filtered-settings-menus-toggle");
    await settingsUnfoldBtn.click();
    assert.equal(await page.getByTestId("settings-openrouter-accordion").isVisible(), true);
    assert.equal(await page.getByTestId("settings-chars-removal-accordion").isVisible(), true);
    assert.equal(await page.getByTestId("settings-parser-accordion").isVisible(), true);
    assert.equal(await page.getByTestId("settings-fetched-subtitles-accordion").isVisible(), true);
    assert.equal(await page.getByTestId("settings-subtitle-fetching-accordion").isVisible(), true);
    console.log("PASS (Settings Filtered & Unfold): 6 rare sections hidden until unfolded.");

    // Stage 1 Learning Goals: core visible, 2 filtered accordions hidden until unfolded
    await page.getByTestId("stage-step-1").click();
    const langDetails = page.locator('details[data-panel-id="languages"]');
    if ((await langDetails.getAttribute("open")) === null) {
      await langDetails.locator("summary").first().click();
    }
    await page.getByTestId("word-or-sentence-lang").waitFor({ state: "visible", timeout: 10000 });
    assert.equal(
      await page.getByTestId("learning-goal-accordion-approved-languages").isVisible(),
      true,
    );
    assert.equal(
      await page.getByTestId("learning-goal-accordion-narration-ratios").isVisible(),
      true,
    );
    assert.equal(
      await page.getByTestId("learning-goal-accordion-narration-blacklist").isVisible(),
      false,
    );
    assert.equal(
      await page.getByTestId("learning-goal-accordion-default-source-lang").isVisible(),
      false,
    );

    const goalsUnfoldBtn = page.getByTestId("dev-filtered-learning-goals-menus-toggle");
    await goalsUnfoldBtn.click();
    assert.equal(
      await page.getByTestId("learning-goal-accordion-narration-blacklist").isVisible(),
      true,
    );
    assert.equal(
      await page.getByTestId("learning-goal-accordion-default-source-lang").isVisible(),
      true,
    );
    console.log("PASS (Learning Goals Filtered & Unfold): 2 rare sections hidden until unfolded.");

    // Reload persistence
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });
    assert.equal(
      await page.getByTestId("dev-menu-mode-toggle").getAttribute("data-dev-menu-mode"),
      "filtered",
      "Filtered mode must persist across reload",
    );

    // Switch back to All Menus
    await page.getByTestId("toggle-dev-menus-full-btn").click();
    assert.equal(
      await page.getByTestId("dev-menu-mode-toggle").getAttribute("data-dev-menu-mode"),
      "full",
    );
    assert.equal(await page.locator("#quick-loader-button").isVisible(), true);
    assert.equal(await page.getByTestId("dev-filtered-header-menus-toggle").count(), 0);
    console.log("PASS (Reload Persistence & Return to All Menus).");

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  await runUnitTests();
  await runLiveE2E();
  console.log("\nALL developer menu mode checks PASSED.");
}

main().catch((err) => {
  console.error("developer menu mode verification FAILED:", err);
  process.exit(1);
});
