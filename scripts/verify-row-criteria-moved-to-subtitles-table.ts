import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

console.log("=========================================================================");
console.log("🧪 Verifying Task 472 (Ch. 2): Row Criteria Moved to Subtitles Table View");
console.log("=========================================================================");

const root = process.cwd();
const indexTsx = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
const beginnerFlowTsx = fs.readFileSync(
  path.join(root, "src/components/beginner/BeginnerFlowContainer.tsx"),
  "utf8",
);
const beginnerTabTsx = fs.readFileSync(
  path.join(root, "src/components/beginner/tabs/BeginnerPreferencesTab.tsx"),
  "utf8",
);
const subtitlesTableTsx = fs.readFileSync(
  path.join(root, "src/components/SubtitlesTablePanel.tsx"),
  "utf8",
);

// 1. Learning Goals must NOT duplicate Row Criteria settings
assert.ok(
  !indexTsx.includes('id="row-criteria"'),
  "Advanced Stage 1 Learning Goals must NOT contain id='row-criteria'",
);
assert.ok(
  !indexTsx.includes("<LearningGoalsFiltersPanel"),
  "src/routes/index.tsx must NOT render duplicate <LearningGoalsFiltersPanel> outside SubtitlesTablePanel",
);
assert.ok(
  !beginnerFlowTsx.includes("learningGoalsFiltersSlot"),
  "BeginnerFlowContainer must NOT carry duplicate learningGoalsFiltersSlot",
);
assert.ok(
  !beginnerTabTsx.includes('id="beginner-row-criteria"') &&
    !beginnerTabTsx.includes("<LearningGoalsFiltersPanel"),
  "BeginnerPreferencesTab must NOT duplicate row criteria or LearningGoalsFiltersPanel",
);
console.log(
  "✅ PASS: Duplicate Row Criteria settings cleanly removed from Learning Goals in both modes.",
);

// 2. SubtitlesTablePanel hosts Row Criteria (LearningGoalsFiltersPanel) for BOTH modes
assert.ok(
  subtitlesTableTsx.includes('id="subtitles-table-row-criteria-container"') &&
    subtitlesTableTsx.includes('data-testid="subtitles-table-row-criteria-container"'),
  "SubtitlesTablePanel must host #subtitles-table-row-criteria-container",
);
assert.ok(
  subtitlesTableTsx.includes("<LearningGoalsFiltersPanel"),
  "SubtitlesTablePanel must render <LearningGoalsFiltersPanel>",
);

const subTableMounts =
  indexTsx.match(
    /<SubtitlesTablePanel[\s\S]*?onResetAllLanguageCriteria=\{handleResetAllLanguageCriteria\}/g,
  ) || [];
assert.ok(
  subTableMounts.length >= 2,
  `Both Beginner and Advanced SubtitlesTablePanel mounts must wire criteria handlers (found ${subTableMounts.length})`,
);
console.log(
  "✅ PASS: SubtitlesTablePanel hosts Row Criteria & LearningGoalsFiltersPanel identically for both modes.",
);

console.log("=========================================================================");
console.log("🎉 ALL CHECKS PASSED: Task 472 Row Criteria in Subtitles Table verified!");
console.log("=========================================================================");
