# Current Sub-Task (Task 474 — Chapter 1)

- **Status**: Active
- **Task**: Allow Play/Stop the Listening Game via the Floating Button
  - Report Listening Game playback state (`isPlaying`, `list`, `current`, `total`) and register imperative `play`/`stop` controls from `ListeningGamePanel.tsx` -> `WordBalloonLearningView.tsx` -> `src/routes/index.tsx`.
  - Wire `FloatingDraggablePauseButton.tsx` so clicking the floating button while in Listening Game plays/stops the Listening Game cleanly (without forcing exit to YouTube video), and add `menu-option-listening-game` to the floating dropdown menu to launch & play or stop Listening Game from anywhere in both Beginner & Advanced modes.
  - Update `FloatingDraggablePauseButton.stories.tsx`, create `scripts/verify-floating-button-listening-game-play-stop.ts`, verify unit + live E2E + compile/lint, log in `docs/git.md`, archive in `docs/done.md`.
