import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import {
  logBuffer,
  logError,
  logInfo,
  logNetwork,
  logStateMachineAction,
  logSync,
  logTTS,
  logWarn,
} from "../src/utils/logBuffer";
import {
  collapseConsecutiveRepeatedEntries,
  filterLogViewerEntries,
  formatLogPreviewLine,
  getLogContextWindow,
  groupLogEntriesByCategory,
  groupLogEntriesByMessage,
  groupLogEntriesByType,
  hasExpandableLogPayload,
  isAnomalyActionEntry,
  isNoisyLogEntry,
} from "../src/utils/logViewerHelpers";

console.log("=========================================================================");
console.log("🧪 Verifying Tasks 486-487: Log Noise Hiding, ×N Repeats & Grouping");
console.log("=========================================================================");

// ---------------------------------------------------------------------------
// 1. Unit Tests: src/utils/logViewerHelpers.ts
// ---------------------------------------------------------------------------
logBuffer.clear();
const seededInfos: string[] = [];
for (let i = 1; i <= 3; i += 1) {
  seededInfos.push(logInfo("Telemetry", `Routine tick #${i}`, { tick: i }).id);
}
logSync("Clock synced", { driftMs: 3 });
logSync("Clock synced", { driftMs: 4 });
logSync("Clock synced", { driftMs: 5 });
logTTS("Queued TTS utterance", { lang: "en" });
logNetwork({
  category: "TimedText",
  url: "https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=en",
  status: 200,
  duration: 95,
  message: "Fetched captions OK",
});
const routineAction = logStateMachineAction("PLAYER_STATE_CHANGED", { state: "PLAYING" });
const routineActionDup = logStateMachineAction("PLAYER_STATE_CHANGED", { state: "PLAYING" });
const anomalyAction = logStateMachineAction("TTS_UNJUSTIFIED_DELAY", { elapsedMs: 3900 });
const unexpectedPauseAction = logStateMachineAction("UNEXPECTED_PLAYER_PAUSE", { row: 2 });
const warnEntry = logWarn("TTS-Play", "Voice unavailable, falling back", { lang: "he" });
const errEntry = logError("PlaybackEngine", "TTS synthesis failed for row 2", {
  code: "SYNTH_ERR",
});
const netFailEntry = logNetwork({
  category: "TimedText",
  url: "https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=he",
  status: 429,
  duration: 210,
  message: "Rate limited fetching captions",
});
logInfo("Recovery", "Resumed playback after error", { recovered: true });

const allEntries = logBuffer.getEntries();

// 1a. Routine ACTION noise vs Anomaly ACTION & Filter tests
assert.equal(
  isNoisyLogEntry(routineAction),
  true,
  "Routine ACTION (PLAYER_STATE_CHANGED) must be classified as noise",
);
assert.equal(
  isAnomalyActionEntry(anomalyAction),
  true,
  "TTS_UNJUSTIFIED_DELAY must be recognized as an anomaly ACTION",
);
assert.equal(
  isNoisyLogEntry(anomalyAction),
  false,
  "Anomaly ACTION (TTS_UNJUSTIFIED_DELAY) must NOT be hidden as noise",
);
assert.equal(
  isNoisyLogEntry(unexpectedPauseAction),
  false,
  "Anomaly ACTION (UNEXPECTED_PLAYER_PAUSE) must NOT be hidden as noise",
);

const issuesOnly = filterLogViewerEntries(allEntries, {
  filterLevel: "ISSUES",
  hideNoise: false,
});
assert.equal(issuesOnly.length, 2, "ISSUES filter must include ERROR and WARN entries");
assert.ok(issuesOnly.some((e) => e.id === warnEntry.id));
assert.ok(issuesOnly.some((e) => e.id === errEntry.id));

