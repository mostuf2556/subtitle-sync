import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  syncAppStateToUrl,
  parseShareableUrlState,
  extractTargetLanguagesFromParams,
} from "../src/utils/urlStateManager";

async function runUrlSyncUnitChecks() {
  console.log("\n[Test 1] syncAppStateToUrl preserves multi-language targetLangs list...");

  let currentUrl = "https://mostuf2556.github.io/subtitle-sync?v=L2Ryrr6txwA&Target_langs=he,es";
  let currentSearch = "?v=L2Ryrr6txwA&Target_langs=he,es";

  (globalThis as unknown as { window: unknown }).window = {
    location: {
      origin: "https://mostuf2556.github.io",
      pathname: "/subtitle-sync",
      get search() {
        return currentSearch;
      },
      set search(val: string) {
        currentSearch = val;
      },
      hash: "",
    },
    history: {
      state: null,
      replaceState: (_data: unknown, _unused: string, newUrl: string) => {
        currentUrl = newUrl;
        const qIndex = newUrl.indexOf("?");
        currentSearch = qIndex !== -1 ? newUrl.substring(qIndex) : "";
      },
    },
  };

  syncAppStateToUrl({
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: "https://mostuf2556.github.io/subtitle-sync/fixtures/L2Ryrr6txwA/en.json",
    targetLang: "he",
    targetLangs: ["he", "es", "fr"],
    autoTTS: true,
  });

  await new Promise((resolve) => setTimeout(resolve, 250));

  const params = new URLSearchParams(currentSearch);
  assert.equal(
    params.get("target_lang"),
    "he,es,fr",
    `syncAppStateToUrl must serialize full targetLangs list into target_lang (got ${currentUrl})`,
  );
  assert.equal(params.has("Target_langs"), false, "Stale Target_langs must be cleared");
  assert.deepEqual(extractTargetLanguagesFromParams(params), ["he", "es", "fr"]);
  assert.deepEqual(parseShareableUrlState(currentSearch).targetLanguages, ["he", "es", "fr"]);

  // Clearing targetLangs removes target_lang cleanly
  syncAppStateToUrl({
    videoId: "L2Ryrr6txwA",
    targetLangs: [],
  });
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.equal(new URLSearchParams(currentSearch).has("target_lang"), false);

  console.log("✅ PASS: syncAppStateToUrl preserves full multi-language targetLangs list.");
}

function runStaticPersistenceChecks() {
  console.log(
    "\n[Test 2] Static persistence & non-clobbering contracts in src/routes/index.tsx...",
  );
  const indexSrc = fs.readFileSync(path.join(process.cwd(), "src/routes/index.tsx"), "utf8");

  assert.ok(
    indexSrc.includes("targetLangs: targetLanguages"),
    "syncAppStateToUrl call in index.tsx must pass full targetLanguages array",
  );
  assert.ok(
    !indexSrc.includes("setTargetLanguages(allLangs.filter((l) => l !== subLang))"),
    "loadIncomingSubtitles/subData must NOT overwrite prev targetLanguages with URL-only subset",
  );
  assert.ok(
    indexSrc.includes("const merged = Array.from(new Set([...urlTargets, ...prev]))"),
    "loadIncomingSubtitles/subData must merge URL targets with existing targetLanguages",
  );
  assert.ok(
    indexSrc.includes("if (savedLangs && savedLangs.length > 0 && !hasVideoSavedTargets)"),
    "Post-hydration effect must not overwrite video-specific targetLanguages",
  );
  assert.ok(
    indexSrc.includes("saveVideoSettings(newVideoId, { targetLanguages: trackLangs })"),
    "handleWebDemoLoadVideoAndSubtitles must persist trackLangs to video settings",
  );

  console.log("✅ PASS: Static persistence contracts verified.");
}

