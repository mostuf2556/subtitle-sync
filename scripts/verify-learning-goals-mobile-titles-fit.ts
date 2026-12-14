import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const CHROMIUM_EXECUTABLE =
  "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";

interface AccordionSummaryAudit {
  id: string;
  titleText: string;
  summaryRect: { left: number; right: number; width: number; height: number };
  parentRect: { left: number; right: number; width: number };
  titleRect: { left: number; right: number; width: number; height: number };
  titleContainerWidth: number;
  titleScrollW: number;
  titleClientW: number;
  titleScrollH: number;
  titleClientH: number;
  pinRect: { left: number; right: number; width: number } | null;
  vw: number;
  docScrollW: number;
}

async function auditVisibleLearningGoalAccordions(
  page: import("playwright").Page,
  expectedIds: string[],
): Promise<AccordionSummaryAudit[]> {
  return page.evaluate((ids) => {
    const vw = window.innerWidth;
    const docScrollW = document.documentElement.scrollWidth;
    const results: AccordionSummaryAudit[] = [];

    for (const id of ids) {
      const acc = document.querySelector(
        `[data-testid="learning-goal-accordion-${id}"]`,
      ) as HTMLElement | null;
      const summary = document.querySelector(
        `[data-testid="learning-goal-summary-${id}"]`,
      ) as HTMLElement | null;
      const titleEl = document.querySelector(
        `[data-testid="learning-goal-title-${id}"]`,
      ) as HTMLElement | null;
      const pinEl = document.querySelector(
        `[data-testid="learning-goal-pin-${id}"]`,
      ) as HTMLElement | null;

      if (!acc || !summary || !titleEl) continue;
      const style = window.getComputedStyle(summary);
      if (style.display === "none" || style.visibility === "hidden") continue;

      const sRect = summary.getBoundingClientRect();
      const pRect = acc.getBoundingClientRect();
      const tRect = titleEl.getBoundingClientRect();
      const pinRect = pinEl ? pinEl.getBoundingClientRect() : null;

      if (sRect.width === 0 || sRect.height === 0) continue;

      results.push({
        id,
        titleText: (titleEl.textContent || "").trim(),
        summaryRect: {
          left: Math.round(sRect.left),
          right: Math.round(sRect.right),
          width: Math.round(sRect.width),
          height: Math.round(sRect.height),
        },
        parentRect: {
          left: Math.round(pRect.left),
          right: Math.round(pRect.right),
          width: Math.round(pRect.width),
        },
        titleRect: {
          left: Math.round(tRect.left),
          right: Math.round(tRect.right),
          width: Math.round(tRect.width),
          height: Math.round(tRect.height),
        },
        titleContainerWidth: Math.round(
          titleEl.parentElement ? titleEl.parentElement.getBoundingClientRect().width : tRect.width,
        ),
        titleScrollW: titleEl.scrollWidth,
        titleClientW: titleEl.clientWidth,
        titleScrollH: titleEl.scrollHeight,
        titleClientH: titleEl.clientHeight,
        pinRect: pinRect
          ? {
              left: Math.round(pinRect.left),
              right: Math.round(pinRect.right),
              width: Math.round(pinRect.width),
            }
          : null,
        vw,
        docScrollW,
      });
    }

    return results;
  }, expectedIds);
}

