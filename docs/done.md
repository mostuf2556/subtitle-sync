# Done tasks

Completed historical archive summary: Tasks 1–488 (including Task 53:, Task 60:, Task 70:, Task 86:, Task 87:, Task 88:, and all prior feature/hotfix deliveries) archived prior to compact rollover.

### Task 489: Fix Per-Word Criteria Left Column Text Duplication (`Prompt 256 Item 1`)
- **Changes**:
  - Updated `subtitleTextForColumn` in `src/lib/subtitles.ts` to resolve language identity aliases via `subtitleLanguageIdentity` (`iw`/`he`, `pt-br`/`pt-BR`, etc.) when an exact track key is missing or empty.
  - Updated `src/components/shared/LearningGoalsFiltersPanel.tsx` so the left column of the per-language unfolded table (`Per-Language Max Words & Row Criteria`) displays only `rec.languageText` or a distinct uncalculated hatch indicator (`Not calculated`) rather than duplicating `rec.evaluatedText` / `rec.defaultLanguageText` from the right column.
  - Updated `src/components/shared/LearningGoalsFiltersPanel.stories.tsx` and `scripts/verify-learning-goals-unfold-eligible-records.ts`.
- **Verification**:
  - `npm run test:learning-goals-unfold-eligible-records` — PASS
  - `npm run test:learning-goals-criteria-statistics` — PASS
  - `npx tsx scripts/verify-learning-goals-word-and-sentence-filters.ts` — PASS
  - `./node_modules/.bin/tsc --noEmit` & ESLint on touched files — PASS (0 errors)

### Task 490: Fix Max Number of Words in a Sentence to 10 (`Prompt 256 Item 2`)
- **Changes**:
  - Updated `simpleAlign` and `getTextInWindow` in `src/utils/newSubtitlesParser.ts` to split target tracks at sentence boundaries and bound multi-segment joins by `maxWordsPerSentence` (10), aligned `ListeningGamePanel.tsx` `initialMaxWords = 10`, guarded `settings.maxWordsPerSentence` hydration in `src/routes/index.tsx`, and updated `scripts/verify-max-words-per-sentence.ts`.
- **Verification**:
  - `npm run test:max-words-per-sentence` — PASS
  - `npx tsx scripts/verify-learning-goals-word-and-sentence-filters.ts` — PASS
  - `npm run test:learning-goals-criteria-statistics` — PASS

### Task 491: Fix Auto-Scroll Subtitles on Web (`Prompt 256 Item 3`)
- **Changes**:
  - Updated `scrollPanelToTargetRow` in `src/routes/index.tsx` so residual focus on `#auto-scroll-toggle` or buttons/checkboxes in `#learning-goals-filters-panel` and settings does not permanently block auto-scroll (only active editable inputs/textareas/selects pause auto-scroll), aligned `disableScrolling`/`disableAutoFocus` sync with `autoFocus`, and resolved `rowEl.closest("table")?.querySelector("thead")` for accurate multi-table header offset.
  - Updated `src/components/user-mode/UserModeView.tsx` transcript auto-scroll effect to guard `scrollHeight <= clientHeight` and compute target offset via `getBoundingClientRect()` relative to `transcriptContainerRef` (`relative` container).
  - Expanded `scripts/verify-autoscroll-subtitles-stage.ts` with Step 3A.5 (residual focus on criteria buttons), Step 3A.6 (multiple-tables mode auto-scroll), and Step 3C (`UserModeView` transcript auto-scroll).
- **Verification**:
  - `npm run test:autoscroll-subtitles-stage` — PASS
  - `npm run test:subtitles-table-autoscroll-highlight` — PASS
  - `npm run test:settings-scrolling-and-autofocus` — PASS
  - `npm run test:single-vs-multiple-tables` — PASS
  - `npm run test:user-developer-mode` — PASS
  - `npm run test:same-components-parity-policy` — PASS
  - `npx tsc --noEmit` & `npm run lint` — PASS (0 errors)

### Task 492: Replace `"Translating..."` in Uncalculated Subtitles Table Cells (`Prompt 256 Item 4`)
- **Changes**:
  - Replaced the misleading `"Translating..."` text in `src/components/SubtitleRow.tsx` for empty/uncalculated cells (`isUncalculated`) with an accessible muted diagonal hatch color pattern (`repeating-linear-gradient` + `data-cell-status="uncalculated"` + `sr-only` `"Not calculated"` label) across single-table and multiple-tables modes and Beginner/Advanced parity.
  - Added `WithUncalculatedCells` story in `src/components/SubtitlesTablePanel.stories.tsx`.
  - Updated `scripts/verify-foreign-fetch-and-diagnostic-logs.ts`, created `scripts/verify-subtitles-uncalculated-cell-pattern.ts` (`test:subtitles-uncalculated-cell-pattern` in `package.json`, registered in `docs/files.md`), and synced app version `2.1.160` via `npm run sync-version`.
- **Verification**:
  - `npm run test:subtitles-uncalculated-cell-pattern` — PASS
  - `npm run test:single-vs-multiple-tables` — PASS
  - `npm run test:same-components-parity-policy` — PASS
  - `npm run check-version` (`v2.1.160`) — PASS
  - `npx tsc --noEmit` & `npm run lint` & ESLint — PASS (0 errors)
