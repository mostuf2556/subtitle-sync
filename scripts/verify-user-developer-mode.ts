import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { resolveInitialSurfaceMode } from "../src/utils/surfaceMode";

console.log("=========================================================================");
console.log("🧪 Verifying Developer Mode / User Mode Toggle & Thin App-Store User Mode");
console.log("=========================================================================");

const rootDir = process.cwd();

// 1. Unit tests for surfaceMode resolution
assert.equal(
  resolveInitialSurfaceMode(""),
  "developer",
  "Default empty search resolves to developer",
);
assert.equal(
  resolveInitialSurfaceMode("?surface=user"),
  "user",
  "?surface=user resolves to user mode",
);
assert.equal(resolveInitialSurfaceMode("?ui=user"), "user", "?ui=user resolves to user mode");
assert.equal(resolveInitialSurfaceMode("?mode=user"), "user", "?mode=user resolves to user mode");
assert.equal(
  resolveInitialSurfaceMode("?surface=developer"),
  "developer",
  "?surface=developer resolves to developer mode",
);
assert.equal(
  resolveInitialSurfaceMode("?mode=expert&stage=2"),
  "developer",
  "?mode=expert resolves to developer mode",
);
assert.equal(
  resolveInitialSurfaceMode("?mode=beginner"),
  "developer",
  "?mode=beginner resolves to developer mode",
);
assert.equal(
  resolveInitialSurfaceMode("?debug=true"),
  "developer",
  "?debug=true resolves to developer mode",
);
console.log("✅ Step 1 PASS: Unit checks for resolveInitialSurfaceMode passed.");

// 2. Static isolation checks (UserModeView must stay thin & free of developer tools)
const userModeSrc = fs.readFileSync(
  path.join(rootDir, "src/components/user-mode/UserModeView.tsx"),
  "utf-8",
);
for (const devComponent of [
  "BottomLogViewer",
  "FloatingDraggablePauseButton",
  "SpecialCharactersRemovalPanel",
  "PerformanceLevelGraphWidget",
  "NetworkRequestsInspector",
  "StateMachineActionLogsInspector",
]) {
  assert.ok(
    !userModeSrc.includes(devComponent),
    `UserModeView must stay thin and never include developer tool ${devComponent}`,
  );
}
assert.ok(
  fs.existsSync(path.join(rootDir, "src/components/user-mode/UserModeView.stories.tsx")),
  "UserModeView.stories.tsx must exist for Storybook coverage",
);
const userGoalsPath = path.join(rootDir, "src/components/user-mode/UserModeLanguageGoalsPanel.tsx");
assert.ok(
  fs.existsSync(userGoalsPath),
  "UserModeLanguageGoalsPanel.tsx must exist for User Mode Language Goals parity",
);
assert.ok(
  fs.existsSync(
    path.join(rootDir, "src/components/user-mode/UserModeLanguageGoalsPanel.stories.tsx"),
  ),
  "UserModeLanguageGoalsPanel.stories.tsx must exist for Storybook coverage",
);
const userGoalsSrc = fs.readFileSync(userGoalsPath, "utf-8");
for (const sharedComp of [
  "LanguageRatioCompositionSelector",
  "WordTranslationLanguageSelector",
  "LearningGoalsFiltersPanel",
]) {
  assert.ok(
    userGoalsSrc.includes(sharedComp),
    `UserModeLanguageGoalsPanel must reuse shared ${sharedComp} for parity with Developer Mode`,
  );
}
console.log(
  "✅ Step 2 PASS: Static isolation, Language Goals component parity & Storybook coverage verified.",
);

// 3. Live Playwright Chromium E2E checks across Desktop & Mobile Portrait
const APP_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const knownHeadlessPath =
  "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
const altHeadlessPath = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const executablePath = fs.existsSync(knownHeadlessPath)
  ? knownHeadlessPath
  : fs.existsSync(altHeadlessPath)
    ? altHeadlessPath
    : undefined;

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