const noNoise = filterLogViewerEntries(allEntries, {
  filterLevel: "ALL",
  hideNoise: true,
});
assert.ok(
  noNoise.some((e) => e.id === errEntry.id) &&
    noNoise.some((e) => e.id === warnEntry.id) &&
    noNoise.some((e) => e.id === netFailEntry.id) &&
    noNoise.some((e) => e.id === anomalyAction.id) &&
    noNoise.some((e) => e.id === unexpectedPauseAction.id),
  "hideNoise must preserve ERROR, WARN, failed NETWORK (>=400), and anomaly ACTION entries",
);
assert.ok(
  !noNoise.some((e) => e.id === routineAction.id || e.id === routineActionDup.id),
  "hideNoise must hide routine ACTION chatter (PLAYER_STATE_CHANGED)",
);
assert.ok(
  !noNoise.some((e) => e.level === "INFO" || e.level === "SYNC" || e.level === "TTS"),
  "hideNoise must hide INFO, SYNC, and TTS routine noise",
);
assert.ok(
  !noNoise.some((e) => e.level === "NETWORK" && e.status === 200),
  "hideNoise must hide 200 OK network chatter while keeping failed requests",
);

// 1b. Consecutive Repeat Collapsing (×N)
const collapsedNewestFirst = collapseConsecutiveRepeatedEntries([...allEntries].reverse());
const syncCollapsed = collapsedNewestFirst.find((item) => item.entry.level === "SYNC");
assert.equal(
  syncCollapsed?.repeatCount,
  3,
  "Three consecutive Clock synced entries must collapse into repeatCount=3",
);
const actionCollapsed = collapsedNewestFirst.find(
  (item) => item.entry.message === "PLAYER_STATE_CHANGED",
);
assert.equal(
  actionCollapsed?.repeatCount,
  2,
  "Two consecutive PLAYER_STATE_CHANGED actions must collapse into repeatCount=2",
);

// 1c. Grouping tests (byType, byCategory, byMessage)
const groups = groupLogEntriesByType(allEntries);
assert.equal(groups[0]?.level, "ERROR", "ERROR group must be ordered first");
assert.equal(groups[1]?.level, "WARN", "WARN group must be ordered second");
assert.equal(groups[0]?.defaultExpanded, true, "ERROR group must be expanded by default");
assert.equal(groups[1]?.defaultExpanded, true, "WARN group must be expanded by default");
const infoGroup = groups.find((g) => g.level === "INFO");
const syncGroup = groups.find((g) => g.level === "SYNC");
assert.equal(infoGroup?.defaultExpanded, false, "INFO noise group must be collapsed by default");
assert.equal(syncGroup?.defaultExpanded, false, "SYNC noise group must be collapsed by default");

const categoryGroups = groupLogEntriesByCategory(allEntries);
assert.equal(
  categoryGroups[0]?.category,
  "PlaybackEngine",
  "Category group with ERROR must be ordered first",
);
assert.equal(
  categoryGroups[0]?.defaultExpanded,
  true,
  "Issue-bearing category group must be expanded by default",
);
const syncCatGroup = categoryGroups.find((g) => g.category === "SyncEngine");
assert.equal(
  syncCatGroup?.defaultExpanded,
  false,
  "Noise-only category group must be collapsed by default",
);

const messageGroups = groupLogEntriesByMessage(allEntries);
assert.equal(messageGroups[0]?.level, "ERROR", "Event group for ERROR must be ordered first");
const syncMessageGroup = messageGroups.find((g) => g.message === "Clock synced");
assert.equal(syncMessageGroup?.count, 3, "Event group must merge all occurrences (×3)");
assert.equal(
  syncMessageGroup?.defaultExpanded,
  false,
  "Routine noise event group must be collapsed by default",
);

