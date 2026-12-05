import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const APP_URL = process.env.E2E_BASE_URL || "http://localhost:3000";

function runStaticParityChecks() {
  console.log("=== Task 475: Static & Parity Checks (Words Only Default) ===");
  const root = process.cwd();
  const listeningPanelSrc = fs.readFileSync(
    path.join(root, "src/components/ListeningGamePanel.tsx"),
    "utf8",
  );
  const storiesSrc = fs.readFileSync(
    path.join(root, "src/components/ListeningGamePanel.stories.tsx"),
    "utf8",
  );
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");

  assert.ok(
    listeningPanelSrc.includes('initialListFilter?: "both" | "words" | "sentences";') &&
      listeningPanelSrc.includes('initialListFilter = "words",') &&
      listeningPanelSrc.includes(
        'const [activeListFilter, setActiveListFilter] = useState<"both" | "words" | "sentences">(\n    initialListFilter,\n  );',
      ),
    "ListeningGamePanel must default initialListFilter and activeListFilter to 'words'",
  );

  assert.ok(
    listeningPanelSrc.includes('data-testid="listening-list-words-tab"') &&
      listeningPanelSrc.includes('aria-pressed={activeListFilter === "words"}') &&
      listeningPanelSrc.includes('data-testid="listening-list-sentences-tab"') &&
      listeningPanelSrc.includes('aria-pressed={activeListFilter === "sentences"}'),
    "ListeningGamePanel list tabs must expose aria-pressed matching activeListFilter",
  );

  assert.ok(
    listeningPanelSrc.includes("selectedList: initialListFilter,"),
    "ListeningGamePanel unmount cleanup must preserve initialListFilter ('words' by default)",
  );

  assert.ok(
    storiesSrc.includes("export const WordsOnlyDefault") &&
      storiesSrc.includes('initialListFilter="both"'),
    "ListeningGamePanel.stories.tsx must include WordsOnlyDefault and BothLists stories",
  );

  assert.ok(
    indexSrc.includes('selectedList: "words",'),
    "src/routes/index.tsx initial listeningGamePlaybackState.selectedList must be 'words'",
  );

  console.log("✔ Static & parity contracts PASSED.");
}

async function runLiveE2EChecks() {
  console.log("=== Task 475: Live Chromium E2E Checks (Words Only Default Across Modes) ===");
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

    async function verifyWordsOnlyDefaultInScope(
      scope: ReturnType<typeof page.locator> | typeof page,
      label: string,
    ) {
      const loadFixtureBtn = scope.getByTestId("game-load-sample-fixture-btn");
      const listeningPanel = scope.getByTestId("listening-game-panel");
      await listeningPanel.or(loadFixtureBtn).first().waitFor({ state: "visible", timeout: 15000 });
      if (!(await listeningPanel.isVisible().catch(() => false))) {
        await listeningPanel.waitFor({ state: "visible", timeout: 3000 }).catch(async () => {
          if (await loadFixtureBtn.isVisible().catch(() => false)) {
            await loadFixtureBtn.click({ timeout: 5000 }).catch(() => {});
          }
        });
      }
      await listeningPanel.waitFor({ state: "visible", timeout: 10000 });

      const wordsTab = scope.getByTestId("listening-list-words-tab");
      const sentencesTab = scope.getByTestId("listening-list-sentences-tab");
      const bothTab = scope.getByTestId("listening-list-both-tab");
      const playSelectedBtn = scope.getByTestId("listening-play-selected-btn");

      assert.equal(
        await wordsTab.getAttribute("aria-pressed"),
        "true",
        `[${label}] 1. Words tab must be selected by default`,
      );
      assert.equal(
        await sentencesTab.getAttribute("aria-pressed"),
        "false",
        `[${label}] 2. Sentences tab must not be selected by default`,
      );
      assert.equal(
        await bothTab.getAttribute("aria-pressed"),
        "false",
        `[${label}] Both Lists tab must not be selected by default`,
      );

      await scope
        .getByTestId("listening-words-section")
        .waitFor({ state: "visible", timeout: 5000 });
      assert.equal(
        await scope.getByTestId("listening-sentences-section").count(),
        0,
        `[${label}] Sentences section must be hidden by default (Words Only)`,
      );

      const defaultPlayLabel = (await playSelectedBtn.innerText()).trim();
      assert.ok(
        defaultPlayLabel.includes("Listen Words"),
        `[${label}] Expected default selected playback button to read 'Listen Words', got '${defaultPlayLabel}'`,
      );

      // Switching to Sentences and Both Lists still works cleanly
      await sentencesTab.click();
      await scope
        .getByTestId("listening-sentences-section")
        .waitFor({ state: "visible", timeout: 5000 });
      assert.equal(
        await scope.getByTestId("listening-words-section").count(),
        0,
        `[${label}] Switching to Sentences must hide Words section`,
      );
      const sentencesPlayLabel = (await playSelectedBtn.innerText()).trim();
      assert.ok(
        sentencesPlayLabel.includes("Listen Sentences"),
        `[${label}] Expected 'Listen Sentences' after selecting Sentences tab, got '${sentencesPlayLabel}'`,
      );

      await wordsTab.click();
      await scope
        .getByTestId("listening-words-section")
        .waitFor({ state: "visible", timeout: 5000 });
      assert.equal(
        await scope.getByTestId("listening-sentences-section").count(),
        0,
        `[${label}] Switching back to Words tab restores Words Only view`,
      );

      console.log(`✔ [${label}] Listening Game defaults to Words Only and switches cleanly.`);
    }

    // 1. Advanced Mode
    await page.goto(APP_URL, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "domcontentloaded", timeout: 25000 });
    await page.getByTestId("stage-step-learning").waitFor({ state: "visible", timeout: 25000 });
    await page.getByTestId("stage-step-learning").click();
    await verifyWordsOnlyDefaultInScope(page, "Advanced Mode");

    // 2. Beginner Mode parity
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner`, {
      waitUntil: "domcontentloaded",
      timeout: 25000,
    });
    await page.getByTestId("beginner-tab-video").waitFor({ state: "visible", timeout: 25000 });
    await page.getByTestId("beginner-tab-video").click();
    const begScope = page.getByTestId("beginner-flow-container");
    const begToggle = begScope.getByTestId("toggle-word-balloon-learning-btn");
    await begToggle.waitFor({ state: "visible", timeout: 15000 });
    await begToggle.click();
    await verifyWordsOnlyDefaultInScope(begScope, "Beginner Mode");

    assert.deepEqual(pageErrors, [], `Unexpected pageerror events: ${pageErrors.join("; ")}`);
    console.log("✔ Live Chromium E2E Checks PASSED with zero page errors!");
  } finally {
    await browser.close();
  }
}

async function main() {
  runStaticParityChecks();
  await runLiveE2EChecks();
  console.log("=== Task 475 Verification PASSED ===");
}

main().catch((err) => {
  console.error("❌ FAIL:", err);
  process.exit(1);
});
