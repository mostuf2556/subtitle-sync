import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

console.log("=========================================================================");
console.log("🧪 Verifying Task 492 (Prompt 256 Item 4): Uncalculated Subtitles Cell Pattern");
console.log("=========================================================================");

const root = process.cwd();
const subtitleRowSrc = fs.readFileSync(path.join(root, "src/components/SubtitleRow.tsx"), "utf8");
const storiesSrc = fs.readFileSync(
  path.join(root, "src/components/SubtitlesTablePanel.stories.tsx"),
  "utf8",
);

assert.ok(
  !subtitleRowSrc.includes("Translating..."),
  "SubtitleRow.tsx must NOT display misleading 'Translating...' text",
);
assert.ok(
  subtitleRowSrc.includes('data-cell-status={isUncalculated ? "uncalculated" : "calculated"}') &&
    subtitleRowSrc.includes("repeating-linear-gradient"),
  "SubtitleRow.tsx must render an accessible diagonal hatch color pattern with data-cell-status='uncalculated'",
);
assert.ok(
  storiesSrc.includes("WithUncalculatedCells"),
  "SubtitlesTablePanel.stories.tsx must include WithUncalculatedCells story coverage",
);
console.log("✅ Step 1 PASS: Static source & Storybook contracts verified.");

const APP_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const knownHeadlessPath =
  "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
const altHeadlessPath = "/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell";
const executablePath = fs.existsSync(knownHeadlessPath)
  ? knownHeadlessPath
  : fs.existsSync(altHeadlessPath)
    ? altHeadlessPath
    : undefined;

const mockInitScript = (mode: "expert" | "beginner") => `(() => {
  if (!window.sessionStorage.getItem("__seeded_once_492")) {
    window.sessionStorage.setItem("__seeded_once_492", "1");
    window.localStorage.clear();
  }
  window.localStorage.setItem("app_workflow_mode", ${JSON.stringify(mode)});
  // Seed a target language ('fr') that has no static fixture in L2Ryrr6txwA and block on-demand translation
  // so rows render uncalculated French cells without 'Translating...'
  window.localStorage.setItem("yt_user_target_langs", JSON.stringify(["fr"]));
  window.localStorage.setItem("yt_shown_langs", JSON.stringify(["en", "fr"]));
  window.localStorage.setItem("yt_spoken_langs", JSON.stringify([]));
  function MockYTPlayer(_el, opts) {
    setTimeout(function () {
      if (opts && opts.events && opts.events.onReady) opts.events.onReady();
    }, 30);
  }
  MockYTPlayer.prototype.playVideo = function () {};
  MockYTPlayer.prototype.pauseVideo = function () {};
  MockYTPlayer.prototype.stopVideo = function () {};
  MockYTPlayer.prototype.seekTo = function () {};
  MockYTPlayer.prototype.getCurrentTime = function () { return 0; };
  MockYTPlayer.prototype.getDuration = function () { return 120; };
  MockYTPlayer.prototype.getPlayerState = function () { return 2; };
  MockYTPlayer.prototype.getPlaybackRate = function () { return 1; };
  MockYTPlayer.prototype.setPlaybackRate = function () {};
  MockYTPlayer.prototype.getVideoData = function () { return { title: "Demo Video" }; };
  MockYTPlayer.prototype.destroy = function () {};
  window.YT = { Player: MockYTPlayer };
})();`;

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
});