function assertAuditsPass(
  audits: AccordionSummaryAudit[],
  expectedIds: string[],
  contextLabel: string,
) {
  assert.strictEqual(
    audits.length,
    expectedIds.length,
    `${contextLabel}: expected ${expectedIds.length} visible accordions (${expectedIds.join(", ")}), got ${audits.length} (${audits.map((a) => a.id).join(", ")})`,
  );

  for (const a of audits) {
    assert.ok(
      a.docScrollW <= a.vw + 2,
      `${contextLabel} [${a.id}]: document horizontal overflow (scrollW=${a.docScrollW}, vw=${a.vw})`,
    );
    assert.ok(
      a.summaryRect.left >= a.parentRect.left - 1 && a.summaryRect.right <= a.parentRect.right + 1,
      `${contextLabel} [${a.id}]: summary [${a.summaryRect.left}, ${a.summaryRect.right}] overflows accordion [${a.parentRect.left}, ${a.parentRect.right}]`,
    );
    assert.ok(
      a.summaryRect.right <= a.vw + 1,
      `${contextLabel} [${a.id}]: summary right (${a.summaryRect.right}) exceeds viewport (${a.vw})`,
    );
    assert.ok(
      a.titleContainerWidth >= 140,
      `${contextLabel} [${a.id}]: title container for "${a.titleText}" squished (${a.titleContainerWidth}px)`,
    );
    assert.ok(
      a.titleRect.width >= 50,
      `${contextLabel} [${a.id}]: title "${a.titleText}" too narrow (${a.titleRect.width}px)`,
    );
    assert.ok(
      a.titleScrollW <= a.titleClientW + 1,
      `${contextLabel} [${a.id}]: title "${a.titleText}" clipped horizontally (scrollW=${a.titleScrollW}, clientW=${a.titleClientW})`,
    );
    assert.ok(
      a.titleScrollH <= a.titleClientH + 2,
      `${contextLabel} [${a.id}]: title "${a.titleText}" clipped vertically (scrollH=${a.titleScrollH}, clientH=${a.titleClientH})`,
    );
    if (a.pinRect) {
      assert.ok(
        a.pinRect.right <= a.parentRect.right + 1 && a.pinRect.right <= a.vw + 1,
        `${contextLabel} [${a.id}]: pin button right (${a.pinRect.right}) overflows accordion (${a.parentRect.right}) or viewport (${a.vw})`,
      );
    }
  }
}