try {
  // 3a. Desktop (1280x820): Toggle Developer <-> User Mode, verify thin UI, fixtures, & state continuity
  const desktopContext = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const page = await desktopContext.newPage();
  const desktopPageErrors: string[] = [];
  const desktopAppConsoleErrors: string[] = [];
  page.on("pageerror", (err) => desktopPageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (
      text.includes("WebSocket") ||
      text.includes("clients5.google.com") ||
      text.includes("translate.googleapis.com") ||
      text.includes("www.youtube.com/api/timedtext") ||
      text.includes("Failed to load resource: net::ERR_FAILED")
    ) {
      return;
    }
    desktopAppConsoleErrors.push(`${text} [${msg.location()?.url || "unknown"}]`);
  });

  await page.route("**/youtube.com/iframe_api*", (route) => {
    route.fulfill({ status: 200, contentType: "application/javascript", body: "" });
  });
  await page.route("**/*translate*", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([[["translated"]]]),
    });
  });
  await page.route("**/tts3.lovable.app/**", (route) => {
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.goto(`${APP_URL}/?v=L2Ryrr6txwA`, { waitUntil: "domcontentloaded", timeout: 25000 });
  await page.waitForSelector('[data-testid="surface-mode-toggle"]', { timeout: 15000 });

  // Verify default is Developer Mode with existing header elements present
  assert.equal(
    await page.locator('[data-testid="header-debug-mode-toggle"]').isVisible(),
    true,
    "Default route opens in Developer Mode cleanly",
  );

  // Switch to User Mode via toggle
  await page.click('[data-testid="toggle-user-mode-btn"]');
  await page.waitForSelector('[data-testid="user-mode-shell"]', { timeout: 10000 });

  // Verify developer clutter is gone in User Mode
  assert.equal(
    await page.locator('[data-testid="header-debug-mode-toggle"]').count(),
    0,
    "Developer debug toggle must not render in User Mode",
  );
  assert.equal(
    await page.locator('[data-testid="bottom-log-viewer-container"]').count(),
    0,
    "BottomLogViewer must not render in User Mode",
  );
  assert.equal(
    await page.locator('[data-testid="floating-pause-button"]').count(),
    0,
    "FloatingDraggablePauseButton must not render in User Mode",
  );

  // Wait for auto-hydrated demo subtitles or click [Fixture] load button if empty
  await page.waitForSelector(
    '[data-user-transcript-row="0"], [data-testid="user-mode-load-fixture-btn"]',
    { timeout: 15000 },
  );
  if ((await page.locator('[data-user-transcript-row="0"]').count()) === 0) {
    const loadFixtureBtn = page.locator('[data-testid="user-mode-load-fixture-btn"]');
    if (await loadFixtureBtn.isVisible()) {
      await loadFixtureBtn.click({ timeout: 5000 }).catch(() => {});
    }
  }
  await page.waitForSelector('[data-user-transcript-row="0"]', { timeout: 10000 });

  // Verify interactive controls: Voice toggle, speed cycle, next sentence, theme toggle, sheet
  const rateBtn = page.locator('[data-testid="user-mode-rate-btn"]');
  const initialRateText = (await rateBtn.textContent())?.trim();
  await rateBtn.click();
  const nextRateText = (await rateBtn.textContent())?.trim();
  assert.notEqual(nextRateText, initialRateText, "Cycling TTS speed updates displayed rate");

  const voiceBtn = page.locator('[data-testid="user-mode-auto-voice-btn"]');
  const voiceBefore = await voiceBtn.getAttribute("aria-pressed");
  await voiceBtn.click();
  const voiceAfter = await voiceBtn.getAttribute("aria-pressed");
  assert.notEqual(voiceAfter, voiceBefore, "Voice On/Off toggles cleanly");
  await voiceBtn.click();

  await page.click('[data-testid="user-mode-open-library-btn"]');
  await page.waitForSelector('[data-testid="user-mode-library-sheet"]', { timeout: 5000 });
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForSelector('[data-testid="user-mode-library-sheet"]', {
    state: "detached",
    timeout: 5000,
  });

  // Open Language Goals in User Mode and verify full parity settings
  await page.click('[data-testid="user-mode-open-goals-btn"]');
  await page.waitForSelector('[data-testid="user-mode-language-goals-panel"]', { timeout: 5000 });
  assert.equal(
    await page.locator('[data-testid="user-mode-goals-profile-section"]').isVisible(),
    true,
    "User Mode Goals must include Learning Profile selector section",
  );
  assert.equal(
    await page.locator('[data-testid="ratio-compositions-selector-container"]').isVisible(),
    true,
    "User Mode Goals must reuse LanguageRatioCompositionSelector",
  );
  assert.equal(
    await page.locator('[data-testid="user-mode-goals-languages-section"]').isVisible(),
    true,
    "User Mode Goals must include Languages & Narration section",
  );
  assert.equal(
    await page.locator('[data-testid="learning-goals-filters-panel"]').isVisible(),
    true,
    "User Mode Goals must reuse LearningGoalsFiltersPanel (Row Criteria)",
  );

  // Modify max words criteria inside User Mode Goals and verify live update
  const maxWordsInput = page.locator('[data-testid="learning-goals-max-words-input"]');
  await maxWordsInput.fill("7");
  await maxWordsInput.dispatchEvent("change");
  assert.equal(
    (await maxWordsInput.inputValue()).trim(),
    "7",
    "Max words input inside User Mode Goals updates cleanly",
  );

  // Test per-language ratio increment inside User Mode Goals
  const firstRatioInc = page.locator('[data-testid^="user-mode-goal-ratio-inc-"]').first();
  if ((await firstRatioInc.count()) > 0 && (await firstRatioInc.isVisible())) {
    const testId = (await firstRatioInc.getAttribute("data-testid")) || "";
    const langCode = testId.replace("user-mode-goal-ratio-inc-", "");
    const valLocator = page.locator(`[data-testid="user-mode-goal-ratio-val-${langCode}"]`);
    const beforeRatio = (await valLocator.textContent())?.trim();
    await firstRatioInc.click();
    const afterRatio = (await valLocator.textContent())?.trim();
    assert.notEqual(afterRatio, beforeRatio, "Ratio increment updates value in User Mode Goals");
  }

  // Test Sentence <-> Word granularity toggle
  const firstGranularity = page.locator('[data-testid^="user-mode-goal-granularity-"]').first();
  if ((await firstGranularity.count()) > 0 && (await firstGranularity.isVisible())) {
    const beforeLabel = (await firstGranularity.textContent())?.trim();
    await firstGranularity.click();
    const afterLabel = (await firstGranularity.textContent())?.trim();
    assert.notEqual(
      afterLabel,
      beforeLabel,
      "Sentence/Word granularity toggle updates in User Mode Goals",
    );
    // restore
    await firstGranularity.click();
  }

  // Close Goals sheet via Escape
  await page.keyboard.press("Escape");
  await page.waitForSelector('[data-testid="user-mode-library-sheet"]', {
    state: "detached",
    timeout: 5000,
  });

  // Verify zero horizontal overflow on desktop
  const desktopOverflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  assert.equal(desktopOverflow, false, "User Mode desktop layout must have no horizontal overflow");

  // Reload page and confirm User Mode persists via localStorage
  await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });
  await page.waitForSelector('[data-testid="user-mode-shell"]', { timeout: 15000 });

  // Confirm max words persisted across reload in User Mode Goals
  await page.click('[data-testid="user-mode-open-goals-btn"]');
  await page.waitForSelector('[data-testid="learning-goals-max-words-input"]', { timeout: 5000 });
  assert.equal(
    (await page.locator('[data-testid="learning-goals-max-words-input"]').inputValue()).trim(),
    "7",
    "Max words updated in User Mode Goals must persist across reload",
  );
  // Restore default 10
  await page.locator('[data-testid="learning-goals-max-words-input"]').fill("10");
  await page.keyboard.press("Escape");

  // Toggle back to Developer Mode and confirm video state preserved
  await page.click('[data-testid="toggle-developer-mode-btn"]');
  await page.waitForSelector('[data-testid="header-debug-mode-toggle"]', { timeout: 20000 });
  const activeVidText = await page
    .locator('[data-testid="header-active-video-id"]')
    .first()
    .textContent();
  assert.ok(
    activeVidText?.includes("L2Ryrr6txwA"),
    `Switching back to Developer Mode must preserve videoId (got ${activeVidText})`,
  );

  assert.equal(
    desktopPageErrors.length,
    0,
    `Desktop had uncaught page errors: ${desktopPageErrors.join("; ")}`,
  );
  assert.equal(
    desktopAppConsoleErrors.length,
    0,
    `Desktop had app console errors: ${desktopAppConsoleErrors.join("; ")}`,
  );
  await desktopContext.close();
  console.log("✅ Step 3a PASS: Desktop Developer <-> User Mode E2E passed.");

  // 3b. Mobile Portrait (390x844): Verify User Mode layout, tap targets, & zero overflow
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobileContext.newPage();
  const mobileErrors: string[] = [];
  mobilePage.on("pageerror", (err) => mobileErrors.push(err.message));

  await mobilePage.goto(`${APP_URL}/?v=L2Ryrr6txwA&surface=user`, {
    waitUntil: "domcontentloaded",
    timeout: 25000,
  });
  await mobilePage.waitForSelector('[data-testid="user-mode-shell"]', { timeout: 15000 });

  const mobilePlayBox = await mobilePage
    .locator('[data-testid="user-mode-play-pause-btn"]')
    .boundingBox();
  assert.ok(
    mobilePlayBox && mobilePlayBox.width >= 44 && mobilePlayBox.height >= 44,
    "Primary Play/Pause button on mobile must meet 44x44px touch target",
  );

  const mobileOverflow = await mobilePage.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  assert.equal(
    mobileOverflow,
    false,
    "User Mode mobile portrait (390x844) must have zero horizontal overflow",
  );

  // Open Language Goals sheet on mobile portrait and verify zero overflow & visible panel
  await mobilePage.click('[data-testid="user-mode-open-goals-btn"]');
  await mobilePage.waitForSelector('[data-testid="user-mode-language-goals-panel"]', {
    timeout: 5000,
  });
  const mobileGoalsOverflow = await mobilePage.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  assert.equal(
    mobileGoalsOverflow,
    false,
    "User Mode mobile portrait (390x844) Goals sheet must have zero horizontal overflow",
  );
  await mobilePage.click('[data-testid="user-mode-sheet-close-btn"]');

  assert.equal(mobileErrors.length, 0, `Mobile had runtime errors: ${mobileErrors.join("; ")}`);
  await mobileContext.close();
  console.log("✅ Step 3b PASS: Mobile Portrait (390x844) App-Store layout & Goals sheet E2E passed.");

  // 3c. Storybook preview check
  const sbContext = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const sbPage = await sbContext.newPage();
  const sbErrors: string[] = [];
  sbPage.on("pageerror", (err) => sbErrors.push(err.message));

  await sbPage.goto(`${APP_URL}/storybook`, { waitUntil: "domcontentloaded", timeout: 25000 });
  await sbPage.click('[data-testid="tab-component-user_mode"]');
  await sbPage.waitForSelector('[data-testid="user-mode-shell"]', { timeout: 10000 });
  assert.equal(sbErrors.length, 0, `Storybook had runtime errors: ${sbErrors.join("; ")}`);
  await sbContext.close();
  console.log("✅ Step 3c PASS: Storybook UserModeView clean-room preview passed.");
} finally {
  await browser.close();
}

console.log("=========================================================================");
console.log("🎉 ALL Developer Mode / User Mode Verification Checks PASSED 100%!");
console.log("=========================================================================");