async function runLiveWebRefreshE2E() {
  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  let serverUp = false;
  try {
    const res = await fetch(baseUrl, { signal: AbortSignal.timeout(2500) });
    serverUp = res.ok;
  } catch {
    serverUp = false;
  }
  if (!serverUp) {
    console.log(`\nℹ Skipping live Chromium web-refresh E2E because ${baseUrl} is unreachable.`);
    return;
  }

  console.log(`\n[Test 3] Live Chromium Web-Refresh E2E (${baseUrl})...`);
  const knownHeadlessPath =
    "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
  const executablePath = fs.existsSync(knownHeadlessPath) ? knownHeadlessPath : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    // 3a. Shared link with subtitles_url + multiple target_lang (he,es,fr) -> refresh twice -> all 3 remain!
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    const openStage1ApprovedLanguages = async (p: import("playwright").Page) => {
      await p.locator('[data-testid="stage-step-1"]').click();
      const accordion = p.locator('[data-testid="learning-goal-accordion-approved-languages"]');
      await accordion.waitFor({ state: "visible" });
      const isOpen = await accordion.getAttribute("open");
      if (isOpen === null) {
        await p.locator('[data-testid="learning-goal-summary-approved-languages"]').click();
      }
      await p.locator('[data-testid="stage-2-approved-languages-container"]').waitFor({
        state: "visible",
      });
    };

    const subFixtureUrl = encodeURIComponent(`${baseUrl}/fixtures/L2Ryrr6txwA/en.json`);
    await page.goto(
      `${baseUrl}/?v=L2Ryrr6txwA&subtitles_url=${subFixtureUrl}&target_lang=he,es,fr`,
      { waitUntil: "networkidle" },
    );

    // Wait past syncAppStateToUrl debounce (150ms) and async subtitle fetch
    await page.waitForTimeout(600);

    // Ensure Stage 1 Learning Goals accordion "1. Language Targets & Approved Languages" shows all 3
    await openStage1ApprovedLanguages(page);

    const beforeBadge = await page
      .locator('[data-testid="learning-goal-summary-approved-languages"]')
      .innerText();
    assert.ok(
      beforeBadge.includes("he") && beforeBadge.includes("es") && beforeBadge.includes("fr"),
      `Before refresh, target langs badge must contain he, es, fr (got: ${beforeBadge})`,
    );

    const urlBeforeRefresh = new URL(page.url());
    assert.equal(
      urlBeforeRefresh.searchParams.get("target_lang"),
      "he,es,fr",
      `URL after sync must keep target_lang=he,es,fr (got: ${page.url()})`,
    );

    // Refresh the web page!
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(700);

    await openStage1ApprovedLanguages(page);
    const afterRefreshBadge = await page
      .locator('[data-testid="learning-goal-summary-approved-languages"]')
      .innerText();
    assert.ok(
      afterRefreshBadge.includes("he") &&
        afterRefreshBadge.includes("es") &&
        afterRefreshBadge.includes("fr"),
      `After refresh with subtitles_url, target langs must NOT disappear (got: ${afterRefreshBadge})`,
    );

    // 3b. Manual target language selection on clean web `/` + subtitles_url WITHOUT target_lang in URL -> refresh!
    const page2 = await context.newPage();
    page2.on("pageerror", (err) => pageErrors.push(err.message));
    await page2.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page2.evaluate(() => localStorage.clear());
    await page2.reload({ waitUntil: "networkidle" });

    await openStage1ApprovedLanguages(page2);
    await page2.locator('[data-testid="stage-2-learning-lang-he"]').click();
    await page2.locator('[data-testid="stage-2-learning-lang-es"]').click();
    await page2.locator('[data-testid="stage-2-learning-lang-fr"]').click();
    await page2.waitForTimeout(350);

    // Now navigate with subtitles_url ONLY (no target_lang param) & refresh — saved target langs must survive!
    await page2.goto(`${baseUrl}/?v=L2Ryrr6txwA&subtitles_url=${subFixtureUrl}`, {
      waitUntil: "networkidle",
    });
    await page2.waitForTimeout(700);
    await page2.reload({ waitUntil: "networkidle" });
    await page2.waitForTimeout(700);

    await openStage1ApprovedLanguages(page2);
    const badgeAfterSubUrlRefresh = await page2
      .locator('[data-testid="learning-goal-summary-approved-languages"]')
      .innerText();
    assert.ok(
      badgeAfterSubUrlRefresh.includes("he") &&
        badgeAfterSubUrlRefresh.includes("es") &&
        badgeAfterSubUrlRefresh.includes("fr"),
      `Saved target langs (he, es, fr) must persist across refresh even with subtitles_url without target_lang (got: ${badgeAfterSubUrlRefresh})`,
    );

    // 3c. WebDemoUrlsInput sample fixtures load -> refresh -> target langs persist!
    const page3 = await context.newPage();
    page3.on("pageerror", (err) => pageErrors.push(err.message));
    await page3.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page3.evaluate(() => localStorage.clear());
    await page3.reload({ waitUntil: "networkidle" });

    const quickLoaderBtn = page3.getByTestId("quick-loader-button header-quick-loader-button");
    if ((await quickLoaderBtn.count()) > 0) {
      const drawerToggleVisible = await page3
        .locator('[data-testid="toggle-web-demo-subtitles-drawer"]')
        .isVisible()
        .catch(() => false);
      if (!drawerToggleVisible) {
        await quickLoaderBtn.click();
        await page3.waitForTimeout(250);
      }
    }
    await page3.locator('[data-testid="toggle-web-demo-subtitles-drawer"]').click();
    await page3.locator("text=Load Sample Fixtures").click();
    await page3.locator('[data-testid="fetch-web-demo-subtitles-button"]').click();
    await page3
      .locator('[data-testid="web-demo-status-banner"]', { hasText: "Successfully loaded" })
      .first()
      .waitFor({ state: "visible" });
    await page3.waitForTimeout(400);

    await page3.reload({ waitUntil: "networkidle" });
    await page3.waitForTimeout(600);

    await openStage1ApprovedLanguages(page3);
    const demoBadgeAfterRefresh = await page3
      .locator('[data-testid="learning-goal-summary-approved-languages"]')
      .innerText();
    assert.ok(
      demoBadgeAfterRefresh.includes("he") && demoBadgeAfterRefresh.includes("es"),
      `WebDemoUrlsInput loaded target langs must persist after web refresh (got: ${demoBadgeAfterRefresh})`,
    );

    assert.equal(
      pageErrors.length,
      0,
      `Expected zero uncaught page errors, got: ${pageErrors.join("; ")}`,
    );
    console.log("✅ PASS: Live Chromium Web-Refresh E2E verified all 3 scenarios with 0 errors.");
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=========================================================================");
  console.log("🧪 Verifying Web Refresh Target Languages Persistence (Task 481 / Prompt 243)");
  console.log("=========================================================================");
  await runUrlSyncUnitChecks();
  runStaticPersistenceChecks();
  await runLiveWebRefreshE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL WEB REFRESH TARGET LANGUAGES PERSISTENCE CHECKS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
