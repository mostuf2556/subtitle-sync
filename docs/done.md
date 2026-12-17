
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