try {
  // --- 2A. Advanced Mode (Single Table & Multiple Tables) ---
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.route("**/youtube.com/iframe_api*", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* mocked youtube iframe_api */",
      });
    });
    await page.route("**/*translate*", (route) => route.abort());
    await page.route("**/fixtures/L2Ryrr6txwA/fr.json*", (route) =>
      route.fulfill({ status: 404, body: "" }),
    );

    await page.addInitScript(mockInitScript("expert"));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=expert&stage=2&target_lang=fr`, {
      waitUntil: "domcontentloaded",
    });

    await page.waitForSelector('#subtitles-table-panel [data-cell-status="uncalculated"]', {
      timeout: 25000,
    });

    const singleTableResult = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const text = panel.textContent || "";
      const uncalcTd = panel.querySelector(
        'td[data-cell-status="uncalculated"]',
      ) as HTMLElement | null;
      const calcTd = panel.querySelector('td[data-cell-status="calculated"]') as HTMLElement | null;
      const bar = uncalcTd?.querySelector(
        '[data-cell-status="uncalculated"] > span',
      ) as HTMLElement | null;
      const tdBg = uncalcTd ? getComputedStyle(uncalcTd).backgroundImage : "";
      const barBg = bar ? getComputedStyle(bar).backgroundImage : "";
      return {
        hasTranslatingText: /translating/i.test(text),
        uncalcCount: panel.querySelectorAll('td[data-cell-status="uncalculated"]').length,
        calcCount: panel.querySelectorAll('td[data-cell-status="calculated"]').length,
        tdBg,
        barBg,
        calcHasText: Boolean(calcTd && (calcTd.textContent || "").trim().length > 0),
      };
    });

    assert.equal(
      singleTableResult.hasTranslatingText,
      false,
      "Subtitles table must never render 'Translating...' text for uncalculated cells",
    );
    assert.ok(singleTableResult.uncalcCount > 0, "Expected uncalculated cells in target column");
    assert.ok(singleTableResult.calcCount > 0, "Expected calculated cells in base column");
    assert.ok(singleTableResult.calcHasText, "Calculated cells must contain subtitle text");
    assert.ok(
      singleTableResult.tdBg.includes("linear-gradient") ||
        singleTableResult.barBg.includes("linear-gradient"),
      `Uncalculated cell must apply a visual stripe/hatch color pattern (tdBg=${singleTableResult.tdBg}, barBg=${singleTableResult.barBg})`,
    );
    console.log(
      `✅ Step 2A.1 PASS: Single-table rendered ${singleTableResult.uncalcCount} uncalculated cells with hatch color pattern and 0 'Translating...' labels.`,
    );

    // Multiple Tables mode check
    await page.getByTestId("btn-table-mode-multiple").click();
    await page.waitForSelector('[data-testid="subtitles-multiple-tables-container"]', {
      timeout: 5000,
    });
    const multiResult = await page.evaluate(() => {
      const container = document.querySelector(
        '[data-testid="subtitles-multiple-tables-container"]',
      )!;
      const uncalcTd = container.querySelector(
        'td[data-cell-status="uncalculated"]',
      ) as HTMLElement | null;
      return {
        hasTranslatingText: /translating/i.test(container.textContent || ""),
        uncalcCount: container.querySelectorAll('td[data-cell-status="uncalculated"]').length,
        tdBg: uncalcTd ? getComputedStyle(uncalcTd).backgroundImage : "",
      };
    });
    assert.equal(
      multiResult.hasTranslatingText,
      false,
      "Multiple-tables mode must not show 'Translating...' text",
    );
    assert.ok(multiResult.uncalcCount > 0, "Multiple-tables mode must mark uncalculated cells");
    assert.ok(
      multiResult.tdBg.includes("linear-gradient"),
      "Multiple-tables uncalculated cells must render hatch background pattern",
    );
    assert.equal(pageErrors.length, 0, `Expected 0 pageerrors, got: ${pageErrors.join("; ")}`);
    console.log("✅ Step 2A.2 PASS: Multiple-tables mode renders uncalculated pattern cleanly.");
    await context.close();
  }

  // --- 2B. Beginner Mode Parity ---
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.route("**/youtube.com/iframe_api*", (route) => {
      route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: "/* mocked youtube iframe_api */",
      });
    });
    await page.route("**/*translate*", (route) => route.abort());

    await page.addInitScript(mockInitScript("beginner"));
    await page.goto(`${APP_URL}/?v=L2Ryrr6txwA&mode=beginner&target_lang=fr`, {
      waitUntil: "domcontentloaded",
    });

    await page.waitForSelector('[data-testid="beginner-tab-video"]', { timeout: 25000 });
    await page.getByTestId("beginner-tab-video").click();
    await page.waitForSelector('#subtitles-table-panel [data-cell-status="uncalculated"]', {
      timeout: 25000,
    });

    const begResult = await page.evaluate(() => {
      const panel = document.getElementById("subtitles-table-panel")!;
      const uncalcTd = panel.querySelector(
        'td[data-cell-status="uncalculated"]',
      ) as HTMLElement | null;
      return {
        hasTranslatingText: /translating/i.test(panel.textContent || ""),
        uncalcCount: panel.querySelectorAll('td[data-cell-status="uncalculated"]').length,
        tdBg: uncalcTd ? getComputedStyle(uncalcTd).backgroundImage : "",
      };
    });
    assert.equal(
      begResult.hasTranslatingText,
      false,
      "Beginner mode must not render 'Translating...'",
    );
    assert.ok(begResult.uncalcCount > 0, "Beginner mode must show uncalculated cells");
    assert.ok(
      begResult.tdBg.includes("linear-gradient"),
      "Beginner mode uncalculated cells must show diagonal hatch pattern",
    );
    assert.equal(
      pageErrors.length,
      0,
      `Expected 0 pageerrors in Beginner mode, got: ${pageErrors.join("; ")}`,
    );
    console.log("✅ Step 2B PASS: Beginner mode parity verified.");
    await context.close();
  }
} finally {
  await browser.close();
}

console.log("=========================================================================");
console.log("🎉 ALL TASK 492 UNCALCULATED SUBTITLES CELL VERIFICATIONS PASSED!");
console.log("=========================================================================");
