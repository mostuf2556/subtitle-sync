# Current Sub-Task

## Sub-task 481.2: Verify Web Refresh Target-Langs Persistence & Bump Version (`[IN PROGRESS]`)

- Create `scripts/verify-target-langs-refresh-persistence.ts` covering URL sync (`syncAppStateToUrl` with multi-language `targetLangs`), static persistence contracts, and live Chromium E2E across page reloads (manual target-lang selection, shared link with `subtitles_url` + multi `target_lang`, `subtitles_url` without `target_lang`, and `WebDemoUrlsInput` sample fixtures).
- Register `test:target-langs-refresh-persistence` and bump/sync version `2.1.150`.
- Run regression tests, `compile_applet`, and `lint_applet`, then archive Task 481 in `docs/done.md`.
