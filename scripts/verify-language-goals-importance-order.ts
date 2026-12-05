import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

console.log("=========================================================================");
console.log("🧪 Verifying Task 471 (Ch. 1): Language Goals Order of Importance");
console.log("   Order: 1. Language Targets -> 2. Blacklisted Languages -> 3. Language Ratios");
console.log("=========================================================================");

const root = process.cwd();
const indexTsx = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
const beginnerTabTsx = fs.readFileSync(
  path.join(root, "src/components/beginner/tabs/BeginnerPreferencesTab.tsx"),
  "utf8",
);
const beginnerFlowTsx = fs.readFileSync(
  path.join(root, "src/components/beginner/BeginnerFlowContainer.tsx"),
  "utf8",
);

// 1. Advanced Mode Stage 1 Learning Goals (#stage-2-learning-goals-card)
const cardStart = indexTsx.indexOf('id="stage-2-learning-goals-card"');
assert.ok(cardStart !== -1, "stage-2-learning-goals-card must exist in src/routes/index.tsx");

const advTargetsIdx = indexTsx.indexOf('id="approved-languages"', cardStart);
const advBlacklistIdx = indexTsx.indexOf('id="narration-blacklist"', cardStart);
const advRatiosIdx = indexTsx.indexOf('id="narration-ratios"', cardStart);
const advDefaultLangIdx = indexTsx.indexOf('id="default-source-lang"', cardStart);

assert.ok(advTargetsIdx > cardStart, "Advanced Mode must include id='approved-languages'");
assert.ok(
  advBlacklistIdx > advTargetsIdx,
  "Advanced Mode: Blacklisted Languages must come right after Language Targets",
);
assert.ok(
  advRatiosIdx > advBlacklistIdx,
  "Advanced Mode: Language Ratios must come right after Blacklisted Languages",
);
assert.ok(
  advDefaultLangIdx > advRatiosIdx,
  "Advanced Mode: Default Source Language must come after the 3 core importance groups",
);

assert.ok(
  indexTsx.includes(
    "title={`1. Language Targets & Approved Languages (${targetLanguages.length})`}",
  ),
  "Advanced Mode Language Targets title must reflect #1 priority",
);
assert.ok(
  indexTsx.includes("title={`2. Blacklisted Languages (${ttsBlacklist.length})`}"),
  "Advanced Mode Blacklisted Languages title must reflect #2 priority",
);
assert.ok(
  indexTsx.includes('title="3. Language Ratios & Narration"'),
  "Advanced Mode Language Ratios title must reflect #3 priority",
);
assert.ok(
  indexTsx.includes('id="stage-2-blacklisted-languages-container"') &&
    indexTsx.includes('data-testid="stage-2-ingredient-blacklist-section"'),
  "Advanced Mode must expose stage-2-blacklisted-languages-container",
);
console.log(
  "✅ PASS: Advanced Mode strictly orders Language Targets -> Blacklisted Languages -> Language Ratios.",
);

// 2. Beginner Mode Learning Goals (BeginnerPreferencesTab.tsx + BeginnerFlowContainer.tsx)
const begTargetsIdx = beginnerTabTsx.indexOf('id="beginner-favorite-languages"');
const begBlacklistIdx = beginnerTabTsx.indexOf('id="beginner-blacklisted-languages"');
const begRatiosIdx = beginnerTabTsx.indexOf('id="beginner-narration-ratios"');
const begDefaultLangIdx = beginnerTabTsx.indexOf('id="beginner-default-language"');

assert.ok(begTargetsIdx !== -1, "Beginner Mode must include id='beginner-favorite-languages'");
assert.ok(
  begBlacklistIdx > begTargetsIdx,
  "Beginner Mode: Blacklisted Languages must come right after Language Targets",
);
assert.ok(
  begRatiosIdx > begBlacklistIdx,
  "Beginner Mode: Language Ratios must come right after Blacklisted Languages",
);
assert.ok(
  begDefaultLangIdx > begRatiosIdx,
  "Beginner Mode: Default Language must come after the 3 core importance groups",
);

assert.ok(
  beginnerTabTsx.includes(
    "title={`1. Language Targets & Favorites (${(targetLanguages || []).length})`}",
  ),
  "Beginner Mode Language Targets title must reflect #1 priority",
);
assert.ok(
  beginnerTabTsx.includes("title={`2. Blacklisted Languages (${ttsBlacklist.length})`}"),
  "Beginner Mode Blacklisted Languages title must reflect #2 priority",
);
assert.ok(
  beginnerTabTsx.includes('title="3. Language Ratios & Narration"'),
  "Beginner Mode Language Ratios title must reflect #3 priority",
);
assert.ok(
  beginnerTabTsx.includes('data-testid="beginner-blacklisted-languages-container"'),
  "Beginner Mode must expose beginner-blacklisted-languages-container",
);

// Verify Beginner wiring of ttsBlacklist & onToggleTtsBlacklist
assert.ok(
  beginnerFlowTsx.includes("ttsBlacklist") && beginnerFlowTsx.includes("onToggleTtsBlacklist"),
  "BeginnerFlowContainer must forward ttsBlacklist & onToggleTtsBlacklist",
);
assert.ok(
  indexTsx.includes("ttsBlacklist={ttsBlacklist}") &&
    indexTsx.includes("onToggleTtsBlacklist={handleToggleTtsBlacklist}"),
  "src/routes/index.tsx must pass ttsBlacklist & handleToggleTtsBlacklist to BeginnerFlowContainer",
);
console.log(
  "✅ PASS: Beginner Mode achieves 100% parity with identical importance ordering and blacklist wiring.",
);

console.log("=========================================================================");
console.log("🎉 ALL CHECKS PASSED: Task 471 Language Goals Importance Order verified!");
console.log("=========================================================================");