### Task 493: Add Language Goals Settings to User Mode (Parity with Developer Mode, `Prompt 257`)- **Changes**:  - Created `src/components/user-mode/UserModeLanguageGoalsPanel.tsx` and `src/components/user-mode/UserModeLanguageGoalsPanel.stories.tsx` reusing `LanguageRatioCompositionSelector`, `WordTranslationLanguageSelector`, and `LearningGoalsFiltersPanel` for 100% parity with Developer Mode.  - Updated `src/components/user-mode/UserModeView.tsx` to add a `Goals` header button (`data-testid="user-mode-open-goals-btn"`), a `Goals` sheet tab (`data-testid="user-mode-sheet-tab-goals"`), Escape-key closing, and wider desktop modal sizing while preserving zero overflow on `390x844` mobile portrait.  - Wired shared Developer Mode language-goals state and handlers (profiles, language ordering, ratios, speech rates, volumes, blacklist, sentence/word granularity, word pick strategy, word translation target, row criteria & filter/highlight mode) in `src/routes/index.tsx`.  - Updated `src/components/user-mode/UserModeView.stories.tsx`, `scripts/verify-user-developer-mode.ts`, `docs/files.md`, and bumped version to `2.1.161` via `npm run sync-version`.- **Verification**:  - `npm run test:user-developer-mode` — PASS (Desktop E2E, Mobile Portrait `390x844` Goals sheet, Storybook preview)  - `npm run test:row-criteria-moved-to-subtitles-table` — PASS  - `npm run test:same-components-parity-policy` — PASS  - `npm run check-version` (`v2.1.161`) — PASS  - `./node_modules/.bin/tsc --noEmit`, ESLint on touched files, `compile_applet`, and `lint_applet` — PASS (0 errors)

### Task 494: Announce Server vs Client Fetch via TTS (`Prompt 258 Item 1`)
- **Changes**:
  - Updated `src/utils/subtitleFetchAnnouncement.ts` with explicit `via server` vs `via client ...` wording and `getSubtitleFetchChannel()`.
  - Updated `src/routes/index.tsx` (`handleSaveTrackFromUrl`, `handleFetchTableUrl`, and YouTube API track fetch) so every fetch completion announces whether subtitles were fetched via server or via client.
  - Updated `scripts/verify-subtitle-fetch-tts-announcement.ts`.
- **Verification**: `npx tsx scripts/verify-subtitle-fetch-tts-announcement.ts` — PASS.

### Task 495: Startup Device TTS Detection, Alert Banner & Cold-Start Auto-Recovery (`Prompt 258 Item 2`)
- **Changes**:
  - Updated `android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt` with `initializeTextToSpeech(forceRestart)`, automatic bounded retry on `onInit` failure (up to 2 retries with backoff), `dispatchNativeTtsInitStatus()`, `retryTtsInitialization()`, `getTtsLastInitError()`, and fixed `speak()` so a non-null unready `TextToSpeech` instance re-initializes instead of stalling until app restart.
  - Declared bridge additions in `src/types.ts`.
  - Created `src/utils/ttsStartupDiagnostics.ts`, `src/components/TtsStartupStatusAlert.tsx`, and `src/components/TtsStartupStatusAlert.stories.tsx`.
  - Wired automatic startup TTS detection, `voiceschanged` & `onNativeTTSInitStatus` listeners, Web `speechSynthesis` warm-up, and `TtsStartupStatusAlert` in both User Mode and Developer Mode inside `src/routes/index.tsx`.
- **Verification**: `npx tsx scripts/verify-prompt-258-features.ts` — PASS.

### Task 496: User Mode Add/Remove Language & Comparison View (`Prompt 258 Item 3`)
- **Changes**:
  - Created `src/components/user-mode/UserModeComparisonView.tsx` and `src/components/user-mode/UserModeComparisonView.stories.tsx`.
  - Updated `src/components/user-mode/UserModeView.tsx` with Selected Languages chips (`×` remove), explicit `+ Add` / `Remove` buttons on catalog cards, and a `Compare` / `Single` toggle rendering `UserModeComparisonView`.
  - Fixed `handleToggleUserLearningLanguage` in `src/routes/index.tsx` so removing the active language falls back cleanly to the next remaining language.
- **Verification**: `npx tsx scripts/verify-prompt-258-features.ts` — PASS.

### Task 497: User Mode Future TTS-Play Queue with Played Signifiers (`Prompt 258 Item 4`)
- **Changes**:
  - Created `src/utils/ttsPlaybackQueue.ts` reusing the exact `isLanguageEligibleForTtsWithRole` rules and cross-referencing `ttsPlayHistory` and playback cursor.
  - Created `src/components/user-mode/UserModeTtsQueuePanel.tsx` and `src/components/user-mode/UserModeTtsQueuePanel.stories.tsx` with `All` / `Upcoming` / `Played` filters and clear status badges.
  - Added the `TTS Queue` tab to `src/components/user-mode/UserModeView.tsx` and wired shared settings from `src/routes/index.tsx`.
  - Bumped version to `2.1.162` via `npm run sync-version`.
- **Verification**: `npx tsx scripts/verify-prompt-258-features.ts`, `npx tsc --noEmit`, `compile_applet`, and `lint_applet` — PASS.

### Prompt 258 (2026-12-19)
```
1. after subtitles were fetched - it should also tts-play is it fetched via server or via client.

2. when app initiatialized - detect device's tts status and alert if there is an issue. it seems that the tts sometimes works only after running the app again - why is it? can u fix it ?

3. user mode - it lacks add/remove language and comparison view.

4. user mode -  show future tts-play records and signify which records already played
```

