import React from "react";

export type SpeechProgress = { lang: string; row: number; start: number; end: number } | null;

export interface HighlightedSubtitleProps {
  text: string;
  progress: Exclude<SpeechProgress, null> | null;
  isPronouncedHighlighted?: boolean;
}

export function HighlightedSubtitle({
  text,
  progress,
  isPronouncedHighlighted,
}: HighlightedSubtitleProps) {
  if (!progress) {
    if (isPronouncedHighlighted) {
      return (
        <span
          data-testid="pronounced-sentence-text"
          className="bg-primary/10 dark:bg-primary/20 px-1 py-0.5 rounded-sm"
        >
          {text}
        </span>
      );
    }
    return <>{text}</>;
  }
  const safeStart = Math.max(0, Math.min(text.length, progress.start));
  const safeEnd = Math.max(safeStart, Math.min(text.length, progress.end));
  if (safeEnd <= safeStart) {
    return <>{text}</>;
  }
  return (
    <>
      {text.slice(0, safeStart)}
      <mark className="rounded-sm bg-highlight px-0.5 text-highlight-foreground">
        {text.slice(safeStart, safeEnd)}
      </mark>
      {text.slice(safeEnd)}
    </>
  );
}
