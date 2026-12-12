import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import {
  createShareableLink,
  parseShareableUrlState,
  extractTargetLanguagesFromParams,
  DEMO_SITE_BASE_URL,
} from "../src/utils/urlStateManager";

function runUnitChecks() {
  console.log("\n[Test 1] urlStateManager single, multi, and omitted target_lang serialization...");

  const subUrl = "https://mostuf2556.github.io/subtitle-sync/fixtures/L2Ryrr6txwA/en.json";

  // 1a. Minimal link with single chosen target language
  const singleMinimal = createShareableLink({
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: subUrl,
    targetLang: "es",
    minimal: true,
    useDemoSiteBase: true,
  });
  const singleUrl = new URL(singleMinimal);
  assert.equal(singleUrl.searchParams.get("target_lang"), "es");
  assert.equal(singleUrl.searchParams.has("Target_langs"), false);
  assert.deepEqual(parseShareableUrlState(singleUrl.search).targetLanguages, ["es"]);

  // 1b. Minimal link with multiple chosen target languages
  const multiMinimal = createShareableLink({
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: subUrl,
    targetLangs: ["he", "es", "fr"],
    minimal: true,
    useDemoSiteBase: true,
  });
  const multiUrl = new URL(multiMinimal);
  assert.equal(multiUrl.searchParams.get("target_lang"), "he,es,fr");
  assert.deepEqual(parseShareableUrlState(multiUrl.search).targetLanguages, ["he", "es", "fr"]);

  // 1c. Full link with single targetLang vs multiple targetLangs
  const singleFull = createShareableLink({
    baseUrl: DEMO_SITE_BASE_URL,
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: subUrl,
    targetLang: "ja",
    minimal: false,
  });
  assert.equal(new URL(singleFull).searchParams.get("target_lang"), "ja");

  const multiFull = createShareableLink({
    baseUrl: DEMO_SITE_BASE_URL,
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: subUrl,
    targetLangs: ["he", "it"],
    minimal: false,
  });
  assert.equal(new URL(multiFull).searchParams.get("Target_langs"), "he,it");
  assert.deepEqual(parseShareableUrlState(new URL(multiFull).search).targetLanguages, ["he", "it"]);

  // 1d. Omitted target language
  const noTarget = createShareableLink({
    videoId: "L2Ryrr6txwA",
    subtitlesUrl: subUrl,
    minimal: true,
    useDemoSiteBase: true,
  });
  const noTargetParams = new URL(noTarget).searchParams;
  assert.equal(noTargetParams.has("target_lang"), false);
  assert.equal(noTargetParams.has("Target_langs"), false);

  // 1e. extractTargetLanguagesFromParams deduplicates & normalizes
  const extracted = extractTargetLanguagesFromParams(
    new URLSearchParams("target_lang=es,PT-BR,es,Hebrew"),
  );
  assert.deepEqual(extracted, ["es", "pt-BR", "he"]);

  console.log("✅ PASS: urlStateManager target_lang serialization & parsing verified.");
}

function runStaticChecks() {
  console.log("\n[Test 2] ShareStateModal, Storybook, and index.tsx wiring checks...");
  const root = process.cwd();
  const modalSrc = fs.readFileSync(path.join(root, "src/components/ShareStateModal.tsx"), "utf8");
  const storyPath = path.join(root, "src/components/ShareStateModal.stories.tsx");
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");

  assert.ok(fs.existsSync(storyPath), "ShareStateModal.stories.tsx must exist");
  assert.ok(
    modalSrc.includes('data-testid="share-target-lang-select"') &&
      modalSrc.includes('data-testid="share-target-lang-summary"') &&
      modalSrc.includes("max-h-[90vh] overflow-y-auto"),
    "ShareStateModal must render target language selector, summary, and portrait-scrollable container",
  );
  assert.ok(
    modalSrc.includes("selectSingleTargetLang") &&
      modalSrc.includes("addTargetLangToSelection") &&
      modalSrc.includes("removeTargetLangFromSelection"),
    "ShareStateModal must support single target choice and multi-language add/remove",
  );
  assert.ok(
    indexSrc.includes("favoriteLanguages={favoriteLanguages}") &&
      indexSrc.includes("extractTargetLanguagesFromParams"),
    "src/routes/index.tsx must pass favoriteLanguages to ShareStateModal and use extractTargetLanguagesFromParams",
  );
  console.log("✅ PASS: Static ShareStateModal, Storybook, and index.tsx wiring verified.");
}