### Show comma counts for Hebrew (`he`/`iw`) and all default / auto-translated subtitles (2026-12-20)
- **Changes**:
  - `src/utils/subtitlePunctuationStats.ts`: Added `normalizePunctuationLangCode`, `getLangAliasCandidates`, and `findByLangAlias` for bidirectional `he` ↔ `iw` lookup and deduplication across `analyzeDefaultSubtitlesPunctuation` and `resolveKingOfComma`.
  - `src/utils/youtubeApiSubtitleTracks.ts`: Surfaced `hl` locale param (e.g., `hl=iw` when `lang=en` and `tlang` is absent) from `observedUrl` as an `auto-translation` entry.
  - `src/components/SwitchableDefaultSubtitlesBar.tsx`: Merged `detectedTracks` into `effectiveTracks`; deduplicated `uniqueLangs` by normalized `he`/`iw`; included YouTube API default/auto-translation entries in `allStatsLangs`; rendered comma counts on Default Subtitles buttons (including `,0` when loaded and `,—` when unfetched), on YouTube API Default & Auto-Translation buttons (`youtube-api-track-comma-count-*`), in the compact comparison row beside `King of Comma` (`default-subtitles-comma-comparison`), and in the expanded punctuation stats table.
  - `src/components/FetchedSubtitlesStagePanel.tsx`: Switched `statsMap` lookups to `findByLangAlias`.
  - `scripts/verify-king-of-comma-and-mother-tongue.ts`: Added regression checks for bidirectional `he` ↔ `iw` comma counting, zero-comma tracks, `hl=iw` auto-translation discovery, and API comma badge UI contracts.
- **Verification**:
  - `npm run test:king-of-comma-mother-tongue` — PASS
  - `npm run test:default-subtitles-comma-recommendation` — PASS
  - `compile_applet` — PASS
  - `lint_applet` — PASS (0 errors)


### Fix TTS-play skipping rows when Learning Goals are set (2026-12-24, v2.1.163)
- **Root causes fixed**:
  - Unspoken/excluded `baseLanguage` (or blacklisted/unspoken language) was auto-assigned as `primaryTtsLang` and used as the parent ratio gate in `isLanguageEligibleForTtsWithRole`, silently throttling spoken target languages (e.g., `en` 1:3 caused `he` 1:1 to play only every 3rd row).
  - `getEligibleLangs` evaluated per-language `maxWords` / `skipIncomplete` against `baseText` only without `subtitleTextForColumn` or `he`/`iw` alias resolution in `getEffectiveLanguageMaxWords` / `getEffectiveLanguageSkipIncomplete`.
  - `simpleAlign` stripped trailing commas on target cues when global `skipIncompleteSentences` was `false`, breaking per-language `languageSkipIncomplete` complete-sentence matching.
  - Aborted `preparePlayableLangsBeforePause` (seek/pause/disable) left rows permanently locked inside `handledTtsFirstSections` / `handledVideoFirstSections`.
- **Changes**:
  - `src/lib/playback-preferences.ts`: Added `resolveEffectivePrimaryTtsLang` and `he`/`iw` + case-insensitive lookup in `getEffectiveLanguageMaxWords` and `getEffectiveLanguageSkipIncomplete`.
  - `src/utils/newSubtitlesParser.ts`: Added optional `preserveTrailingComma` option to `splitCuesIntoSentences` and `simpleAlign`.
  - `src/routes/index.tsx`: Stopped overwriting `primaryTtsLangState` with `baseLanguage`; passed `preserveTrailingComma` when per-language `languageSkipIncomplete` is active; used `resolveEffectivePrimaryTtsLang` in `getEligibleLangs`, `speakRow`, and on-demand translation ahead; evaluated per-language criteria against `(subtitleTextForColumn(row, lang) || baseText)`; passed `blacklist` to `isLanguageEligibleForTtsWithRole` in `speakRow`; cleared `handled*` mark when pre-pause preparation is cancelled.
  - `src/utils/ttsPlaybackQueue.ts` & `src/components/SubtitleRow.tsx`: Aligned with `resolveEffectivePrimaryTtsLang` (and base-language exclusion + target-first criteria evaluation in queue).
  - `scripts/verify-learning-goals-tts-play-count.ts`: Added unit + live Chromium E2E regression tests.
- **Verification**:
  - `npx tsx scripts/verify-learning-goals-tts-play-count.ts` — PASS (including live Chromium E2E verifying rows 0, 1, 2 spoken and incomplete row 3 skipped).
  - `npm run test:primary-secondary-tts-ratio` — PASS.
  - `npx tsx scripts/verify-learning-goals-word-and-sentence-filters.ts` — PASS.
  - `npx tsx scripts/verify-tts-target-language-fallback.ts` — PASS.
  - `npx tsx scripts/verify-skip-empty-tts-pauses.ts` — PASS (including live Chromium E2E).
  - `npx tsx scripts/verify-tts-playback-coordination.ts` — PASS.
  - `compile_applet` & `lint_applet` — PASS (0 errors).


