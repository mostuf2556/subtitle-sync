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
