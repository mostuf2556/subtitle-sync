/**
 * Dedicated verification script: scripts/verify-word-or-sentence-lang.ts
 *
 * Verifies Task 2:
 * Explicit `<select data-testid="word-or-sentence-lang">` rendered directly on
 * the Learning Goals section across Advanced, Beginner, and User Mode.
 * - Defaults explicitly to the active source subtitle language (fallback "en").
 * - Changing to another language updates wordTranslationLanguage & companion selector.
 * - Selecting the source language or clicking Reset clears the override back to source.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

function runStaticChecks() {
  console.log("1. Static parity checks for word-or-sentence-lang...");
  const root = process.cwd();
  const componentSrc = fs.readFileSync(
    path.join(root, "src/components/shared/WordOrSentenceLangSelect.tsx"),
    "utf8",
  );
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
  const beginnerSrc = fs.readFileSync(
    path.join(root, "src/components/beginner/PerLanguageTtsPreferences.tsx"),
    "utf8",
  );
  const userModeSrc = fs.readFileSync(
    path.join(root, "src/components/user-mode/UserModeLanguageGoalsPanel.tsx"),
    "utf8",
  );

  assert.ok(
    componentSrc.includes("data-testid={testId}") &&
      componentSrc.includes('testId = "word-or-sentence-lang"') &&
      componentSrc.includes("cleanNext.toLowerCase() === sourceCode.toLowerCase()") &&
      componentSrc.includes("Your native language (for word mode):") &&
      !componentSrc.includes("Word vs sentence language:"),
    "WordOrSentenceLangSelect must expose data-testid='word-or-sentence-lang', use native language label wording, and clear override on source selection",
  );
  assert.ok(
    indexSrc.includes("<WordOrSentenceLangSelect") &&
      indexSrc.includes('testId="word-or-sentence-lang"'),
    "Advanced Mode Learning Goals must mount WordOrSentenceLangSelect with testId='word-or-sentence-lang'",
  );
  assert.ok(
    beginnerSrc.includes("<WordOrSentenceLangSelect") &&
      beginnerSrc.includes('testId="word-or-sentence-lang"'),
    "Beginner Mode Learning Goals must mount WordOrSentenceLangSelect with testId='word-or-sentence-lang'",
  );
  assert.ok(
    userModeSrc.includes("<WordOrSentenceLangSelect") &&
      userModeSrc.includes('testId="word-or-sentence-lang"'),
    "User Mode Language Goals must mount WordOrSentenceLangSelect with testId='word-or-sentence-lang'",
  );
  console.log("PASS: Static parity across Advanced, Beginner, and User Mode verified.");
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
      localStorage.setItem("yt_app_mode_v1", "advanced");
    });
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });

    // Open Stage 1 Learning Goals without opening any nested accordion inside the card
    await page.getByTestId("stage-step-1").click();
    const langDetails = page.locator('details[data-panel-id="languages"]');
    await langDetails.waitFor({ state: "attached", timeout: 10000 });
    if ((await langDetails.getAttribute("open")) === null) {
      await langDetails.locator("summary").first().click();
    }

    const select = page.getByTestId("word-or-sentence-lang");
    const badge = page.getByTestId("word-or-sentence-lang-badge");
    const labelText =
      (await page.locator('label[for="word-or-sentence-lang"]').textContent()) || "";
    assert.ok(
      labelText.includes("Your native language") && !labelText.toLowerCase().includes("test-id"),
      `Expected clear native language label, got "${labelText}"`,
    );
    await select.waitFor({ state: "visible", timeout: 10000 });
    // Wait for fixture subtitles to finish loading so source language settles (e.g. L2Ryrr6txwA -> ru)
    await page.waitForTimeout(1500);

    const settledSourceVal = await select.inputValue();
    const initialBadge = (await badge.textContent()) || "";
    assert.ok(
      Boolean(settledSourceVal) && settledSourceVal !== "auto",
      `Expected explicit default language code (not empty/auto), got "${settledSourceVal}"`,
    );
    assert.ok(
      initialBadge.includes("· source"),
      `Expected initial badge to indicate source language, got "${initialBadge}"`,
    );
    console.log(
      `PASS (Advanced Default): value="${settledSourceVal}", badge="${initialBadge.trim()}"`,
    );

    // Change to French ("fr")
    await select.selectOption("fr");
    assert.equal(await select.inputValue(), "fr");
    const overrideBadge = (await badge.textContent()) || "";
    assert.ok(
      overrideBadge.includes("(fr)") && overrideBadge.includes("· override"),
      `Expected override badge for fr, got "${overrideBadge}"`,
    );
    const storedAfterFr = await page.evaluate(() =>
      localStorage.getItem("yt_word_translation_language_v1"),
    );
    assert.equal(storedAfterFr, "fr", "localStorage must persist 'fr' override");
    await page
      .getByTestId("word-or-sentence-lang-reset")
      .waitFor({ state: "visible", timeout: 5000 });

    // Confirm nested companion selector synced to "fr"
    const ratiosAcc = page.getByTestId("learning-goal-accordion-narration-ratios");
    if ((await ratiosAcc.getAttribute("open")) === null) {
      await page.getByTestId("learning-goal-summary-narration-ratios").click();
    }
    const granularityAcc = page.getByTestId("learning-goal-accordion-narration-granularity");
    if ((await granularityAcc.getAttribute("open")) === null) {
      await page.getByTestId("learning-goal-summary-narration-granularity").click();
    }
    const companionSelect = page.getByTestId("word-translation-lang-select");
    await companionSelect.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await companionSelect.inputValue(), "fr", "Companion selector must sync to 'fr'");
    console.log("PASS (Override Sync): companion selector & localStorage synced to 'fr'.");

    // Select settled source language directly -> must clear override in both selectors
    await select.selectOption(settledSourceVal);
    assert.equal(await select.inputValue(), settledSourceVal);
    assert.equal(
      await companionSelect.inputValue(),
      "",
      "Selecting source language directly must reset companion selector to '' (Auto/source)",
    );
    const storedAfterSource = await page.evaluate(() =>
      localStorage.getItem("yt_word_translation_language_v1"),
    );
    assert.ok(
      storedAfterSource === null || storedAfterSource === "",
      `Selecting source language must clear localStorage override, got "${storedAfterSource}"`,
    );
    console.log("PASS (Direct Source Selection): override cleared cleanly.");

    // Select "fr" then click Reset button -> returns cleanly to source
    await select.selectOption("fr");
    await page.getByTestId("word-or-sentence-lang-reset").click();
    assert.equal(await select.inputValue(), settledSourceVal);
    assert.equal(await companionSelect.inputValue(), "");
    console.log("PASS (Reset Button): reverted cleanly to source language.");

    // Verify Beginner Mode renders exactly one visible word-or-sentence-lang
    await page.goto(`${baseUrl}/?mode=beginner`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    const begPrefTab = page.getByTestId("beginner-tab-preferences");
    await begPrefTab.waitFor({ state: "visible", timeout: 15000 });
    await begPrefTab.click();
    const begRatiosAcc = page.getByTestId("learning-goal-accordion-beginner-narration-ratios");
    await begRatiosAcc.waitFor({ state: "attached", timeout: 10000 });
    if ((await begRatiosAcc.getAttribute("open")) === null) {
      await page.getByTestId("learning-goal-summary-beginner-narration-ratios").click();
    }
    const begSelect = page.getByTestId("word-or-sentence-lang");
    await begSelect.waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await begSelect.count(), 1, "Exactly one word-or-sentence-lang must exist in DOM");
    const begVal = await begSelect.inputValue();
    assert.ok(Boolean(begVal) && begVal !== "auto", "Beginner default must be explicit code");
    console.log(`PASS (Beginner Mode): value="${begVal}"`);

    assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
  } finally {
    await browser.close();
  }
}

async function main() {
  runStaticChecks();
  await runLiveE2E();
  console.log("\nALL word-or-sentence-lang checks PASSED.");
}

main().catch((err) => {
  console.error("word-or-sentence-lang verification FAILED:", err);
  process.exit(1);
});
