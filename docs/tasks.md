# Active Tasks

## Prompt 236: Floating Button Listening Game Play/Stop & Words Only Default

### Task 474 (Chapter 1): Allow Play/Stop the Listening Game via the Floating Button
- [ ] **474.1**: Expose Listening Game playback state (`isPlaying`, `list`, `current`, `total`) and imperative `play`/`stop` controls from `ListeningGamePanel.tsx` through `WordBalloonLearningView.tsx` to `src/routes/index.tsx`.
- [ ] **474.2**: Add Listening Game play/stop support to `FloatingDraggablePauseButton.tsx` (both main floating circular button when Listening Game is active, and a `menu-option-listening-game` control in the floating dropdown menu across Beginner & Advanced modes).
- [ ] **474.3**: Add Storybook story coverage (`FloatingDraggablePauseButton.stories.tsx`), create `scripts/verify-floating-button-listening-game-play-stop.ts`, verify, compile/lint, log in `docs/git.md`, archive in `docs/done.md`.

### Task 475 (Chapter 2): Listening Game Default Option Words Only
- [ ] **475.1**: Default `ListeningGamePanel.tsx` `activeListFilter` (and `initialListFilter` prop) to `"words"` (`1. Words` only) so Listening Game opens on Words Only by default while keeping `2. Sentences` and `Both Lists` switchable.
- [ ] **475.2**: Update `ListeningGamePanel.stories.tsx`, add `scripts/verify-listening-game-words-only-default.ts`, verify live E2E across Beginner & Advanced modes, bump version `2.1.144`, sync, compile/lint, log in `docs/git.md`, archive in `docs/done.md`.
