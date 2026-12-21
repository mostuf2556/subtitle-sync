import React, { useMemo, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Clock, Volume2, Play } from "lucide-react";
import type { Row } from "@/types";
import { RTL } from "@/lib/subtitles";
import {
  formatVideoTimestampSec,
  getTtsPlayHistorySnapshot,
  subscribeToTtsPlayHistory,
  type TtsPlayHistoryEntry,
} from "@/utils/ttsPlayHistory";
import { buildTtsPlaybackQueue } from "@/utils/ttsPlaybackQueue";

export interface UserModeTtsQueuePanelProps {
  rows: Row[];
  videoId: string;
  baseLanguage: string;
  spokenLanguages: string[];
  languageNames?: Record<string, string>;
  primaryTtsLang?: string;
  ttsRatios?: Record<string, number>;
  ttsBlacklist?: Record<string, boolean> | string[];
  maxWordsPerSentence?: number;
  skipIncompleteSentences?: boolean;
  languageMaxWords?: Record<string, number>;
  languageSkipIncomplete?: Record<string, boolean>;
  activeRowIndex: number;
  speakingRow: number;
  speakingLang: string | null;
  historyOverride?: readonly TtsPlayHistoryEntry[];
  onSeekSec: (seconds: number) => void;
  onSpeakText: (text: string, langCode: string) => void;
  className?: string;
}

type QueueFilter = "all" | "upcoming" | "played";

