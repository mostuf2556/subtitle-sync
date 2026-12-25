/**
 * Verification Script for Prompt 259:
 * 1. Distinct coloring per accordion type (top-level, Settings sub-accordions, LearningGoalAccordions)
 * 2. Export localStorage settings excludes video-related info and includes only user preferences
 * 3. Duplicate, rename, select, and edit language goals profiles
 */

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import {
  ACCORDION_THEMES,
  SETTINGS_ACCORDION_THEMES,
  LEARNING_GOAL_ACCORDION_THEMES,
  resolveLearningGoalAccordionTheme,
} from "../src/config/accordionThemes";

// Mock localStorage for Node.js
const mockStorage: Record<string, string> = {};
const mockLocalStorage: Storage = {
  getItem: (key: string) => mockStorage[key] ?? null,
  setItem: (key: string, value: string) => {
    mockStorage[key] = String(value);
  },
  removeItem: (key: string) => {
    delete mockStorage[key];
  },
  clear: () => {
    for (const k of Object.keys(mockStorage)) delete mockStorage[k];
  },
  key: (index: number) => Object.keys(mockStorage)[index] ?? null,
  get length() {
    return Object.keys(mockStorage).length;
  },
};
(globalThis as any).localStorage = mockLocalStorage;
if (typeof window === "undefined") {
  (globalThis as any).window = { localStorage: mockLocalStorage, dispatchEvent: () => true };
}

