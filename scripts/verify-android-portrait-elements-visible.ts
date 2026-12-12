import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const CHROMIUM_EXECUTABLE =
  "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";

interface ClippedElementInfo {
  id: string;
  text: string;
  left: number;
  right: number;
  width: number;
}

async function collectPortraitBoundsIssues(page: import("playwright").Page): Promise<{
  vw: number;
  rootScrollW: number;
  docScrollW: number;
  issues: ClippedElementInfo[];
}> {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const root = document.querySelector('[data-testid="app-root-container"]') as HTMLElement | null;
    const rootScrollW = root ? root.scrollWidth : document.documentElement.scrollWidth;
    const docScrollW = document.documentElement.scrollWidth;
    const issues: ClippedElementInfo[] = [];

    const candidates = document.querySelectorAll("button, a, select, input, h1, [data-testid]");
    for (const el of Array.from(candidates)) {
      const htmlEl = el as HTMLElement;
      const style = window.getComputedStyle(htmlEl);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        continue;
      }
      if (htmlEl.closest('[data-player-stage-hidden="true"], [aria-hidden="true"]')) {
        continue;
      }
      // Subtitles data tables intentionally scroll horizontally inside #subtitles-table-panel
      if (
        htmlEl.closest("#subtitles-table-panel, .overflow-x-auto") &&
        (htmlEl.closest("table") || htmlEl.tagName === "TABLE")
      ) {
        continue;
      }
      const rect = htmlEl.getBoundingClientRect();
      if (rect.width <= 2 || rect.height === 0 || htmlEl.classList.contains("sr-only")) {
        continue;
      }
      if (rect.right > vw + 2 || rect.left < -2) {
        issues.push({
          id: htmlEl.id || htmlEl.getAttribute("data-testid") || htmlEl.tagName.toLowerCase(),
          text: (htmlEl.innerText || "").replace(/\s+/g, " ").trim().slice(0, 32),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
        });
      }
    }

    return { vw, rootScrollW, docScrollW, issues };
  });
}

async function assertElementWithinViewport(
  page: import("playwright").Page,
  selector: string,
  label: string,
) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) return null;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return null;
    const r = el.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  }, selector);

  assert.ok(box, `${label} (${selector}) must be rendered and visible`);
  assert.ok(box.width > 0 && box.height > 0, `${label} must have non-zero size`);
  assert.ok(
    box.left >= -2 && box.right <= box.vw + 2,
    `${label} (${selector}) must fit horizontally within portrait screen [0, ${box.vw}], got [${Math.round(box.left)}, ${Math.round(box.right)}]`,
  );
}

