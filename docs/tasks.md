# Active Tasks

## Task 479: Allow Overriding Word Translation Language (Prompt 239)
- **Status**: In Progress
- **Goal**: Allow users to override the word translation language (currently defaulting to the subtitles source language `baseLanguage`) while preserving the subtitles source fallback by default, with full parity across Advanced Mode (`3. Sentence or Word` & Settings) and Beginner Mode (`Per-language TTS settings`), Learning Profiles persistence, Settings backup/restore, and TTS word/cue playback.
- **Sub-Tasks**:
  - **479.1**: Add persisted `wordTranslationLanguage` preference + change event + profile/backup schema support (`playback-preferences.ts`, `ratioCompositionsManager.ts`, `settingsBackupManager.ts`) and fallback-source support in `resolveZeroKnowledgeWordTranslation` (`zeroKnowledgeWordManager.ts`).
  - **479.2**: Build shared `WordTranslationLanguageSelector` UI component and wire parity controls + live playback (`speakRow` & `handleSpeakCue`) across `src/routes/index.tsx` (Learning Goals `3. Sentence or Word`, Settings `Zero Knowledge`, profiles) and `src/components/beginner/PerLanguageTtsPreferences.tsx`.
  - **479.3**: Bump version via `package.json` + `sync-version`, register files in `docs/files.md`, add and pass dedicated verification suite `scripts/verify-word-translation-language-override.ts` plus regressions, `compile_applet`, and `lint_applet`, log `docs/git.md`, and archive in `docs/done.md`.