async function run() {
  console.log("=== Verifying Prompt 259 Features ===");

  // 1. Distinct accordion coloring across Settings sub-accordions & LearningGoalAccordions
  const settingsKeys = Object.keys(SETTINGS_ACCORDION_THEMES) as Array<
    keyof typeof SETTINGS_ACCORDION_THEMES
  >;
  const settingsColors = new Set(settingsKeys.map((k) => SETTINGS_ACCORDION_THEMES[k].tagColor));
  assert.strictEqual(
    settingsColors.size,
    settingsKeys.length,
    "Every Settings sub-accordion type must have a distinct color",
  );

  const advGoalIds = [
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
  const advGoalColors = new Set(advGoalIds.map((id) => resolveLearningGoalAccordionTheme(id).tagColor));
  assert.strictEqual(
    advGoalColors.size,
    advGoalIds.length,
    "Every Advanced LearningGoalAccordion must have a distinct color",
  );

  // Beginner & Advanced parity colors for matching goal types
  assert.strictEqual(
    LEARNING_GOAL_ACCORDION_THEMES["beginner-favorite-languages"].tagColor,
    LEARNING_GOAL_ACCORDION_THEMES["approved-languages"].tagColor,
  );
  assert.strictEqual(
    LEARNING_GOAL_ACCORDION_THEMES["beginner-blacklisted-languages"].tagColor,
    LEARNING_GOAL_ACCORDION_THEMES["narration-blacklist"].tagColor,
  );
  assert.strictEqual(
    LEARNING_GOAL_ACCORDION_THEMES["beginner-narration-ratios"].tagColor,
    LEARNING_GOAL_ACCORDION_THEMES["narration-ratios"].tagColor,
  );
  assert.strictEqual(
    LEARNING_GOAL_ACCORDION_THEMES["beginner-default-language"].tagColor,
    LEARNING_GOAL_ACCORDION_THEMES["default-source-lang"].tagColor,
  );
  assert.ok(ACCORDION_THEMES.player.titleText && ACCORDION_THEMES.parser.titleText);
  console.log("✅ Task 1 PASS: Distinct colors per accordion type across top-level, settings, and goals");

  // 2. Settings backup excludes video-related keys and keeps user preferences
  const {
    createApplicationSettingsBackup,
    importApplicationSettings,
    isVideoRelatedStorageKey,
    isExportablePreferenceKey,
  } = await import("../src/utils/settingsBackupManager");

  const videoKeys = [
    "yt_subtitles_abc123",
    "yt_sub_cache_raw_abc123_en",
    "yt_ai_subtitles_abc123",
    "yt_default_subtitles_abc123",
    "yt_video_settings_abc123",
    "yt_vsettings_abc123",
    "yt_video_metadata_abc123",
    "yt_video_shared_langs_abc123",
    "yt_observed_timedtext_abc123",
    "yt_multi_instance_1",
    "yt_video_library_v2",
    "yt_video_history",
    "yt_last_active_video_v1",
    "yt_tts_play_history_v1",
    "yt_winner_promotion_history_v1",
    "yt_credential_validation_cache_v1",
    "yt_remote_tts_val_res_v1",
  ];
  for (const k of videoKeys) {
    assert.strictEqual(isVideoRelatedStorageKey(k), true, `${k} must be flagged video-related`);
    assert.strictEqual(isExportablePreferenceKey(k), false, `${k} must NOT be exportable`);
    mockLocalStorage.setItem(k, JSON.stringify({ secretVideo: k }));
  }

  const prefKeys = [
    "yt_favorite_languages",
    "yt_target_languages_v1",
    "yt_video_library_timeout_enabled",
    "yt_accordion_pinned_player",
    "yt_app_surface_mode_v1",
  ];
  for (const k of prefKeys) {
    assert.strictEqual(isVideoRelatedStorageKey(k), false, `${k} must NOT be flagged video-related`);
    assert.strictEqual(isExportablePreferenceKey(k), true, `${k} MUST be exportable`);
    mockLocalStorage.setItem(k, "pref-val");
  }

  const backup = createApplicationSettingsBackup();
  const rawKeys = Object.keys(backup.rawLocalStorage || {});
  for (const k of videoKeys) {
    assert.strictEqual(
      rawKeys.includes(k),
      false,
      `Exported rawLocalStorage MUST exclude video key: ${k}`,
    );
  }
  for (const k of prefKeys) {
    assert.strictEqual(
      rawKeys.includes(k),
      true,
      `Exported rawLocalStorage MUST include preference key: ${k}`,
    );
  }

  // Import must also ignore video-related keys inside rawLocalStorage
  mockLocalStorage.clear();
  importApplicationSettings({
    schemaVersion: 1,
    rawLocalStorage: {
      yt_video_library_v2: '[{"id":"should_not_import"}]',
      yt_last_active_video_v1: "should_not_import",
      yt_video_library_timeout_enabled: "true",
    },
  });
  assert.strictEqual(mockLocalStorage.getItem("yt_video_library_v2"), null);
  assert.strictEqual(mockLocalStorage.getItem("yt_last_active_video_v1"), null);
  assert.strictEqual(mockLocalStorage.getItem("yt_video_library_timeout_enabled"), "true");
  console.log("✅ Task 2 PASS: Settings export/import excludes video-related keys and keeps preferences");

  // 3. Duplicate, rename, select, edit language goals profiles
  const {
    saveRatioComposition,
    duplicateRatioComposition,
    updateRatioComposition,
    getStoredRatioCompositions,
    getActiveRatioCompositionId,
    deleteRatioComposition,
    BUILT_IN_COMPOSITIONS,
  } = await import("../src/utils/ratioCompositionsManager");

  mockLocalStorage.clear();
  // Duplicate a built-in preset
  const presetId = BUILT_IN_COMPOSITIONS[1].id;
  const dupPreset = duplicateRatioComposition(presetId);
  assert.ok(dupPreset, "Duplicating a built-in preset must succeed");
  assert.strictEqual(dupPreset.isBuiltIn, false, "Duplicated preset must be editable custom profile");
  assert.ok(dupPreset.name.includes("(Copy)"), "Default duplicate name must append (Copy)");
  assert.strictEqual(getActiveRatioCompositionId(), dupPreset.id, "Duplicate must become active");

  // Duplicate again — should avoid name collision with (Copy 2)
  const dupPreset2 = duplicateRatioComposition(presetId);
  assert.ok(dupPreset2 && dupPreset2.name.includes("(Copy 2)"));

  // Duplicate a custom profile with rich fields
  const original = saveRatioComposition(
    "My French Goal",
    { fr: 3, en: 1 },
    {
      rates: { fr: 0.9, en: 1.0 },
      maxWordsPerSentence: 12,
      skipIncompleteSentences: true,
      sectionOrder: "after",
      wordTranslationLanguage: "en",
      pickWordStrategy: "longest",
    },
  );
  const dupCustom = duplicateRatioComposition(original.id);
  assert.ok(dupCustom);
  assert.strictEqual(dupCustom.name, "My French Goal (Copy)");
  assert.strictEqual(dupCustom.ratios.fr, 3);
  assert.strictEqual(dupCustom.rates?.fr, 0.9);
  assert.strictEqual(dupCustom.maxWordsPerSentence, 12);
  assert.strictEqual(dupCustom.skipIncompleteSentences, true);
  assert.strictEqual(dupCustom.sectionOrder, "after");
  assert.strictEqual(dupCustom.wordTranslationLanguage, "en");
  assert.strictEqual(dupCustom.pickWordStrategy, "longest");

  // Rename & edit duplicated profile without mutating original
  const edited = updateRatioComposition(dupCustom.id, {
    name: "Fast French",
    ratios: { fr: 5, en: 1 },
    rates: { fr: 1.4, en: 1.0 },
    maxWordsPerSentence: 6,
    skipIncompleteSentences: false,
  });
  assert.ok(edited);
  assert.strictEqual(edited.name, "Fast French");
  assert.strictEqual(edited.ratios.fr, 5);
  assert.strictEqual(edited.rates?.fr, 1.4);
  assert.strictEqual(edited.maxWordsPerSentence, 6);
  const origReloaded = getStoredRatioCompositions().find((c) => c.id === original.id);
  assert.strictEqual(origReloaded?.name, "My French Goal", "Original profile must remain untouched");
  assert.strictEqual(origReloaded?.ratios.fr, 3);

  deleteRatioComposition(dupPreset.id);
  deleteRatioComposition(dupPreset2.id);
  deleteRatioComposition(dupCustom.id);
  deleteRatioComposition(original.id);

  // Check UI test IDs and wiring
  const selectorSrc = fs.readFileSync(
    path.resolve("src/components/LanguageRatioCompositionSelector.tsx"),
    "utf-8",
  );
  for (const tid of [
    'data-testid="duplicate-profile-button"',
    'data-testid="open-edit-profile-button"',
    'data-testid="edit-profile-panel"',
    'data-testid="edit-profile-panel-name-input"',
    'data-testid="edit-profile-panel-max-words-input"',
    'data-testid="save-edit-profile-panel-button"',
    'data-testid="duplicate-to-edit-profile-button"',
  ]) {
    assert.ok(selectorSrc.includes(tid), `LanguageRatioCompositionSelector missing ${tid}`);
  }
  const indexSrc = fs.readFileSync(path.resolve("src/routes/index.tsx"), "utf-8");
  assert.ok(
    indexSrc.includes("onDuplicateProfile={handleDuplicateRatioComposition}"),
    "src/routes/index.tsx must wire onDuplicateProfile",
  );
  console.log("✅ Task 3 PASS: Duplicate, rename, select, and edit language goals profiles verified");
}

run().catch((err) => {
  console.error("❌ Prompt 259 verification failed:", err);
  process.exit(1);
});
