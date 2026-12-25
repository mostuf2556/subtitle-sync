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