### Fix TTS-play requiring language remove/re-add and manual table row click (2026-12-24, v2.1.164)
- **Changes**:
  - `src/lib/tts-spoken-sync.ts`: Added `reconcileSpokenForBaseLanguage` (restores languages temporarily displaced by `baseLanguage` switches and stops permanently stripping blacklisted languages from `spoken`), `toggleSpokenLanguageList` & `hasSpokenLanguageEntry` (`he`/`iw`/`il` alias-safe), and `isSectionExhaustedAtRevision`.
  - `src/routes/index.tsx`: Fixed `processedDefaultFavsRef` mutation inside `setShown` updater before `setSpoken`; cleared `processedDefaultFavsRef`/`autoRemovedSpokenByBaseRef` on explicit removal; added revision-scoped `playedTtsRecordsRevision` + `ttsEligibilityRevisionRef` and per-row `onDemandTranslations` release (preserving `playedTtsLanguageRecords` so already-spoken languages never repeat); cleared stuck `handledTtsFirstSections`/`handledVideoFirstSections` when immediate TTS prep is aborted or `!busy.current`; switched `speakRow`, `prefetchRowTtsAudio`, `prefetchTtsServiceOnDemandAhead`, and Speak checkbox toggle to alias-safe `subtitleTextForColumn` / `handleToggleSpokenLanguage`.
  - `scripts/verify-tts-language-readd-and-row-skip.ts`: Added unit, static, and live Chromium E2E regression tests.
- **Verification**:
  - `npx tsx scripts/verify-tts-language-readd-and-row-skip.ts` — PASS (Pass 1: `['משפט ראשון בעברית.']`; Pass 2 after enabling `es` without remove/re-add or row click: `['Primera frase.', 'משפט שני בעברית.', 'Segunda frase.']`).
  - `npx tsx scripts/verify-learning-goals-tts-play-count.ts` — PASS (live Chromium E2E).
  - `npx tsx scripts/verify-exclude-default-subtitles-tts.ts` — PASS.
  - `npx tsx scripts/verify-tts-playback-coordination.ts` — PASS.
  - `npx tsx scripts/verify-skip-empty-tts-pauses.ts` — PASS (live Chromium E2E).
  - `npm run test:primary-secondary-tts-ratio` — PASS.

### Source-language sentence word count & explicit `word-or-sentence-lang` selector (2026-12-24, v2.1.165)
- **Task 1 — Calculate sentence word count from source language**:
  - `src/utils/newSubtitlesParser.ts`: Computed `baseWordCount` once per row in `isSubtitleRowMatchingCriteria` and reused it across default and per-language limits; updated `getEligibleLanguageRecords` to count `defaultLanguageText || languageText` (punctuation checks remain on evaluated text).
  - `src/utils/ttsPlaybackQueue.ts`: Computed `sourceWordCount` once per row outside the `uniqueSpoken` loop and evaluated `effMaxWords` against `sourceWordCount` (target fallback only when source text is empty).
  - `src/routes/index.tsx`: Imported `countWords`, computed `sourceWordCount` once per row outside `orderedLangs.filter` inside `getEligibleLangs`, and evaluated `langMaxWords` against it (target fallback only when source text is empty).
  - Updated word-count assertions in `scripts/verify-learning-goals-unfold-eligible-records.ts`, `scripts/verify-learning-goals-criteria-statistics.ts`, and `scripts/verify-learning-goals-tts-play-count.ts`.
- **Task 2 — Explicit `word-or-sentence-lang` selector on Learning Goals**:
  - `src/components/shared/WordOrSentenceLangSelect.tsx`: Renders `<select data-testid="word-or-sentence-lang">` showing the concrete effective language (`wordTranslationLang || baseLanguage || "en"`) with `source` / `override` badge and `Reset` button; selecting the active source language clears the override (`onChange("")`) so companion selectors remain aligned.
  - Mounted directly on Learning Goals in Advanced Mode (`stage-2-learning-goals-card` in `src/routes/index.tsx`), Beginner Mode (`src/components/beginner/PerLanguageTtsPreferences.tsx`), and User Mode (`src/components/user-mode/UserModeLanguageGoalsPanel.tsx`) while preserving existing `WordTranslationLanguageSelector` contracts and test IDs.
  - Added `scripts/verify-word-or-sentence-lang.ts`.
- **Verification**:
  - `npx tsx scripts/verify-learning-goals-unfold-eligible-records.ts` — PASS.
  - `npx tsx scripts/verify-learning-goals-criteria-statistics.ts` — PASS.
  - `npx tsx scripts/verify-learning-goals-word-and-sentence-filters.ts` — PASS.
  - `npx tsx scripts/verify-learning-goals-tts-play-count.ts` — PASS (Live E2E: `['שורה שנייה,', 'שורה שלישית?']`).
  - `npx tsx scripts/verify-word-or-sentence-lang.ts` — PASS (Advanced default `ru`, override sync to `fr`, direct source selection clear, Reset button, Beginner single DOM instance).
  - `npx tsx scripts/verify-word-translation-language-override.ts` — PASS (unit, static parity, Advanced & Beginner live E2E).
  - `npx tsx scripts/verify-tts-language-readd-and-row-skip.ts` — PASS.

### Clarify native-language label on `word-or-sentence-lang` selector (2026-12-24, v2.1.166)
- **Changes**:
  - `src/components/shared/WordOrSentenceLangSelect.tsx`: Replaced `"Word vs sentence language:"` with `"Your native language (for word mode):"` plus concise helper description (`"Your known language spoken before the translation when learning individual words instead of full sentences."`) and matching `aria-label` / `title`, while preserving `data-testid="word-or-sentence-lang"`.
  - `scripts/verify-word-or-sentence-lang.ts`: Added static and live DOM assertions checking the native-language label text and ensuring no jargon/test-id text leaks into the label.
- **Verification**:
  - `npx tsx scripts/verify-word-or-sentence-lang.ts` — PASS.