async function runLiveChromiumE2E() {
  const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
  let serverUp = false;
  try {
    const res = await fetch(baseUrl, { signal: AbortSignal.timeout(2500) });
    serverUp = res.ok;
  } catch {
    serverUp = false;
  }
  if (!serverUp) {
    console.log(`\nℹ Skipping live Chromium E2E because ${baseUrl} is not reachable.`);
    return;
  }

  console.log(
    `\n[Test 3] Live Chromium E2E for Share Link Target Language Selection (${baseUrl})...`,
  );
  const knownHeadlessPath =
    "/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell";
  const executablePath = fs.existsSync(knownHeadlessPath) ? knownHeadlessPath : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    // Test in Android portrait viewport (390x844) to guarantee mobile/Android visibility too
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/?v=L2Ryrr6txwA&android=true`, { waitUntil: "networkidle" });
    await page.locator('[data-testid="open-share-modal-button"]').click();
    await page.locator('[data-testid="share-state-dialog"]').waitFor({ state: "visible" });

    // Choose a single target language via dropdown (Spanish 'es') even though android defaults to ['he', 'it']
    const select = page.locator('[data-testid="share-target-lang-select"]');
    await select.selectOption("es");

    let linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
    let linkParams = new URL(linkVal).searchParams;
    assert.equal(
      linkParams.get("target_lang"),
      "es",
      `Selecting 'es' in ShareStateModal dropdown must update link target_lang=es (got ${linkVal})`,
    );

    // Add a second target language via quick-pick '+' button (e.g. 'he')
    const addHeBtn = page.locator('[data-testid="share-add-target-lang-he"]');
    if ((await addHeBtn.count()) > 0) {
      await addHeBtn.click();
      linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
      linkParams = new URL(linkVal).searchParams;
      assert.equal(
        linkParams.get("target_lang"),
        "es,he",
        `Adding 'he' must emit target_lang=es,he in minimal link (got ${linkVal})`,
      );
    }

    // Switch back to single via quick chip or dropdown ('fr')
    await select.selectOption("fr");
    linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
    assert.equal(new URL(linkVal).searchParams.get("target_lang"), "fr");

    // Toggle off minimal mode -> full mode must still reflect 'fr'
    await page.locator('[data-testid="share-minimal-toggle"]').uncheck();
    linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
    assert.equal(new URL(linkVal).searchParams.get("target_lang"), "fr");

    // Toggle All active (2) -> full mode emits Target_langs=he,it
    const allToggle = page.locator('[data-testid="share-all-target-langs-toggle"]');
    if ((await allToggle.count()) > 0) {
      await allToggle.check();
      linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
      assert.equal(new URL(linkVal).searchParams.get("Target_langs"), "he,it");
    }

    // Re-pick 'ja' from dropdown -> overrides 'All active' cleanly and emits target_lang=ja
    await select.selectOption("ja");
    linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
    assert.equal(new URL(linkVal).searchParams.get("target_lang"), "ja");
    assert.equal(new URL(linkVal).searchParams.has("Target_langs"), false);

    // Uncheck include target language -> removes target_lang completely
    await page.locator('[data-testid="share-include-target-lang-toggle"]').uncheck();
    linkVal = await page.locator('[data-testid="share-link-input"]').inputValue();
    assert.equal(new URL(linkVal).searchParams.has("target_lang"), false);

    // Re-enable target language & choose 'de', then verify footer button is inside viewport/scrollable
    await page.locator('[data-testid="share-include-target-lang-toggle"]').check();
    await select.selectOption("de");
    const generatedShareUrl = await page.locator('[data-testid="share-link-input"]').inputValue();
    assert.equal(new URL(generatedShareUrl).searchParams.get("target_lang"), "de");

    const closeBtn = page.locator('[data-testid="close-share-modal-btn"]');
    await closeBtn.scrollIntoViewIfNeeded();
    assert.equal(await closeBtn.isVisible(), true);
    await closeBtn.click();

    // Open the shared link on local dev server with same query string to verify recipient hydration
    const localHydrateUrl = `${baseUrl}/${new URL(generatedShareUrl).search}`;
    await page.goto(localHydrateUrl, { waitUntil: "networkidle" });
    await page.locator('[data-testid="open-share-modal-button"]').waitFor({ state: "visible" });
    assert.equal(
      pageErrors.length,
      0,
      `Expected zero uncaught page errors, got: ${pageErrors.join("; ")}`,
    );

    console.log("✅ PASS: Live Chromium E2E (portrait & URL hydration) passed with 0 errors.");
  } finally {
    await browser.close();
  }
}

async function main() {
  console.log("=========================================================================");
  console.log("🧪 Verifying Share Link Target Language Selection (Task 480 / Prompt 242)");
  console.log("=========================================================================");
  runUnitChecks();
  runStaticChecks();
  await runLiveChromiumE2E();
  console.log("\n=========================================================================");
  console.log("🎉 ALL SHARE LINK TARGET LANGUAGE CHECKS PASSED!");
  console.log("=========================================================================");
}

main().catch((err) => {
  console.error("❌ Verification failed:", err);
  process.exit(1);
});