async function run() {
  console.log(
    "=== Task 483: Verifying Language Goals Sub-Section Titles Fit on Mobile & Desktop ===",
  );

  const repoRoot = path.resolve(".");
  const storySrc = fs.readFileSync(
    path.join(repoRoot, "src/components/LearningGoalAccordion.stories.tsx"),
    "utf8",
  );
  assert.ok(
    storySrc.includes("MobileNarrowLongTitleAndBadge"),
    "LearningGoalAccordion.stories.tsx must export MobileNarrowLongTitleAndBadge story",
  );

  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  const executablePath = fs.existsSync(CHROMIUM_EXECUTABLE) ? CHROMIUM_EXECUTABLE : undefined;
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    for (const vp of [
      { width: 360, height: 800, label: "Android Portrait 360x800" },
      { width: 390, height: 844, label: "Android Portrait 390x844" },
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
            return JSON.stringify({ available: true, results: [] });
          }
        };
      `);

      // 1. Advanced Mode Stage 1 (Learning Goals)
      const advPage = await context.newPage();
      await advPage.goto(
        `${baseUrl}/?mode=expert&stage=1&android=true&videoId=L2Ryrr6txwA&target_lang=en,es,he,ar`,
        {
          waitUntil: "domcontentloaded",
        },
      );
      await advPage.waitForSelector('[data-app-hydrated="true"]', { timeout: 20000 });
      await advPage.waitForSelector('[data-testid="stage-2-learning-goals-card"]', {
        timeout: 15000,
      });
      await advPage.waitForSelector('[data-testid="learning-goal-accordion-narration-blacklist"]', {
        timeout: 15000,
      });
      await advPage.waitForTimeout(200);

      // Expand Blacklisted Languages & toggle items so long badge renders ("en, es, he (Skip sentence, allow word)")
      await advPage.getByTestId("learning-goal-summary-narration-blacklist").click();
      await advPage.waitForTimeout(150);
      const blkBtns = advPage.locator('[data-testid^="stage-2-toggle-blacklist-"]');
      const blkCount = await blkBtns.count();
      for (let i = 0; i < Math.min(3, blkCount); i++) {
        await blkBtns.nth(i).click();
      }
      // Collapse blacklist back so summary single-badge view is checked cleanly, and expand Language Ratios to reveal nested sub-sections
      await advPage.getByTestId("learning-goal-summary-narration-blacklist").click();
      await advPage.getByTestId("learning-goal-summary-narration-ratios").click();
      await advPage.waitForTimeout(200);

      const advExpectedIds = [
        "approved-languages",
        "narration-blacklist",
        "narration-ratios",
        "narration-ratios-slider",
        "narration-order",
        "narration-granularity",
        "narration-speed",
        "narration-volume",
        "default-source-lang",
      ];
      const advAudits = await auditVisibleLearningGoalAccordions(advPage, advExpectedIds);
      assertAuditsPass(advAudits, advExpectedIds, `${vp.label} Advanced Mode`);
      console.log(
        `✓ ${vp.label} Advanced Mode: all ${advAudits.length} Learning Goals sub-section titles fit cleanly.`,
      );

      // 2. Beginner Mode Preferences Tab
      const begPage = await context.newPage();
      await begPage.goto(
        `${baseUrl}/?mode=beginner&android=true&videoId=L2Ryrr6txwA&target_lang=en,es,he,ar`,
        {
          waitUntil: "domcontentloaded",
        },
      );
      await begPage.waitForSelector('[data-app-hydrated="true"]', { timeout: 20000 });
      await begPage
        .getByTestId("beginner-preferences-tab")
        .waitFor({ state: "visible", timeout: 15000 });
      await begPage.waitForTimeout(200);

      const begExpectedIds = [
        "beginner-favorite-languages",
        "beginner-blacklisted-languages",
        "beginner-narration-ratios",
        "beginner-default-language",
        "beginner-global-features",
        "beginner-tts-speed-voice",
      ];
      const begAudits = await auditVisibleLearningGoalAccordions(begPage, begExpectedIds);
      assertAuditsPass(begAudits, begExpectedIds, `${vp.label} Beginner Mode`);
      console.log(
        `✓ ${vp.label} Beginner Mode: all ${begAudits.length} Preferences sub-section titles fit cleanly.`,
      );

      await context.close();
    }

    // 3. Desktop sanity check: preserve single-row compact summary on >= 640px
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desktopPage = await desktopCtx.newPage();
    await desktopPage.goto(
      `${baseUrl}/?mode=expert&stage=1&videoId=L2Ryrr6txwA&target_lang=en,es,he`,
      {
        waitUntil: "domcontentloaded",
      },
    );
    await desktopPage.waitForSelector('[data-app-hydrated="true"]', { timeout: 20000 });
    await desktopPage.waitForSelector('[data-testid="stage-2-learning-goals-card"]', {
      timeout: 15000,
    });
    await desktopPage.waitForSelector(
      '[data-testid="learning-goal-accordion-narration-blacklist"]',
      {
        timeout: 15000,
      },
    );
    await desktopPage.waitForTimeout(200);

    const desktopIds = [
      "approved-languages",
      "narration-blacklist",
      "narration-ratios",
      "default-source-lang",
    ];
    const deskAudits = await auditVisibleLearningGoalAccordions(desktopPage, desktopIds);
    assertAuditsPass(deskAudits, desktopIds, "Desktop 1280x800 Advanced Mode");
    for (const a of deskAudits) {
      assert.ok(
        a.summaryRect.height <= 52,
        `Desktop 1280x800 [${a.id}] should remain single-row compact (height=${a.summaryRect.height})`,
      );
    }
    await desktopCtx.close();
    console.log("✓ Desktop 1280x800: single-row summary layout preserved.");
  } finally {
    await browser.close();
  }

  console.log("PASS: Task 483 Language Goals sub-section titles fit cleanly on Android & Desktop!");
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