### Divide Developer Mode into All Menus & Filtered Menus (2026-12-24, v2.1.167)
- **Changes**:
  - `src/utils/developerMenuMode.ts`: Added `DeveloperMenuMode` (`"full" | "filtered"`), `resolveInitialDeveloperMenuMode`, and `saveDeveloperMenuMode` (persisted via `yt_dev_menu_mode_v1` and optional `?dev_menus=full|filtered`).
  - `src/components/developer/DeveloperMenuModeToggle.tsx`: Segmented toggle switching between **All Menus** (current menus unchanged, default) and **Filtered** (rarely used options folded behind unfold buttons).
  - `src/components/developer/UnfoldFilteredOptions.tsx` (+ `.stories.tsx`): Reusable `UnfoldFilteredOptions` wrapper and controlled `FilteredUnfoldButton` using CSS `hidden` so child state survives fold/unfold cycles and mode switches.
  - `src/routes/index.tsx`: Mounted `DeveloperMenuModeToggle` beside `SurfaceModeToggle`; in **Filtered** mode, tucked rarely used options behind one unfold button per area:
    - Header (`More menus`, 8 items: `top-tabs-nav`, `AccentPaletteSelector`, `Network`, `Actions`, `quick-loader`, `APK`, `Auto-Fetch`, `Log View`, `Perf Level`, `Storybook`).
    - Stage Stepper (`More stages`: `5 Sentence & Word Game`, `6 History`).
    - Settings (`Unfold filtered settings`, 6 items: `PerformanceModeSettingsPanel`, `OpenRouter AI Key & Models`, `Special Characters Removal`, `Parser`, `Fetched Subtitles Info & Statistics`, `Subtitle Fetch & Automation Settings`).
    - Learning Goals (`Unfold filtered goal options`, 2 items: `2. Blacklisted Languages`, `4. Default Source Language`).
  - `scripts/verify-developer-menu-modes.ts`: Unit and live Chromium E2E checks across both profiles, unfold/fold toggles, reload persistence, and state continuity.
- **Verification**:
  - `npx tsx scripts/verify-developer-menu-modes.ts` — PASS.
  - `npx tsx scripts/verify-user-developer-mode.ts` — PASS.

### Prompt 259 (2026-12-24, v2.1.168)
1. **Distinct coloring per accordion type**
   - Added `SETTINGS_ACCORDION_THEMES`, `LEARNING_GOAL_ACCORDION_THEMES`, and `resolveLearningGoalAccordionTheme` in `src/config/accordionThemes.ts`, and refined top-level `ACCORDION_THEMES` header/border contrast with `titleText`/`iconText`.
   - Bound distinct color themes in `src/components/AccordionSection.tsx`, `src/components/LearningGoalAccordion.tsx`, Settings sub-accordions in `src/routes/index.tsx`, and Settings sub-accordions in `src/components/beginner/tabs/BeginnerPreferencesTab.tsx`.
2. **Export localStorage settings excludes video-related info**
   - Added `VIDEO_RELATED_KEY_PREFIXES`, `VIDEO_RELATED_EXACT_KEYS`, `isVideoRelatedStorageKey`, and `isExportablePreferenceKey` in `src/utils/settingsBackupManager.ts` so exports (and imports) strictly exclude video library/history, cached subtitles, per-video settings, observed timedtext URLs, multi-instance state, and ephemeral caches.
   - Updated `src/components/SettingsBackupModal.tsx` export description copy.
3. **Duplicate, rename, select, and edit language goals profiles**
   - Added `duplicateRatioComposition` in `src/utils/ratioCompositionsManager.ts` supporting both built-in presets and custom profiles with collision-free `(Copy)` naming.
   - Added Duplicate button and full inline Edit Profile panel in shared `src/components/LanguageRatioCompositionSelector.tsx` (allowing editing name, ratios, speech rates, max words per sentence, skip incomplete sentences, playback order, pick word strategy, word translation language, and syncing from current app settings, with one-click Duplicate & Edit on presets).
   - Wired `handleDuplicateRatioComposition` across all `LanguageRatioCompositionSelector` instances in `src/routes/index.tsx` and `src/components/user-mode/UserModeLanguageGoalsPanel.tsx`.
- **Verification**:
  - `npm run sync-version` (v2.1.168 / code 20268) — PASS.
  - `npx tsx scripts/verify-accordion-colors.ts` — PASS.
  - `npx tsx scripts/verify-header-import-export-unredacted.ts` — PASS.
  - `npx tsx scripts/verify-learning-goals-profiles-crud.ts` — PASS.
  - `npx tsx scripts/verify-prompt-259-features.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).

### Prompt 260 (2026-12-24, v2.1.169)
- Added **User Preferences Auto-Save to `localStorage`** rule to `AGENTS.md`: all user preferences must auto-save immediately to `localStorage` on change (no manual Save button required) and restore on load across Developer, Beginner, and User modes via shared helpers, guarding for SSR/storage errors and keeping video-specific/cache data excluded from preference exports.
- Updated `## Last raw prompt` in `AGENTS.md` and recorded Prompt 260 in `prompt_history.md`.
- **Verification**:
  - `npm run sync-version` (v2.1.169 / code 20269) — PASS.
  - `npx tsx scripts/verify-agents-all.ts` — 23/24 PASS (Size Budget, Last Raw Prompt, Version Sync all PASS; 1 pre-existing unrelated failure in `verify-parallel-planning-mode.ts` checking an older entry in `prompt_history.md`).
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).

