# Current Sub-Task

## Active: Task 491 (Prompt 256 Item 3) — Fix Auto-Scroll Subtitles on Web
- Status: `[IN PROGRESS]`
- Goal:
  1. Fix Developer Mode (`src/routes/index.tsx` Advanced & Beginner) web auto-scroll so residual focus on `#auto-scroll-toggle` or non-text controls in settings / criteria panels does not permanently block auto-scroll after cooldown, and verify single/multiple table display auto-scroll.
  2. Fix `UserModeView.tsx` transcript auto-scroll to compute offsets relative to `transcriptContainerRef` (`getBoundingClientRect()`) instead of `offsetTop` against an unpositioned ancestor.
  3. Verify existing + regression auto-scroll Playwright tests across Developer (Advanced & Beginner) and User modes.
