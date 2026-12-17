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