// 1d. Around-issue context window tests
const ctxWindow = getLogContextWindow(allEntries, errEntry.id, 3, 2);
assert.ok(ctxWindow !== null, "Context window must resolve for target error");
assert.equal(ctxWindow.targetEntry.id, errEntry.id);
assert.ok(
  ctxWindow.entries.some((e) => e.id === warnEntry.id) &&
    ctxWindow.entries.some((e) => e.id === netFailEntry.id),
  "Context window must include neighboring entries right before and after the target error",
);
assert.ok(
  !ctxWindow.entries.some((e) => e.id === seededInfos[0]),
  "Context window must exclude distant entries outside the window",
);

// 1e. Folding helpers
assert.equal(hasExpandableLogPayload(errEntry, 1), true);
assert.equal(formatLogPreviewLine("Line 1\nLine 2   extra", 20), "Line 1 Line 2 extra");
assert.equal(formatLogPreviewLine("A".repeat(50), 10).length, 10);

console.log("✅ Step 1 PASS: Unit tests for logViewerHelpers.ts passed.");

// ---------------------------------------------------------------------------
// 2. Live Playwright Chromium E2E Tests (Advanced, Beginner, Android 390x844)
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

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

async function seedBrowserLogs(page: import("playwright").Page) {
  return page.evaluate(async () => {
    const mod =
      (await import("/src/utils/logBuffer.ts")) as typeof import("../src/utils/logBuffer");
    mod.logBuffer.clear();
    for (let i = 1; i <= 4; i += 1) {
      mod.logInfo("RoutineNoise", `Background heartbeat #${i}`, { seq: i, verbose: "payload" });
    }
    mod.logSync("Video playhead synced", { sec: 10.5, driftMs: 2 });
    mod.logSync("Video playhead synced", { sec: 11.0, driftMs: 3 });
    mod.logSync("Video playhead synced", { sec: 11.5, driftMs: 1 });
    mod.logTTS("Scheduled TTS chunk", { lang: "en", chars: 24 });
    mod.logStateMachineAction("PLAYER_STATE_CHANGED", { state: "PLAYING", code: 1 });
    const latestRepeatAction = mod.logStateMachineAction("PLAYER_STATE_CHANGED", {
      state: "PLAYING",
      code: 1,
    });
    const delayAnomaly = mod.logStateMachineAction("TTS_UNJUSTIFIED_DELAY", {
      elapsedMs: 3800,
      row: 5,
    });
    const warn = mod.logWarn("VoiceCheck", "Missing preferred local voice, using fallback", {
      lang: "he-IL",
    });
    const err = mod.logError("AudioEngine", "Failed to synthesize speech segment", {
      row: 5,
      status: 500,
    });
    const afterInfo = mod.logInfo("Recovery", "Recovered state after audio failure", {
      recovered: true,
    });
    return {
      warnId: warn.id,
      errId: err.id,
      afterInfoId: afterInfo.id,
      latestRepeatActionId: latestRepeatAction.id,
      delayAnomalyId: delayAnomaly.id,
    };
  });
}