### Prompt 261 (2026-12-24, v2.1.170)
- Added dedicated app-private API key persistence across app installs:
  - `src/lib/android-local-storage.ts`: Added `API_KEY_STORAGE_KEYS`, `isApiKeyStorageKey`, `serializeApiKeysSnapshotJson` (supports `allowEmpty` so intentional key clears persist), `flushAndroidApiKeysBackup`, priority sorting for `yt_speak_api_token_v1` & `yt_provider_api_key_v1`, startup hydration from `readApiKeysBackup` prior to React mount, and immediate non-debounced flush on any API key mutation.
  - `src/types.ts`: Declared `saveApiKeysBackup` and `readApiKeysBackup` on `AndroidNativeShell`.
  - `android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt`: Added dedicated `PREFS_API_KEYS_BACKUP` (`yt_viewer_api_keys_backup`) + `filesDir/api_keys_backup.json` atomic private storage, synchronous `saveApiKeysBackup`/`readApiKeysBackup` `@JavascriptInterface` methods, and `stripApiKeysFromSnapshot` so raw API keys are never written to public Documents external storage or logs.
  - `update.apk.sh` & `install-apk.sh`: Back up and restore `files/api_keys_backup.json` across APK collision reinstalls using `umask 077` and guaranteed temp-file cleanup.
  - Updated `AGENTS.md` with cross-install API key persistence note and `Last raw prompt`.
- **Verification**:
  - `npm run sync-version` (v2.1.170 / code 20270) — PASS.
  - `npx tsx scripts/verify-android-localstorage-persistence.ts` — PASS.
  - `npx tsx scripts/verify-api-keys-persistence.ts` — PASS.
  - `npx tsx scripts/verify-header-import-export-unredacted.ts` — PASS.
  - `bash -n update.apk.sh && bash -n install-apk.sh` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 262 — Enlarge Floating Buttons After Single Click (Configurable Duration) (2026-12-24, v2.1.171)
- **Changes**:
  - `src/utils/floatingButtonPreferences.ts`: Added shared `localStorage`-backed auto-saved preference (`yt_floating_enlarge_duration_sec_v1`, default `5s`, clamped `0..30s`) and event bus (`yt:floating-enlarge-duration-changed`, `yt:floating-buttons-enlarge`).
  - `src/components/shared/FloatingButtonEnlargeSettingCard.tsx`: Shared settings control (number input + quick presets `Off`, `3s`, `5s`, `10s`, `15s`) with immediate `localStorage` auto-save and cross-mode sync.
  - `src/components/FloatingDraggablePauseButton.tsx`: Trigger enlargement on single click (non-drag), enlarge both `floating-pause-button` (`scale-[1.35]`, preserving `h-12 w-12 rounded-full`) and attached `floating-menu-toggle-btn` (`scale-125 -translate-y-2.5`) for the configured duration with timer reset/cleanup and `data-enlarged` / `data-enlarge-seconds` attributes.
  - `src/components/FloatingErrorButton.tsx`: Subscribed to synchronized enlargement events and triggered enlargement on single click (non-drag) with timer cleanup and `data-enlarged`.
  - `src/routes/index.tsx` & `src/components/beginner/tabs/BeginnerPreferencesTab.tsx`: Mounted shared `FloatingButtonEnlargeSettingCard` in both Advanced Mode Settings and Beginner Mode Global Features for parity.
  - `scripts/verify-floating-button-enlarge.ts`: Added automated unit + static parity verification.
- **Verification**:
  - `npm run sync-version` (v2.1.171 / code 20271) — PASS.
  - `npx tsx scripts/verify-floating-button-enlarge.ts` — PASS.
  - `npx tsx scripts/verify-single-icon-floating-button.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).
  - Note: `scripts/verify-floating-play-pause-toggle.ts` failed on a pre-existing unrelated assertion expecting `!isVideoPlaying ? <Play` instead of `!isPlaybackActive ? <Play`.


### Prompt 263 — Remove Header Accent Palette Selector & Theme Diverse Toggle (2026-12-24, v2.1.172)
- **Changes**:
  - `src/routes/index.tsx`: Removed `<AccentPaletteSelector />` wrapper block from the main header (CSS selector 1) and `#header-bg-diversity-toggle` button (CSS selector 2), removed now-unused `Palette` and `AccentPaletteSelector` component imports, dropped unused `setAccentPalette` / `setAccentBgOpacity` / `setBgDiversity` setters and `handleToggleBgDiversity` callback (preserving saved preference reads), and updated header `FilteredUnfoldButton` count from `8` to `7`.
- **Verification**:
  - `npm run sync-version` (v2.1.172 / code 20272) — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 264 — Remove Header Version Button (2026-12-24, v2.1.173)
- **Changes**:
  - `src/routes/index.tsx`: Removed `button#version-button` from the header, removed unused `setVersionDetailsSetting` import, `setShowVersionDetails` setter, and `handleToggleVersionDetails` callback (keeping `showVersionDetails` read-only for the footer).
- **Verification**:
  - `npm run sync-version` (v2.1.173 / code 20273) — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 265 — Move Debug, Export & Import Buttons to Top of Settings (2026-12-24, v2.1.174)
- **Changes**:
  - `src/routes/index.tsx`: Moved `button#header-debug-mode-toggle`, `button#header-export-settings-button`, and `button#header-import-settings-button` out of `<header>` into a compact always-visible bar (`data-testid="settings-top-actions-bar"`) at the very top of the Settings panel (`panelId === "playback"`), keeping all IDs, test IDs, and handlers intact.