export const UserModeTtsQueuePanel: React.FC<UserModeTtsQueuePanelProps> = ({
  rows,
  videoId,
  baseLanguage,
  spokenLanguages,
  languageNames,
  primaryTtsLang,
  ttsRatios,
  ttsBlacklist,
  maxWordsPerSentence,
  skipIncompleteSentences,
  languageMaxWords,
  languageSkipIncomplete,
  activeRowIndex,
  speakingRow,
  speakingLang,
  historyOverride,
  onSeekSec,
  onSpeakText,
  className = "",
}) => {
  const storeHistory = useSyncExternalStore(
    subscribeToTtsPlayHistory,
    getTtsPlayHistorySnapshot,
    getTtsPlayHistorySnapshot,
  );
  const historyEntries = historyOverride ?? storeHistory;
  const [filter, setFilter] = useState<QueueFilter>("all");

  const { items, counts } = useMemo(
    () =>
      buildTtsPlaybackQueue({
        rows,
        videoId,
        baseLanguage,
        spokenLanguages,
        languageNames,
        primaryTtsLang,
        ttsRatios,
        ttsBlacklist,
        maxWordsPerSentence,
        skipIncompleteSentences,
        languageMaxWords,
        languageSkipIncomplete,
        activeRowIndex,
        speakingRow,
        speakingLang,
        historyEntries,
      }),
    [
      rows,
      videoId,
      baseLanguage,
      spokenLanguages,
      languageNames,
      primaryTtsLang,
      ttsRatios,
      ttsBlacklist,
      maxWordsPerSentence,
      skipIncompleteSentences,
      languageMaxWords,
      languageSkipIncomplete,
      activeRowIndex,
      speakingRow,
      speakingLang,
      historyEntries,
    ],
  );

  const visibleItems = useMemo(() => {
    if (filter === "upcoming") {
      return items.filter((item) => item.status === "upcoming" || item.status === "playing");
    }
    if (filter === "played") {
      return items.filter((item) => item.status === "played");
    }
    return items;
  }, [items, filter]);

  return (
    <div
      data-testid="user-mode-tts-queue-panel"
      className={`flex flex-col flex-1 min-h-0 ${className}`}
    >
      {/* Summary & Filter Controls */}
      <div className="px-4 py-2.5 border-b border-border/50 flex flex-wrap items-center justify-between gap-2 bg-muted/20">
        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          <span
            data-testid="user-mode-queue-played-count"
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 tabular-nums"
          >
            <CheckCircle2 className="h-3 w-3" />
            {counts.played} Played
          </span>
          <span
            data-testid="user-mode-queue-upcoming-count"
            className="inline-flex items-center gap-1 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300 px-1.5 py-0.5 tabular-nums"
          >
            <Clock className="h-3 w-3" />
            {counts.upcoming} Upcoming
          </span>
        </div>

        <div className="inline-flex rounded-lg bg-muted p-0.5 text-[11px] font-semibold">
          {(["all", "upcoming", "played"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              data-testid={`user-mode-queue-filter-${tab}`}
              onClick={() => setFilter(tab)}
              className={`rounded-md px-2 py-1 capitalize transition-colors ${
                filter === tab
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Queue Records List */}
      <div
        data-testid="user-mode-tts-queue-list"
        className="flex-1 overflow-y-auto divide-y divide-border/50 max-h-[420px] lg:max-h-none"
      >
        {visibleItems.length === 0 ? (
          <div
            data-testid="user-mode-tts-queue-empty"
            className="px-4 py-10 text-center text-xs text-muted-foreground"
          >
            {rows.length === 0
              ? "TTS-play queue will appear once subtitles are ready."
              : spokenLanguages.length === 0
                ? "Enable a language for voice playback to see scheduled TTS-play records."
                : filter === "played"
                  ? "No TTS-play records have played yet."
                  : "No upcoming TTS-play records remaining."}
          </div>
        ) : (
          visibleItems.map((item) => {
            const isPlayed = item.status === "played";
            const isPlaying = item.status === "playing";
            const isRtl = RTL.has(item.langCode);

            return (
              <div
                key={item.id}
                data-testid={`user-mode-queue-item-${item.rowIndex}-${item.langCode}`}
                data-queue-status={item.status}
                className={`px-4 py-3 flex items-start gap-3 transition-colors ${
                  isPlaying
                    ? "bg-primary/12 ring-1 ring-inset ring-primary/30"
                    : isPlayed
                      ? "bg-muted/20 opacity-80 hover:opacity-100"
                      : "hover:bg-muted/40"
                }`}
              >
                <div className="pt-0.5 shrink-0 flex flex-col items-center gap-1 w-11">
                  <button
                    type="button"
                    onClick={() => onSeekSec(item.startSec)}
                    title="Jump to this timestamp"
                    className={`text-[11px] font-mono tabular-nums hover:underline cursor-pointer ${
                      isPlaying
                        ? "text-primary font-bold"
                        : isPlayed
                          ? "text-muted-foreground"
                          : "text-foreground font-medium"
                    }`}
                  >
                    {formatVideoTimestampSec(item.startSec)}
                  </button>
                  {isPlaying ? (
                    <Volume2
                      className="h-3.5 w-3.5 text-primary animate-pulse"
                      aria-label="Playing now"
                    />
                  ) : isPlayed ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-emerald-500"
                      aria-label="Already played"
                    />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-sky-500" aria-label="Upcoming" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                      {item.langName}
                    </span>
                    <span
                      data-testid={`user-mode-queue-status-badge-${item.rowIndex}-${item.langCode}`}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isPlaying
                          ? "bg-primary/20 text-primary"
                          : isPlayed
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                      }`}
                    >
                      {isPlaying ? "Playing" : isPlayed ? "Played" : "Upcoming"}
                    </span>
                    {item.playedAt && (
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {new Date(item.playedAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    )}
                  </div>

                  <p
                    dir={isRtl ? "rtl" : "ltr"}
                    className={`text-xs leading-snug line-clamp-2 ${
                      isPlayed ? "text-muted-foreground" : "font-medium text-foreground"
                    }`}
                  >
                    {item.textToSpeak}
                  </p>
                  {item.baseText && item.baseText !== item.textToSpeak && (
                    <p
                      dir={RTL.has(baseLanguage) ? "rtl" : "ltr"}
                      className="text-[11px] text-muted-foreground leading-snug line-clamp-1"
                    >
                      {item.baseText}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                  <button
                    type="button"
                    aria-label={`Jump to ${formatVideoTimestampSec(item.startSec)}`}
                    onClick={() => onSeekSec(item.startSec)}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    title="Jump to timestamp"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Speak in ${item.langName}`}
                    onClick={() => onSpeakText(item.textToSpeak, item.langCode)}
                    className="p-1.5 rounded-lg text-primary hover:bg-primary/10 transition-colors"
                    title={isPlayed ? "Replay TTS" : "Play TTS now"}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