try {
  for (const scenario of [
    {
      name: "Advanced Desktop",
      url: `${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2`,
      viewport: { width: 1280, height: 820 },
    },
    {
      name: "Beginner Desktop",
      url: `${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`,
      viewport: { width: 1280, height: 820 },
    },
    {
      name: "Android Portrait",
      url: `${APP_URL}/?v=L2Ryrr6txwA&android=true&mode=expert&stage=2`,
      viewport: { width: 390, height: 844 },
    },
  ]) {
    const context = await browser.newContext({ viewport: scenario.viewport });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.route("**/youtube.com/iframe_api*", (r) =>
      r.fulfill({ status: 200, contentType: "application/javascript", body: "/* mocked */" }),
    );

    await page.goto(scenario.url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="floating-menu-toggle-btn"]', { timeout: 25000 });

    const { errId, afterInfoId, latestRepeatActionId, delayAnomalyId } =
      await seedBrowserLogs(page);

    // Open BottomLogViewer via top bar button (works in both Advanced and Beginner modes)
    await page.getByTestId("header-toggle-log-button").click();
    await page.waitForSelector("#bottom-log-content", { timeout: 10000 });

    // A) Messages must start FOLDED by default & consecutive duplicates collapse with ×N
    const errRecord = page.getByTestId(`bottom-log-record-${errId}`);
    assert.equal(
      await errRecord.getAttribute("data-folded"),
      "true",
      `${scenario.name}: error record details must start folded by default`,
    );
    assert.equal(
      await page.locator('[data-testid="log-record-details-pre"]').count(),
      0,
      `${scenario.name}: unfolded details <pre> blocks must not clutter initial view`,
    );

    // Verify Collapse Repeats (×N) collapsed the 2 consecutive PLAYER_STATE_CHANGED rows
    const repeatBadge = page.getByTestId(`log-record-repeat-badge-${latestRepeatActionId}`);
    assert.equal(
      (await repeatBadge.textContent())?.trim(),
      "×2",
      `${scenario.name}: consecutive identical PLAYER_STATE_CHANGED entries must collapse with ×2 badge`,
    );
    await repeatBadge.click();
    assert.equal(
      await page.getByTestId(`log-record-repeat-occurrences-${latestRepeatActionId}`).isVisible(),
      true,
      `${scenario.name}: clicking ×2 badge must show collapsed occurrences`,
    );
    await repeatBadge.click();

    // Toggling Collapse Repeats off expands individual rows again
    await page.getByTestId("bottom-log-collapse-repeats-btn").click();
    assert.equal(
      await page.locator('[data-testid="bottom-log-list"] li[data-level="SYNC"]').count(),
      3,
      `${scenario.name}: turning off Collapse Repeats must show all 3 SYNC rows separately`,
    );
    await page.getByTestId("bottom-log-collapse-repeats-btn").click();
    assert.equal(
      await page.locator('[data-testid="bottom-log-list"] li[data-level="SYNC"]').count(),
      1,
      `${scenario.name}: turning Collapse Repeats back on must collapse the 3 SYNC rows into 1`,
    );

    // Toggle individual record details open & closed
    await page.getByTestId(`log-record-toggle-details-${errId}`).click();
    assert.equal(await errRecord.getAttribute("data-folded"), "false");
    assert.ok((await page.locator('[data-testid="log-record-details-pre"]').count()) >= 1);
    await page.getByTestId(`log-record-toggle-details-${errId}`).click();
    assert.equal(await errRecord.getAttribute("data-folded"), "true");

    // B) Group by Level / Category / Event
    await page.getByTestId("bottom-log-group-by-type-btn").click();
    await page.waitForSelector('[data-testid="bottom-log-grouped-list"]', { timeout: 5000 });
    assert.equal(
      await page.getByTestId("bottom-log-group-toggle-ERROR").getAttribute("aria-expanded"),
      "true",
      `${scenario.name}: ERROR group must be expanded by default in Level grouping`,
    );
    assert.equal(
      await page.getByTestId("bottom-log-group-toggle-INFO").getAttribute("aria-expanded"),
      "false",
      `${scenario.name}: INFO noise group must be collapsed by default in Level grouping`,
    );
    assert.equal(
      await page.getByTestId("bottom-log-group-list-INFO").count(),
      0,
      `${scenario.name}: collapsed INFO group items must stay hidden`,
    );

    await page.getByTestId("bottom-log-group-toggle-INFO").click();
    assert.equal(
      await page.getByTestId("bottom-log-group-toggle-INFO").getAttribute("aria-expanded"),
      "true",
    );

    // Switch to Category grouping
    await page.getByTestId("bottom-log-group-dim-byCategory").click();
    assert.equal(
      await page
        .getByTestId("bottom-log-group-toggle-category-audioengine")
        .getAttribute("aria-expanded"),
      "true",
      `${scenario.name}: AudioEngine issue category must be expanded by default in Category grouping`,
    );
    assert.equal(
      await page
        .getByTestId("bottom-log-group-toggle-category-routinenoise")
        .getAttribute("aria-expanded"),
      "false",
      `${scenario.name}: RoutineNoise category must be collapsed by default in Category grouping`,
    );

    // Switch to Event grouping (byMessage)
    await page.getByTestId("bottom-log-group-dim-byMessage").click();
    const syncEventGroup = page
      .locator('[data-testid^="bottom-log-group-event-"][data-level="SYNC"]')
      .first();
    assert.equal(
      await syncEventGroup.getAttribute("data-repeat-count"),
      "3",
      `${scenario.name}: Event grouping must aggregate repeated SYNC events with repeat count 3`,
    );

    // C) Hide Noise in Flat mode hides INFO/SYNC/TTS AND routine ACTIONs, while keeping ERROR/WARN/anomaly ACTIONs
    await page.getByTestId("bottom-log-group-by-type-btn").click();
    await page.getByTestId("bottom-log-hide-noise-btn").click();
    assert.equal(
      await page.locator('[data-testid="bottom-log-list"] li[data-level="INFO"]').count(),
      0,
      `${scenario.name}: Hide Noise must hide INFO rows`,
    );
    assert.equal(
      await page.getByTestId(`bottom-log-record-${latestRepeatActionId}`).count(),
      0,
      `${scenario.name}: Hide Noise must hide routine PLAYER_STATE_CHANGED ACTION chatter`,
    );
    assert.equal(
      await page.getByTestId(`bottom-log-record-${delayAnomalyId}`).count(),
      1,
      `${scenario.name}: Hide Noise must preserve anomaly ACTION (TTS_UNJUSTIFIED_DELAY)`,
    );
    assert.ok(
      (await page.locator('[data-testid="bottom-log-list"] li[data-level="ERROR"]').count()) >= 1,
      `${scenario.name}: Hide Noise must keep ERROR rows visible`,
    );

    // D) Around (±8) Context Mode via Issues Spotlight bar & per-row Around button
    await page.getByTestId("bottom-log-inspect-around-latest-btn").click();
    await page.waitForSelector('[data-testid="bottom-log-context-view"]', { timeout: 5000 });
    assert.equal(
      await page.getByTestId("bottom-log-context-target-record").isVisible(),
      true,
      `${scenario.name}: target issue must be highlighted in context view`,
    );
    assert.equal(
      await page.getByTestId(`bottom-log-record-${afterInfoId}`).isVisible(),
      true,
      `${scenario.name}: chronological neighboring record after the issue must be visible in context view`,
    );
    await page.getByTestId("bottom-log-context-close-btn").click();

    await page.getByTestId(`log-record-view-around-btn-${errId}`).evaluate((el) => {
      el.scrollIntoView({ block: "start", inline: "nearest" });
    });
    await page.getByTestId(`log-record-view-around-btn-${errId}`).click();
    await page.waitForSelector('[data-testid="bottom-log-context-view"]', { timeout: 5000 });
    await page.getByTestId("bottom-log-context-close-btn").click();

    // E) Verify close button remains inside viewport even on narrow Android portrait
    const closeBox = await page.getByTestId("bottom-log-close-btn").boundingBox();
    assert.ok(
      closeBox && closeBox.x >= 0 && closeBox.x + closeBox.width <= scenario.viewport.width + 2,
      `${scenario.name}: close button must fit inside ${scenario.viewport.width}px viewport`,
    );
    assert.equal(pageErrors.length, 0, `${scenario.name}: unexpected page errors`);
    console.log(
      `✅ Step 2 PASS (${scenario.name}): Collapse Repeats (×N), routine ACTION noise hiding, Level/Category/Event grouping & Around-Issue context verified.`,
    );
    await context.close();
  }
} finally {
  await browser.close();
}

console.log("=========================================================================");
console.log("🎉 ALL TASK 486-487 LOG VIEWER CHECKS PASSED!");
console.log("=========================================================================");