- **Verification**:
  - `npm run sync-version` (v2.1.174 / code 20274) — PASS.
  - `npx tsx scripts/verify-top-menu-debug-toggle.ts` — PASS.
  - `npx tsx scripts/verify-header-import-export-unredacted.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 266 — Floating Settings Button Sized to 50% of Play Button (75% on Touch) (2026-12-24, v2.1.175)
- **Changes**:
  - `src/components/FloatingDraggablePauseButton.tsx`: Sized `floating-menu-toggle-btn` to `h-6 min-w-6` (`24px`, 50% of the `48px` play button) at rest with `SlidersHorizontal` at `h-3.5 w-3.5`, and enlarged it to `h-9 min-w-9` (`36px`, 75% of the `48px` play button) with `SlidersHorizontal` at `h-5 w-5` and `-translate-y-4` when touched/enlarged. Added `data-size-ratio` (`0.5` / `0.75`) and triggered enlargement on `onTouchStart` and `onClick`.
  - `scripts/verify-floating-button-enlarge.ts`: Added assertions for resting 50% / enlarged 75% sizing and icon scaling.
- **Verification**:
  - `npm run sync-version` (v2.1.175 / code 20275) — PASS.
  - `npx tsx scripts/verify-floating-button-enlarge.ts` — PASS.
  - `npx tsx scripts/verify-single-icon-floating-button.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 267 — Remove Visible Video ID & Commit Hash Spans from Header (2026-12-24, v2.1.176)
- **Changes**:
  - `src/routes/index.tsx`: Removed the visible `video {videoId}` span under the title row (CSS selector 1, keeping the `sr-only` span for accessibility) and the `#{APP_COMMIT_ID}` span inside the header version badge (CSS selector 2).
- **Verification**:
  - `npm run sync-version` (v2.1.176 / code 20276) — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 268 — Group Header Title & Description Together (2026-12-24, v2.1.177)
- **Changes**:
  - `src/routes/index.tsx`: Moved the `Parallel Subtitles` eyebrow label and version badge into their own compact top row and grouped `<h1 data-testid="top-screen-video-title">` and `<p data-testid="top-screen-video-description">` together directly inside a single vertical stack so they present cleanly as title and description.
- **Verification**:
  - `npm run sync-version` (v2.1.177 / code 20277) — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 269 — Default to Filtered Developer Menus & Show Fetch-Method Notifications (2026-12-24, v2.1.178)
- **Changes**:
  - Task 1 (`src/utils/developerMenuMode.ts`, `scripts/verify-developer-menu-modes.ts`): Changed default Developer Mode menu profile from `"full"` to `"filtered"` so rarely used menus start folded unless explicitly overridden by `?dev_menus=full` or saved preference.
  - Task 2 (`src/utils/subtitleFetchAnnouncement.ts`, `src/utils/subtitleNotificationManager.ts`, `src/components/SubtitleFetchToast.tsx`, `src/routes/index.tsx`): Added `formatSubtitleFetchMethodBadge`, extended `SubtitleFetchNotification` with `method`, derived `channel`, `cuesCount`, and `details`, rendered color-coded source badges (`Server`, `Client · Session`, `Client · Anon`, `Client · Direct`, `Client · Intercepted`, `Cache`, `Fixture`, `Manual`) and cue/mode details in `SubtitleFetchToast`, enabled `floating={true}` on the main app toast, and wired all subtitle fetch completion paths (even when TTS-on-fetch is disabled) to report how the fetch was made.
  - Added `scripts/verify-subtitle-fetch-notification-method.ts`.
