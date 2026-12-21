import React, { useMemo } from "react";
import { Volume2 } from "lucide-react";
import type { Row } from "@/types";
import { RTL } from "@/lib/subtitles";

export interface UserModeComparisonLanguage {
  code: string;
  name: string;
}

export interface UserModeComparisonViewProps {
  rows: Row[];
  activeRowIndex: number;
  baseLanguage: string;
  baseLanguageName: string;
  comparisonLanguages: UserModeComparisonLanguage[];
  onSeekSec: (seconds: number) => void;
  onSpeakText: (text: string, langCode: string) => void;
  className?: string;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const floored = Math.floor(seconds);
  const mins = Math.floor(floored / 60);
  const secs = floored % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export const UserModeComparisonView: React.FC<UserModeComparisonViewProps> = ({
  rows,
  activeRowIndex,
  baseLanguage,
  baseLanguageName,
  comparisonLanguages,
  onSeekSec,
  onSpeakText,
  className = "",
}) => {
  const columns = useMemo<UserModeComparisonLanguage[]>(() => {
    const seen = new Set<string>();
    const list: UserModeComparisonLanguage[] = [];
    const baseEntry = { code: baseLanguage, name: baseLanguageName };
    list.push(baseEntry);
    seen.add(baseLanguage);
    for (const lang of comparisonLanguages) {
      if (!lang.code || seen.has(lang.code)) continue;
      seen.add(lang.code);
      list.push(lang);
    }
    return list;
  }, [baseLanguage, baseLanguageName, comparisonLanguages]);

  if (rows.length === 0) {
    return (
      <div
        data-testid="user-mode-comparison-empty"
        className={`rounded-2xl border border-dashed border-border bg-muted/20 p-6 text-center text-xs text-muted-foreground ${className}`}
      >
        Comparison view will appear once subtitles are loaded.
      </div>
    );
  }

  const uncalculatedCellPattern =
    "bg-[repeating-linear-gradient(-45deg,rgba(148,163,184,0.08),rgba(148,163,184,0.08)_6px,rgba(148,163,184,0.18)_6px,rgba(148,163,184,0.18)_12px)] dark:bg-[repeating-linear-gradient(-45deg,rgba(148,163,184,0.06),rgba(148,163,184,0.06)_6px,rgba(148,163,184,0.16)_6px,rgba(148,163,184,0.16)_12px)]";

  return (
    <div
      data-testid="user-mode-comparison-view"
      className={`rounded-2xl sm:rounded-3xl border border-border/70 bg-card shadow-xs overflow-hidden ${className}`}
    >
      <div className="px-4 py-3 border-b border-border/50 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Language Comparison</h2>
          <p className="text-[11px] text-muted-foreground">
            Side-by-side across {columns.length} {columns.length === 1 ? "language" : "languages"} ·
            Tap timestamp to jump or speaker to listen
          </p>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
          {rows.length} lines
        </span>
      </div>

      <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-xs">
          <thead className="sticky top-0 z-20 bg-muted/95 backdrop-blur-sm border-b border-border/70">
            <tr>
              <th className="sticky left-0 z-30 bg-muted/95 px-3 py-2.5 font-semibold text-muted-foreground w-20 min-w-[5rem]">
                Time
              </th>
              {columns.map((col, idx) => (
                <th
                  key={col.code}
                  data-testid={`user-mode-compare-col-${col.code}`}
                  className="px-3 py-2.5 font-semibold text-foreground min-w-[180px]"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="truncate">{col.name}</span>
                    {idx === 0 && (
                      <span className="rounded bg-primary/12 text-primary px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider shrink-0">
                        Base
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {rows.map((row, rowIdx) => {
              const isActive = rowIdx === activeRowIndex;
              return (
                <tr
                  key={`${row.start}-${rowIdx}`}
                  data-testid={`user-mode-compare-row-${rowIdx}`}
                  className={isActive ? "bg-primary/10" : "hover:bg-muted/30 transition-colors"}
                >
                  <td
                    className={`sticky left-0 z-10 px-3 py-2.5 align-top border-r border-border/40 ${
                      isActive ? "bg-primary/10" : "bg-card"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSeekSec(row.start / 1000)}
                      className={`font-mono text-[11px] tabular-nums hover:underline cursor-pointer ${
                        isActive ? "text-primary font-semibold" : "text-muted-foreground"
                      }`}
                    >
                      {formatClock(row.start / 1000)}
                    </button>
                  </td>
                  {columns.map((col) => {
                    const text = (row.texts?.[col.code] || "").trim();
                    const isUncalculated = text.length === 0;
                    const isRtl = RTL.has(col.code);
                    return (
                      <td
                        key={`${rowIdx}-${col.code}`}
                        dir={isRtl ? "rtl" : "ltr"}
                        data-cell-status={isUncalculated ? "uncalculated" : "calculated"}
                        className={`px-3 py-2.5 align-top border-r border-border/30 last:border-r-0 ${
                          isUncalculated ? uncalculatedCellPattern : ""
                        }`}
                      >
                        {isUncalculated ? (
                          <span className="sr-only">Not calculated</span>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`leading-snug break-words flex-1 ${
                                isActive ? "font-semibold text-foreground" : "text-foreground/90"
                              }`}
                            >
                              {text}
                            </span>
                            <button
                              type="button"
                              aria-label={`Listen in ${col.name}`}
                              data-testid={`user-mode-compare-speak-${rowIdx}-${col.code}`}
                              onClick={() => onSpeakText(text, col.code)}
                              className="p-1 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 shrink-0 transition-colors"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