async function run() {
  console.log("Running Task 478 Android Portrait Elements Visibility verification...");

  const repoRoot = path.resolve(".");
  const routesIndexPath = path.join(repoRoot, "src/routes/index.tsx");
  const routesSource = fs.readFileSync(routesIndexPath, "utf8");

  assert.ok(
    routesSource.includes(
      'data-testid="video-display-controls"\n                                className="flex flex-wrap justify-start sm:justify-end',
    ) || routesSource.includes("flex-wrap justify-start sm:justify-end gap-2 border-t"),
    "video-display-controls must wrap instead of overflowing left on portrait",
  );
  assert.ok(
    routesSource.includes('id="stage-2-table-navigation"') &&
      routesSource.includes('className="flex flex-wrap items-center justify-between gap-2 pt-2'),
    "stage-2-table-navigation must use flex-wrap",
  );
  assert.ok(
    routesSource.includes('id="stage-3-navigation-bar"') &&
      routesSource.includes(
        'className="mx-3 my-2 pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2.5"',
      ),
    "stage-3-navigation-bar must use flex-wrap",
  );
  console.log("1/3 Source layout contracts passed.");

  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  const executablePath = fs.existsSync(CHROMIUM_EXECUTABLE) ? CHROMIUM_EXECUTABLE : undefined;
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    for (const vp of [
      { width: 360, height: 800, label: "Android Compact Portrait 360x800" },
      { width: 390, height: 844, label: "Android Modern Portrait 390x844" },
    ]) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: true,
        hasTouch: true,
      });

      await context.addInitScript(`
        window.AndroidNativeShell = {
          isAndroidApp: function() { return true; },
          checkTtsLanguagesAvailability: function(langsJson) {
            var langs = [];
            try { langs = JSON.parse(langsJson); } catch (e) {}
            return JSON.stringify({
              available: true,
              engineName: "com.google.android.tts",
              results: langs.map(function(l) {
                return { lang: l, normalizedKey: l, status: "ready", available: true };
              })
            });
          },
          openTtsSettings: function() { return true; },
          openExternalTtsApp: function() { return true; },
          getLastObservedTimedTextUrl: function() { return ""; },
          fetchTranslatedCaptionsWithUrl: function() { return ""; }
        };
      `);

      const page = await context.newPage();
      await page.goto(`${baseUrl}/?android=true&videoId=L2Ryrr6txwA`, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector('[data-app-hydrated="true"]', { timeout: 20000 });
      await page.waitForTimeout(350);

      // Verify all header controls fit cleanly in portrait without horizontal overflow
      await assertElementWithinViewport(
        page,
        '[data-testid="top-screen-video-title"]',
        `${vp.label} title`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="accent-palette-selector"]',
        `${vp.label} accent palette`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="header-performance-level-btn"]',
        `${vp.label} Perf Level`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="header-tts-validation-button"]',
        `${vp.label} TTS Check`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="open-share-modal-button"]',
        `${vp.label} Share button`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="header-storybook-button"]',
        `${vp.label} Storybook link`,
      );

      // Stage 1 check
      const s1 = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        s1.issues.length,
        0,
        `${vp.label} Stage 1 clipped issues: ${JSON.stringify(s1.issues)}`,
      );
      assert.ok(
        s1.rootScrollW <= vp.width + 2,
        `${vp.label} Stage 1 rootScrollW (${s1.rootScrollW}) must fit within ${vp.width}`,
      );

      // Stage 2 check
      await page.locator('[data-testid="stage-step-2"]').first().click();
      await page.waitForTimeout(250);
      await assertElementWithinViewport(
        page,
        '[data-testid="learning-goals-max-words-value"]',
        `${vp.label} max words badge`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="stage-2-to-video-button"]',
        `${vp.label} Stage 2 Next button`,
      );
      const s2 = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        s2.issues.length,
        0,
        `${vp.label} Stage 2 clipped issues: ${JSON.stringify(s2.issues)}`,
      );

      // Stage 3 check
      await page.locator('[data-testid="stage-step-3"]').first().click();
      await page.waitForTimeout(250);
      await assertElementWithinViewport(
        page,
        '[data-testid="video-fullscreen-toggle-btn"]',
        `${vp.label} Fullscreen btn`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="toggle-alternative-player-view-btn"]',
        `${vp.label} Alternative view btn`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="tts-fallback-order-select"]',
        `${vp.label} TTS fallback select`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="stage-3-to-settings-btn"]',
        `${vp.label} Stage 3 Settings btn`,
      );
      const s3 = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        s3.issues.length,
        0,
        `${vp.label} Stage 3 clipped issues: ${JSON.stringify(s3.issues)}`,
      );

      // Stage 4 check
      await page.locator('[data-testid="stage-step-4"]').first().click();
      await page.waitForTimeout(250);
      const s4 = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        s4.issues.length,
        0,
        `${vp.label} Stage 4 clipped issues: ${JSON.stringify(s4.issues)}`,
      );

      // Stage 5 check (with sample captions loaded so footer prev/replay/next controls render)
      await page.locator('[data-testid="stage-step-learning"]').first().click();
      await page.waitForTimeout(250);
      const loadSampleBtn = page
        .locator('[data-testid*="load-sample"], button:has-text("Sample")')
        .first();
      if (await loadSampleBtn.count()) {
        await loadSampleBtn.click();
        await page.waitForTimeout(350);
      }
      await assertElementWithinViewport(
        page,
        '[data-testid="balloon-prev-sentence-btn"]',
        `${vp.label} Prev Sentence btn`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="balloon-next-sentence-btn"]',
        `${vp.label} Next Sentence btn`,
      );
      const s5 = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        s5.issues.length,
        0,
        `${vp.label} Stage 5 clipped issues: ${JSON.stringify(s5.issues)}`,
      );

      // Floating dropdown menu portrait bounds check
      await page.locator('[data-testid="floating-menu-toggle-btn"]').click();
      await page.waitForTimeout(200);
      await assertElementWithinViewport(
        page,
        '[data-testid="floating-menu-dropdown"]',
        `${vp.label} Floating dropdown`,
      );
      await page.locator('[data-testid="floating-menu-toggle-btn"]').click();
      await page.waitForTimeout(150);

      // TTS Validation modal portrait bounds check
      await page.locator('[data-testid="header-tts-validation-button"]').click();
      await page.waitForTimeout(250);
      await assertElementWithinViewport(
        page,
        '[data-testid="tts-language-validation-modal"]',
        `${vp.label} TTS Validation modal`,
      );
      await assertElementWithinViewport(
        page,
        '[data-testid="btn-scan-all-tts-languages"]',
        `${vp.label} Scan All Languages btn`,
      );

      // Simulate rotation to landscape and back to portrait
      await page.setViewportSize({ width: vp.height, height: vp.width });
      await page.waitForTimeout(200);
      const landIssues = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        landIssues.issues.length,
        0,
        `${vp.label} landscape clipped issues: ${JSON.stringify(landIssues.issues)}`,
      );

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      const backToPortrait = await collectPortraitBoundsIssues(page);
      assert.strictEqual(
        backToPortrait.issues.length,
        0,
        `${vp.label} after rotation-back issues: ${JSON.stringify(backToPortrait.issues)}`,
      );

      await context.close();
      console.log(`2/3 ${vp.label} portrait + rotation checks passed cleanly.`);
    }

    // Desktop sanity check (1280x800)
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desktopPage = await desktopCtx.newPage();
    await desktopPage.goto(`${baseUrl}/?videoId=L2Ryrr6txwA`, { waitUntil: "domcontentloaded" });
    await desktopPage.waitForSelector('[data-app-hydrated="true"]', { timeout: 20000 });
    await desktopPage.waitForTimeout(250);
    const desk = await collectPortraitBoundsIssues(desktopPage);
    assert.strictEqual(
      desk.issues.length,
      0,
      `Desktop clipped issues: ${JSON.stringify(desk.issues)}`,
    );
    await desktopCtx.close();
    console.log("3/3 Desktop layout sanity check passed.");
  } finally {
    await browser.close();
  }

  console.log("PASS: Task 478 Android portrait layout verification passed completely!");
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