- **Verification**:
  - `npm run sync-version` (v2.1.178 / code 20278) — PASS.
  - `npx tsx scripts/verify-developer-menu-modes.ts` (unit + live Chromium E2E) — PASS.
  - `npx tsx scripts/verify-subtitle-fetch-notification-method.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Prompt 270 — Simplify Approved Languages Accordion Label to "Language Targets" (2026-12-24, v2.1.179)
- **Changes**:
  - `src/routes/index.tsx`: Changed `learning-goal-accordion-approved-languages` title from `` `1. Language Targets & Approved Languages (${targetLanguages.length})` `` to `"Language Targets"`.
  - Synced `src/components/LearningGoalAccordion.stories.tsx`, `scripts/verify-language-goals-importance-order.ts`, and `scripts/verify-learning-goals-folded-accordions.ts`.
- **Verification**:
  - `npm run sync-version` (v2.1.179 / code 20279) — PASS.
  - `npx tsx scripts/verify-learning-goals-folded-accordions.ts` — PASS.
  - `npx tsx scripts/verify-language-goals-importance-order.ts` — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).

### Prompt 271 — Remove "Show More" Unfold Buttons from Stage Stepper & Learning Goals (2026-12-24, v2.1.180)
- **Changes**:
  - `src/routes/index.tsx`: Removed `dev-filtered-stage-menus` ("More stages") and `dev-filtered-learning-goals-menus` ("Unfold filtered goal options") `FilteredUnfoldButton` elements, deleted unused `devFilteredStagesExpanded` / `devFilteredGoalsExpanded` state and their setter calls in `handleDeveloperMenuModeChange`, and kept `stage-step-learning`, `stage-step-history`, `narration-blacklist`, and `default-source-lang` always visible.
  - `scripts/verify-developer-menu-modes.ts`: Updated Stage Stepper and Learning Goals assertions to confirm those items remain visible without unfold buttons.
- **Verification**:
  - `npm run sync-version` (v2.1.180 / code 20280) — PASS.
  - `npx tsx scripts/verify-developer-menu-modes.ts` (unit + live Chromium E2E, 0 page errors) — PASS.
  - `compile_applet` — PASS.
  - `lint_applet` — PASS (0 errors, 4 pre-existing warnings).


### Floating Pause/Play Button TTS-Play Sync (2026-12-25, v2.1.181)

- **Changes**:
  - `src/lib/tts-spoken-sync.ts`: Added `RecoverSpeakableTargetParams` and `recoverSpeakableTargetCode(...)` helper (alias-safe `he`/`iw` deduplication, skips `baseLanguage` and blacklisted codes, optional `hasTextForCode` check).
  - `src/routes/index.tsx`:
    - Reused `recoverSpeakableTargetCode` in `onTtsPlayEnabledChange` and `handlePlayVideo`.
    - Bumped `playbackSeekEpochRef` on both `pauseBothVideoAndTts` and `handlePlayVideo` before cancelling speech so stale async prep/speech promises cannot interfere.
    - In `handlePlayVideo`, synchronously set `activeTopTabRef.current = "viewer"` and `showWordBalloonLearningViewRef.current = false`, ensured `pauseMode` when `isTtsPlayEnabled`, bumped `ttsEligibilityRevisionRef` and cleared `handledTtsFirstSections` / `handledVideoFirstSections`, unlocked the active row's `playedTtsRecords` / `playedTtsRecordsRevision` (preserving `playedTtsLanguageRecords` so already-spoken languages do not repeat when a new language is enabled), and triggered `triggerImmediateCurrentRowTtsRef` with `{ ttsFirstOnly: true, resumeAfter: true, onNoImmediateTts: startVideoPlayback }`.
    - Updated `triggerImmediateCurrentRowTtsRef` to accept `onNoImmediateTts` and only mark non-empty section sets; expanded `ttsEligibilityRevisionRef` `useEffect` dependencies to track `rows`, `baseLanguage`, `primaryTtsLang`, `sectionOrder`, `ttsLanguageOrders`, `wordTranslationLang`, `zeroKnowledgeMap`, parser criteria, `isTtsPlayEnabled`, and `pauseMode`.
  - `scripts/verify-floating-play-tts-sync.ts`: Added unit, static, and live Chromium E2E test suite.
  - `scripts/verify-tts-language-readd-and-row-skip.ts` & `scripts/verify-learning-goals-tts-play-count.ts`: Passed `&dev_menus=full` in live E2E URLs so the header quick-loader button is visible under the default filtered Developer menu mode.
- **Verification**:
  - `npm run sync-version && npm run check-version` (v2.1.181) — PASS.
  - `npx tsx scripts/verify-floating-play-tts-sync.ts` (unit + static + live Chromium E2E) — PASS.
  - `npx tsx scripts/verify-tts-language-readd-and-row-skip.ts` (unit + static + live Chromium E2E) — PASS.
  - `npx tsx scripts/verify-learning-goals-tts-play-count.ts` (unit + static + live Chromium E2E) — PASS.


### Floating Pause/Play Pre-Flight: Updated Table, All-Language TTS Validation, and Feature Re-Enable (2026-12-25, v2.1.182)

- **Changes**:
  - `src/lib/tts-spoken-sync.ts`: Added `ValidateAllLanguagesTtsParams`, `ValidateAllLanguagesTtsResult`, and `validateAllLanguagesForTtsPlay(...)` (alias-safe classification across all candidate languages, recovering all ready speakable languages when `spoken` has none while preserving existing valid selections).
  - `src/routes/index.tsx`: Added `handleFloatingPlayVideo` and wired it to `<FloatingDraggablePauseButton onPlay={handleFloatingPlayVideo} />`:
    - Re-enables `isTtsPlayEnabled` (persisting `autoPlayTTS: true`), `pauseMode`, disables `audioTrackMode`, clears `isSetupPaused` / playback pause blockers, exits word-balloon view, unlocks TTS audio, and enables `enableOnDemandTranslation` if any valid target language lacks a fetched track.
    - Synchronously rebuilds `freshRows` (`simpleAlign` + `removeAngleBrackets` + `mergeOnDemandSubtitleRows`) into `st.current.rows`, adds loaded target/spoken tracks to `shown` if missing, and triggers background `fetchFavoriteLanguageSubtitles` for missing tracks (or all candidates when `tracks` is empty).
    - Validates TTS across all languages via `validateAllLanguagesForTtsPlay`, syncs `spoken` + `st.current.spoken`, triggers non-blocking `runStartupTtsCheck` (`retryNative` on Android when engine wasn't ready), logs `FLOATING_PLAY_ENSURED_TTS_READY`, and delegates to `handlePlayVideo()`.
  - `scripts/verify-floating-play-tts-sync.ts`: Added unit tests for `validateAllLanguagesForTtsPlay`, static checks for `handleFloatingPlayVideo`, and live Chromium E2E verifying `autoPlayTTS=false` and `audioTrackMode=true` are automatically recovered on floating Play click.
- **Verification**:
  - `npm run sync-version && npm run check-version` (v2.1.182) — PASS.
  - `npx tsx scripts/verify-floating-play-tts-sync.ts` (unit + static + live Chromium E2E) — PASS.
  - `npx tsx scripts/verify-floating-menu-third-option-tts-play.ts` — PASS.
  - `npx tsx scripts/verify-tts-language-readd-and-row-skip.ts` — PASS.
  - `npx tsx scripts/verify-learning-goals-tts-play-count.ts` — PASS.
