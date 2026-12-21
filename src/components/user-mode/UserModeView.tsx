import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Languages,
  Search,
  Sun,
  Moon,
  X,
  Check,
  Film,
  Sparkles,
  ChevronRight,
  Target,
  Plus,
  Columns2,
  ListMusic,
} from "lucide-react";
import type { LibraryVideoItem, Row } from "@/types";
import type { SpeechProgress } from "@/components/HighlightedSubtitle";
import { RTL } from "@/lib/subtitles";
import { doesSpeechProgressMatchLang } from "@/utils/ttsSpeechProgress";
import { parseVideoId } from "@/lib/native-captions";
import type { AppSurfaceMode } from "@/utils/surfaceMode";
import { SurfaceModeToggle } from "./SurfaceModeToggle";
import {
  UserModeLanguageGoalsPanel,
  type UserModeLanguageGoalsProps,
} from "./UserModeLanguageGoalsPanel";
import { UserModeComparisonView } from "./UserModeComparisonView";
import { UserModeTtsQueuePanel, type UserModeTtsQueuePanelProps } from "./UserModeTtsQueuePanel";

export interface UserModeLanguageOption {
  code: string;
  name: string;
}

export interface UserModeViewProps {
  surfaceMode: AppSurfaceMode;
  onSurfaceModeChange: (nextMode: AppSurfaceMode) => void;
  videoId: string;
  videoTitle: string;
  videoAuthor?: string;
  playerSlot: React.ReactNode;
  isVideoPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  onTogglePlay: () => void;
  onSeekSec: (seconds: number) => void;
  onPrevSentence: () => void;
  onNextSentence: () => void;
  onReplaySentence: () => void;
  rows: Row[];
  activeRowIndex: number;
  baseLanguage: string;
  baseLanguageName: string;
  activeTargetLanguage: string;
  activeTargetLanguageName: string;
  availableTargetLanguages: UserModeLanguageOption[];
  allLanguageCatalog: UserModeLanguageOption[];
  selectedTargetLanguages: string[];
  onSelectActiveTargetLanguage: (langCode: string) => void;
  onToggleLearningLanguage: (langCode: string) => void;
  speechProgress: SpeechProgress;
  speakingLang: string | null;
  speakingRow: number;
  isTtsPlayEnabled: boolean;
  onToggleTtsPlay: () => void;
  activeTtsRate: number;
  onCycleTtsRate: (langCode: string) => void;
  onSpeakText: (text: string, langCode: string) => void;
  libraryVideos: LibraryVideoItem[];
  onSelectVideo: (newId: string, customUrl?: string) => void;
  onLoadDemoSubtitles?: () => void;
  theme: "light" | "dark" | "dark-blue";
  onToggleTheme: () => void;
  languageGoals?: UserModeLanguageGoalsProps;
  ttsStatusAlert?: React.ReactNode;
  ttsQueue?: Pick<
    UserModeTtsQueuePanelProps,
    | "spokenLanguages"
    | "primaryTtsLang"
    | "ttsRatios"
    | "ttsBlacklist"
    | "maxWordsPerSentence"
    | "skipIncompleteSentences"
    | "languageMaxWords"
    | "languageSkipIncomplete"
    | "historyOverride"
  >;
}

interface WordSlice {
  word: string;
  start: number;
  end: number;
  index: number;
}

function tokenizeSentenceWords(text: string): WordSlice[] {
  if (!text) return [];
  const words: WordSlice[] = [];
  const pattern = /\S+/g;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text)) !== null) {
    words.push({
      word: match[0],
      start: match.index,
      end: match.index + match[0].length,
      index,
    });
    index += 1;
  }
  return words;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const floored = Math.floor(seconds);
  const mins = Math.floor(floored / 60);
  const secs = floored % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

interface InteractiveSyncedSentenceProps {
  text: string;
  langCode: string;
  isRtl: boolean;
  progress: Exclude<SpeechProgress, null> | null;
  isSecondary?: boolean;
  onSpeakWord: (word: string, langCode: string) => void;
}

const InteractiveSyncedSentence: React.FC<InteractiveSyncedSentenceProps> = ({
  text,
  langCode,
  isRtl,
  progress,
  isSecondary = false,
  onSpeakWord,
}) => {
  const words = useMemo(() => tokenizeSentenceWords(text), [text]);

  if (!text.trim()) {
    return (
      <span className="text-sm text-muted-foreground italic">
        No translation available for this line yet
      </span>
    );
  }

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`flex flex-wrap gap-x-1.5 gap-y-1 leading-relaxed ${
        isRtl ? "text-right" : "text-left"
      } ${
        isSecondary
          ? "text-lg sm:text-xl font-medium text-primary"
          : "text-base sm:text-lg font-semibold text-foreground"
      }`}
    >
      {words.map((slice) => {
        const isHighlighted =
          Boolean(progress) &&
          progress !== null &&
          slice.end > progress.start &&
          slice.start < progress.end;

        return (
          <button
            key={`${slice.index}-${slice.start}`}
            type="button"
            onClick={() => onSpeakWord(slice.word, langCode)}
            title={`Listen to "${slice.word}"`}
            className={`rounded-md px-1 py-0.5 transition-colors cursor-pointer select-text ${
              isHighlighted
                ? "bg-highlight text-highlight-foreground shadow-2xs ring-1 ring-primary/30"
                : "hover:bg-primary/10 active:bg-primary/20"
            }`}
          >
            {slice.word}
          </button>
        );
      })}
    </div>
  );
};

export const UserModeView: React.FC<UserModeViewProps> = ({
  surfaceMode,
  onSurfaceModeChange,
  videoId,
  videoTitle,
  videoAuthor,
  playerSlot,
  isVideoPlaying,
  currentTimeSec,
  durationSec,
  onTogglePlay,
  onSeekSec,
  onPrevSentence,
  onNextSentence,
  onReplaySentence,
  rows,
  activeRowIndex,
  baseLanguage,
  baseLanguageName,
  activeTargetLanguage,
  activeTargetLanguageName,
  availableTargetLanguages,
  allLanguageCatalog,
  selectedTargetLanguages,
  onSelectActiveTargetLanguage,
  onToggleLearningLanguage,
  speechProgress,
  speakingLang,
  speakingRow,
  isTtsPlayEnabled,
  onToggleTtsPlay,
  activeTtsRate,
  onCycleTtsRate,
  onSpeakText,
  libraryVideos,
  onSelectVideo,
  onLoadDemoSubtitles,
  theme,
  onToggleTheme,
  languageGoals,
  ttsStatusAlert,
  ttsQueue,
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<"videos" | "languages" | "goals">("videos");
  const [subtitleViewMode, setSubtitleViewMode] = useState<"single" | "compare">("single");
  const [asideTab, setAsideTab] = useState<"transcript" | "queue">("transcript");
  const [urlDraft, setUrlDraft] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);
  const [transcriptQuery, setTranscriptQuery] = useState("");
  const [langSearch, setLangSearch] = useState("");
  const transcriptContainerRef = useRef<HTMLDivElement>(null);

  const comparisonLanguages = useMemo<UserModeLanguageOption[]>(() => {
    const byCode = new Map<string, string>();
    for (const item of allLanguageCatalog) byCode.set(item.code, item.name);
    for (const item of availableTargetLanguages) byCode.set(item.code, item.name);
    const orderedCodes = Array.from(
      new Set([
        ...selectedTargetLanguages,
        ...(activeTargetLanguage ? [activeTargetLanguage] : []),
      ]),
    ).filter((code) => code && code !== baseLanguage);
    return orderedCodes.map((code) => ({
      code,
      name: byCode.get(code) || code,
    }));
  }, [
    allLanguageCatalog,
    availableTargetLanguages,
    selectedTargetLanguages,
    activeTargetLanguage,
    baseLanguage,
  ]);

  const languageNamesMap = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = { [baseLanguage]: baseLanguageName };
    for (const item of allLanguageCatalog) map[item.code] = item.name;
    for (const item of availableTargetLanguages) map[item.code] = item.name;
    return map;
  }, [allLanguageCatalog, availableTargetLanguages, baseLanguage, baseLanguageName]);

  const focusedRowIndex =
    speakingRow >= 0 && speakingRow < rows.length
      ? speakingRow
      : activeRowIndex >= 0 && activeRowIndex < rows.length
        ? activeRowIndex
        : rows.length > 0
          ? 0
          : -1;

  const focusedRow = focusedRowIndex >= 0 ? rows[focusedRowIndex] : undefined;
  const primaryText =
    (focusedRow?.texts?.[baseLanguage] ?? (focusedRow ? Object.values(focusedRow.texts)[0] : "")) ||
    "";
  const translatedText = focusedRow?.texts?.[activeTargetLanguage] ?? "";

  const activeProgressBase =
    speechProgress &&
    focusedRowIndex >= 0 &&
    speechProgress.row === focusedRowIndex &&
    doesSpeechProgressMatchLang(speechProgress.lang, baseLanguage)
      ? speechProgress
      : null;

  const activeProgressTarget =
    speechProgress &&
    focusedRowIndex >= 0 &&
    speechProgress.row === focusedRowIndex &&
    doesSpeechProgressMatchLang(speechProgress.lang, activeTargetLanguage)
      ? speechProgress
      : null;

  const filteredTranscriptRows = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    const mapped = rows.map((row, idx) => ({ row, idx }));
    if (!q) return mapped;
    return mapped.filter(({ row }) => {
      const base = (row.texts?.[baseLanguage] || "").toLowerCase();
      const target = (row.texts?.[activeTargetLanguage] || "").toLowerCase();
      return base.includes(q) || target.includes(q);
    });
  }, [rows, transcriptQuery, baseLanguage, activeTargetLanguage]);

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    const sorted = [...allLanguageCatalog].sort((a, b) => {
      const aSelected = selectedTargetLanguages.includes(a.code) ? 0 : 1;
      const bSelected = selectedTargetLanguages.includes(b.code) ? 0 : 1;
      if (aSelected !== bSelected) return aSelected - bSelected;
      return a.name.localeCompare(b.name);
    });
    if (!q) return sorted;
    return sorted.filter(
      (item) => item.name.toLowerCase().includes(q) || item.code.toLowerCase().includes(q),
    );
  }, [allLanguageCatalog, langSearch, selectedTargetLanguages]);

  useEffect(() => {
    if (focusedRowIndex < 0 || !transcriptContainerRef.current) return;
    const container = transcriptContainerRef.current;
    if (container.scrollHeight <= container.clientHeight) return;
    const activeEl = container.querySelector<HTMLElement>(
      `[data-user-transcript-row="${focusedRowIndex}"]`,
    );
    if (!activeEl) return;
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const desiredTop = (container.clientHeight - activeRect.height) / 2;
    const delta = activeRect.top - containerRect.top - desiredTop;
    container.scrollTo({
      top: Math.max(0, container.scrollTop + delta),
      behavior: "smooth",
    });
  }, [focusedRowIndex]);

  useEffect(() => {
    if (!sheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sheetOpen]);

  const handleWatchSubmitted = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseVideoId(urlDraft.trim());
    if (!parsed) {
      setUrlError("Paste a valid YouTube link or 11-character video ID.");
      return;
    }
    setUrlError(null);
    onSelectVideo(parsed, urlDraft.trim());
    setUrlDraft("");
    setSheetOpen(false);
  };

  const timelineMax =
    durationSec > 0
      ? durationSec
      : rows.length > 0
        ? Math.max(1, Math.ceil((rows[rows.length - 1]?.end || 60000) / 1000))
        : 100;
  const clampedCurrent = Math.min(timelineMax, Math.max(0, currentTimeSec));
  const isSpeaking = Boolean(speakingLang);

  return (
    <div
      data-testid="user-mode-shell"
      className="min-h-screen w-full bg-background text-foreground flex flex-col"
    >
      {/* Thin App-Store Style Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/90 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-xs shrink-0"
              aria-hidden="true"
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1
                data-testid="user-mode-video-title"
                className="text-sm sm:text-base font-semibold tracking-tight truncate"
                title={videoTitle}
              >
                {videoTitle || "Subtitle Sync"}
              </h1>
              <p className="text-[11px] text-muted-foreground truncate">
                {baseLanguageName} → {activeTargetLanguageName}
                {rows.length > 0 ? ` · ${rows.length} lines` : ""}
                {videoAuthor ? ` · ${videoAuthor}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="user-mode-open-library-btn"
              onClick={() => {
                setSheetTab("videos");
                setSheetOpen(true);
              }}
              aria-label="Videos"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-card hover:bg-muted px-2 sm:px-3 min-h-[38px] min-w-[38px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              title="Browse videos & learning languages"
            >
              <Film className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Videos</span>
            </button>

            <button
              type="button"
              data-testid="user-mode-open-languages-btn"
              onClick={() => {
                setSheetTab("languages");
                setSheetOpen(true);
              }}
              aria-label="Languages"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-card hover:bg-muted px-2 sm:px-3 min-h-[38px] min-w-[38px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              title="Choose translation language"
            >
              <Languages className="h-3.5 w-3.5 text-primary" />
              <span className="hidden md:inline">{activeTargetLanguageName}</span>
            </button>

            {languageGoals && (
              <button
                type="button"
                data-testid="user-mode-open-goals-btn"
                onClick={() => {
                  setSheetTab("goals");
                  setSheetOpen(true);
                }}
                aria-label="Language Goals"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-card hover:bg-muted px-2 sm:px-3 min-h-[38px] min-w-[38px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                title="Language Goals: profiles, ratios, speed, volume & sentence filters"
              >
                <Target className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline">Goals</span>
              </button>
            )}

            <button
              type="button"
              data-testid="user-mode-theme-btn"
              onClick={onToggleTheme}
              aria-label={`Switch theme (current: ${theme})`}
              title="Switch light / dark theme"
              className="inline-flex items-center justify-center rounded-xl border border-border/70 bg-card hover:bg-muted min-h-[38px] min-w-[38px] shrink-0 transition-colors"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4 text-foreground" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>

            <SurfaceModeToggle mode={surfaceMode} onChange={onSurfaceModeChange} compact={true} />
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {ttsStatusAlert}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* Primary Player & Live Bilingual Subtitle Card */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3.5 sm:gap-4 min-w-0">
            {/* Video Player Frame */}
            <section className="rounded-2xl sm:rounded-3xl overflow-hidden bg-black shadow-lg ring-1 ring-border/50">
              <div className="relative aspect-video w-full bg-black">
                {playerSlot}
                {!isVideoPlaying && !isSpeaking && (
                  <button
                    type="button"
                    aria-label="Play video"
                    onClick={onTogglePlay}
                    className="absolute inset-0 m-auto h-16 w-16 rounded-full bg-black/60 hover:bg-black/75 text-white backdrop-blur-md border border-white/25 flex items-center justify-center shadow-2xl transition-transform active:scale-95 hover:scale-105"
                  >
                    <Play className="h-7 w-7 fill-current ml-0.5" />
                  </button>
                )}
              </div>

              {/* Minimal Scrubber Bar */}
              <div className="bg-card/95 border-t border-border/50 px-3.5 py-2 flex items-center gap-3">
                <span className="text-[11px] font-medium tabular-nums text-muted-foreground w-10 text-right shrink-0">
                  {formatClock(clampedCurrent)}
                </span>
                <input
                  type="range"
                  aria-label="Video playback timeline"
                  data-testid="user-mode-timeline-scrubber"
                  min={0}
                  max={timelineMax}
                  step={0.5}
                  value={clampedCurrent}
                  onChange={(e) => onSeekSec(Number(e.target.value))}
                  className="flex-1 h-1.5 accent-primary cursor-pointer rounded-lg"
                />
                <span className="text-[11px] font-medium tabular-nums text-muted-foreground w-10 shrink-0">
                  {formatClock(timelineMax)}
                </span>
              </div>
            </section>

            {/* Active Bilingual Subtitle Spotlight */}
            <section
              data-testid="user-mode-subtitle-card"
              className="rounded-2xl sm:rounded-3xl border border-border/70 bg-card p-4 sm:p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-border/50 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {rows.length > 0 && focusedRowIndex >= 0
                      ? `Line ${focusedRowIndex + 1} of ${rows.length}`
                      : "Subtitles"}
                  </span>
                  {availableTargetLanguages.length > 0 && (
                    <>
                      <span className="text-muted-foreground/40 text-xs">·</span>
                      <select
                        aria-label="Active translation language"
                        data-testid="user-mode-target-lang-select"
                        value={activeTargetLanguage}
                        onChange={(e) => onSelectActiveTargetLanguage(e.target.value)}
                        className="rounded-lg border border-border/70 bg-muted/50 px-2 py-1 text-xs font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
                      >
                        {availableTargetLanguages.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="user-mode-view-compare-btn"
                    aria-pressed={subtitleViewMode === "compare"}
                    onClick={() =>
                      setSubtitleViewMode((prev) => (prev === "compare" ? "single" : "compare"))
                    }
                    title={
                      subtitleViewMode === "compare"
                        ? "Switch back to single bilingual view"
                        : "Compare all selected languages side by side"
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      subtitleViewMode === "compare"
                        ? "border-primary/40 bg-primary/12 text-primary"
                        : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {subtitleViewMode === "compare" ? "Single" : "Compare"}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="user-mode-rate-btn"
                    onClick={() => onCycleTtsRate(activeTargetLanguage)}
                    title="Cycle voice reading speed"
                    className="rounded-lg border border-border/70 bg-muted/40 hover:bg-muted px-2.5 py-1 min-h-[34px] text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors"
                  >
                    {activeTtsRate.toFixed(1)}×
                  </button>
                  <button
                    type="button"
                    data-testid="user-mode-auto-voice-btn"
                    aria-pressed={isTtsPlayEnabled}
                    onClick={onToggleTtsPlay}
                    title={
                      isTtsPlayEnabled
                        ? "Auto voice translation is ON (tap to turn off)"
                        : "Auto voice translation is OFF (tap to turn on)"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 min-h-[34px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isTtsPlayEnabled
                        ? "border-primary/40 bg-primary/12 text-primary"
                        : "border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isTtsPlayEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{isTtsPlayEnabled ? "Voice On" : "Voice Off"}</span>
                  </button>
                </div>
              </div>

              {rows.length > 0 && focusedRow ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <InteractiveSyncedSentence
                        text={primaryText}
                        langCode={baseLanguage}
                        isRtl={RTL.has(baseLanguage)}
                        progress={activeProgressBase}
                        onSpeakWord={onSpeakText}
                      />
                    </div>
                    {primaryText.trim() && (
                      <button
                        type="button"
                        aria-label={`Listen in ${baseLanguageName}`}
                        onClick={() => onSpeakText(primaryText, baseLanguage)}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="border-t border-border/40 pt-3 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <InteractiveSyncedSentence
                        text={translatedText}
                        langCode={activeTargetLanguage}
                        isRtl={RTL.has(activeTargetLanguage)}
                        progress={activeProgressTarget}
                        isSecondary={true}
                        onSpeakWord={onSpeakText}
                      />
                    </div>
                    {translatedText.trim() && (
                      <button
                        type="button"
                        aria-label={`Listen in ${activeTargetLanguageName}`}
                        onClick={() => onSpeakText(translatedText, activeTargetLanguage)}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-primary hover:bg-primary/10 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div data-testid="user-mode-empty-subtitles" className="py-5 text-center space-y-3">
                  <p className="text-sm font-medium text-foreground">
                    Press Play to capture subtitles or pick another video
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Captions appear automatically as the video plays, or you can switch languages
                    and videos below.
                  </p>
                  <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSheetTab("videos");
                        setSheetOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 min-h-[42px] text-xs font-semibold shadow-xs hover:opacity-95 transition-opacity"
                    >
                      <Film className="h-3.5 w-3.5" />
                      <span>Choose Video</span>
                    </button>
                    {videoId === "L2Ryrr6txwA" && onLoadDemoSubtitles && (
                      <button
                        type="button"
                        data-testid="user-mode-load-fixture-btn"
                        onClick={onLoadDemoSubtitles}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-muted/60 hover:bg-muted px-4 min-h-[42px] text-xs font-semibold text-foreground transition-colors"
                      >
                        <span>[Fixture] Load Demo Subtitles</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {subtitleViewMode === "compare" && (
              <UserModeComparisonView
                rows={rows}
                activeRowIndex={focusedRowIndex}
                baseLanguage={baseLanguage}
                baseLanguageName={baseLanguageName}
                comparisonLanguages={comparisonLanguages}
                onSeekSec={onSeekSec}
                onSpeakText={onSpeakText}
              />
            )}

            {/* Thumb-Friendly Media Transport Dock */}
            <section
              aria-label="Playback controls"
              className="rounded-2xl sm:rounded-3xl border border-border/70 bg-card px-4 py-2.5 shadow-xs flex items-center justify-between sm:justify-center gap-2 sm:gap-5"
            >
              <button
                type="button"
                data-testid="user-mode-replay-btn"
                onClick={onReplaySentence}
                aria-label="Replay current sentence"
                title="Replay sentence"
                className="min-h-[44px] min-w-[44px] rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors"
              >
                <RotateCcw className="h-5 w-5" />
              </button>

              <button
                type="button"
                data-testid="user-mode-prev-btn"
                onClick={onPrevSentence}
                aria-label="Previous sentence"
                title="Previous sentence"
                className="min-h-[44px] min-w-[44px] rounded-xl text-foreground hover:bg-muted flex items-center justify-center transition-colors"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                data-testid="user-mode-play-pause-btn"
                onClick={onTogglePlay}
                aria-label={isVideoPlaying || isSpeaking ? "Pause" : "Play"}
                title={isVideoPlaying || isSpeaking ? "Pause" : "Play"}
                className="h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-md hover:opacity-95 active:scale-95 flex items-center justify-center transition-transform shrink-0"
              >
                {isVideoPlaying || isSpeaking ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="h-6 w-6 fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                data-testid="user-mode-next-btn"
                onClick={onNextSentence}
                aria-label="Next sentence"
                title="Next sentence"
                className="min-h-[44px] min-w-[44px] rounded-xl text-foreground hover:bg-muted flex items-center justify-center transition-colors"
              >
                <SkipForward className="h-5 w-5" />
              </button>

              <button
                type="button"
                data-testid="user-mode-speak-btn"
                onClick={() => {
                  const textToSpeak = translatedText || primaryText;
                  const langToSpeak = translatedText ? activeTargetLanguage : baseLanguage;
                  if (textToSpeak) {
                    onSpeakText(textToSpeak, langToSpeak);
                  }
                }}
                disabled={!translatedText && !primaryText}
                aria-label="Speak current translation"
                title="Speak current translation"
                className="min-h-[44px] min-w-[44px] rounded-xl text-primary hover:bg-primary/10 disabled:opacity-40 flex items-center justify-center transition-colors"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </section>
          </div>

          {/* Interactive Transcript & TTS-Play Queue Column */}
          <aside className="lg:col-span-5 xl:col-span-4 rounded-2xl sm:rounded-3xl border border-border/70 bg-card shadow-xs overflow-hidden flex flex-col lg:max-h-[700px]">
            <div className="px-4 py-3 border-b border-border/50 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-muted p-0.5 shrink-0">
                <button
                  type="button"
                  data-testid="user-mode-aside-tab-transcript"
                  onClick={() => setAsideTab("transcript")}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    asideTab === "transcript"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Transcript
                </button>
                <button
                  type="button"
                  data-testid="user-mode-aside-tab-queue"
                  onClick={() => setAsideTab("queue")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    asideTab === "queue"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ListMusic className="h-3.5 w-3.5" />
                  <span>TTS Queue</span>
                </button>
              </div>
              {asideTab === "transcript" && rows.length > 4 && (
                <div className="relative w-36 sm:w-40 shrink-0">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={transcriptQuery}
                    onChange={(e) => setTranscriptQuery(e.target.value)}
                    placeholder="Find line..."
                    aria-label="Search transcript"
                    className="w-full rounded-xl border border-border/70 bg-muted/40 pl-8 pr-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              )}
            </div>

            {asideTab === "queue" ? (
              <UserModeTtsQueuePanel
                rows={rows}
                videoId={videoId}
                baseLanguage={baseLanguage}
                spokenLanguages={
                  ttsQueue?.spokenLanguages ??
                  (selectedTargetLanguages.length > 0
                    ? selectedTargetLanguages
                    : activeTargetLanguage
                      ? [activeTargetLanguage]
                      : [])
                }
                languageNames={languageNamesMap}
                primaryTtsLang={ttsQueue?.primaryTtsLang ?? languageGoals?.primaryTtsLang}
                ttsRatios={ttsQueue?.ttsRatios ?? languageGoals?.ttsRatios}
                ttsBlacklist={ttsQueue?.ttsBlacklist ?? languageGoals?.ttsBlacklist}
                maxWordsPerSentence={
                  ttsQueue?.maxWordsPerSentence ?? languageGoals?.maxWordsPerSentence
                }
                skipIncompleteSentences={
                  ttsQueue?.skipIncompleteSentences ?? languageGoals?.skipIncompleteSentences
                }
                languageMaxWords={ttsQueue?.languageMaxWords ?? languageGoals?.languageMaxWords}
                languageSkipIncomplete={
                  ttsQueue?.languageSkipIncomplete ?? languageGoals?.languageSkipIncomplete
                }
                activeRowIndex={focusedRowIndex}
                speakingRow={speakingRow}
                speakingLang={speakingLang}
                historyOverride={ttsQueue?.historyOverride}
                onSeekSec={onSeekSec}
                onSpeakText={onSpeakText}
              />
            ) : (
              <div
                ref={transcriptContainerRef}
                data-testid="user-mode-transcript-list"
                className="relative flex-1 overflow-y-auto divide-y divide-border/50 max-h-[420px] lg:max-h-none"
              >
                {filteredTranscriptRows.length > 0 ? (
                  filteredTranscriptRows.map(({ row, idx }) => {
                    const isActive = idx === focusedRowIndex;
                    const base = row.texts?.[baseLanguage] || Object.values(row.texts)[0] || "";
                    const target = row.texts?.[activeTargetLanguage] || "";
                    return (
                      <button
                        key={`${row.start}-${idx}`}
                        type="button"
                        data-user-transcript-row={idx}
                        onClick={() => onSeekSec(row.start / 1000)}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                          isActive ? "bg-primary/10" : "hover:bg-muted/50"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-medium tabular-nums pt-0.5 w-9 shrink-0 ${
                            isActive ? "text-primary font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          {formatClock(row.start / 1000)}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p
                            dir={RTL.has(baseLanguage) ? "rtl" : "ltr"}
                            className={`text-sm leading-snug line-clamp-2 ${
                              isActive
                                ? "font-semibold text-foreground"
                                : "font-medium text-foreground/90"
                            }`}
                          >
                            {base}
                          </p>
                          {target && (
                            <p
                              dir={RTL.has(activeTargetLanguage) ? "rtl" : "ltr"}
                              className="text-xs text-primary/90 leading-snug line-clamp-2"
                            >
                              {target}
                            </p>
                          )}
                        </div>
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            isActive ? "text-primary" : "text-muted-foreground/40"
                          }`}
                        />
                      </button>
                    );
                  })
                ) : (
                  <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                    {rows.length === 0
                      ? "Transcript will appear once subtitles are ready."
                      : "No lines matched your search."}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Clean Bottom-Sheet / Modal for Videos & Languages */}
      {sheetOpen && (
        <div
          data-testid="user-mode-library-sheet"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className={`w-full max-h-[85vh] rounded-t-3xl sm:rounded-3xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden ${
              sheetTab === "goals" ? "sm:max-w-2xl" : "sm:max-w-lg"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mt-2.5" />

            <div className="px-5 py-3.5 border-b border-border/60 flex items-center justify-between gap-3">
              <div className="inline-flex rounded-xl bg-muted p-0.5">
                <button
                  type="button"
                  data-testid="user-mode-sheet-tab-videos"
                  onClick={() => setSheetTab("videos")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sheetTab === "videos"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Videos
                </button>
                <button
                  type="button"
                  data-testid="user-mode-sheet-tab-languages"
                  onClick={() => setSheetTab("languages")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sheetTab === "languages"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Languages
                </button>
                {languageGoals && (
                  <button
                    type="button"
                    data-testid="user-mode-sheet-tab-goals"
                    onClick={() => setSheetTab("goals")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      sheetTab === "goals"
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Goals
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label="Close sheet"
                data-testid="user-mode-sheet-close-btn"
                onClick={() => setSheetOpen(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {sheetTab === "goals" && languageGoals ? (
                <UserModeLanguageGoalsPanel {...languageGoals} />
              ) : sheetTab === "videos" ? (
                <>
                  <form onSubmit={handleWatchSubmitted} className="space-y-2">
                    <label
                      htmlFor="user-mode-youtube-input"
                      className="text-xs font-semibold text-foreground block"
                    >
                      Open a YouTube video
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="user-mode-youtube-input"
                        data-testid="user-mode-youtube-input"
                        type="text"
                        value={urlDraft}
                        onChange={(e) => {
                          setUrlDraft(e.target.value);
                          if (urlError) setUrlError(null);
                        }}
                        placeholder="Paste YouTube link or video ID"
                        className="flex-1 min-w-0 rounded-xl border border-border bg-background px-3.5 min-h-[44px] text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                      <button
                        type="submit"
                        data-testid="user-mode-watch-submit-btn"
                        className="rounded-xl bg-primary text-primary-foreground px-4 min-h-[44px] text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
                      >
                        Watch
                      </button>
                    </div>
                    {urlError && <p className="text-xs text-destructive">{urlError}</p>}
                  </form>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-muted-foreground">Library</h3>
                    <div className="divide-y divide-border/50 rounded-2xl border border-border/60 overflow-hidden">
                      {libraryVideos.map((item) => {
                        const isCurrent = item.id === videoId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectVideo(item.id, item.originalUrl);
                              setSheetOpen(false);
                            }}
                            className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left min-h-[54px] transition-colors ${
                              isCurrent ? "bg-primary/10" : "hover:bg-muted/50"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate text-foreground">
                                {item.title || item.id}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-mono">
                                {item.id}
                              </p>
                            </div>
                            {isCurrent ? (
                              <Check className="h-4 w-4 text-primary shrink-0" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground/50 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  {/* Selected / Active Learning Languages with explicit Remove chips */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-foreground">
                        Selected Languages ({selectedTargetLanguages.length})
                      </h3>
                      <span className="text-[11px] text-muted-foreground">Tap × to remove</span>
                    </div>
                    <div
                      data-testid="user-mode-selected-languages"
                      className="flex flex-wrap gap-1.5"
                    >
                      {selectedTargetLanguages.length === 0 ? (
                        <span className="text-xs text-muted-foreground">
                          No learning languages selected yet.
                        </span>
                      ) : (
                        selectedTargetLanguages.map((code) => {
                          const label = languageNamesMap[code] || code;
                          const isActive = activeTargetLanguage === code;
                          const canRemove =
                            selectedTargetLanguages.length > 1 && code !== baseLanguage;
                          return (
                            <div
                              key={code}
                              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium ${
                                isActive
                                  ? "border-primary bg-primary/12 text-primary"
                                  : "border-border bg-muted/50 text-foreground"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectActiveTargetLanguage(code)}
                                className="cursor-pointer truncate max-w-[140px]"
                              >
                                {label}
                              </button>
                              {canRemove && (
                                <button
                                  type="button"
                                  data-testid={`user-mode-remove-lang-${code}`}
                                  aria-label={`Remove ${label}`}
                                  onClick={() => onToggleLearningLanguage(code)}
                                  className="rounded-md p-0.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                                  title={`Remove ${label}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Search & Add/Remove Catalog */}
                  <div className="relative">
                    <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      data-testid="user-mode-lang-search-input"
                      value={langSearch}
                      onChange={(e) => setLangSearch(e.target.value)}
                      placeholder="Search languages to add or remove..."
                      className="w-full rounded-xl border border-border bg-background pl-9 pr-3 min-h-[42px] text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {filteredLanguages.map((lang) => {
                      const isSelected = selectedTargetLanguages.includes(lang.code);
                      const isActive = activeTargetLanguage === lang.code;
                      const isBase = lang.code === baseLanguage;
                      const canRemove = isSelected && selectedTargetLanguages.length > 1 && !isBase;
                      return (
                        <div
                          key={lang.code}
                          data-testid={`user-mode-lang-card-${lang.code}`}
                          className={`px-3 py-2 min-h-[46px] rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                            isActive
                              ? "border-primary bg-primary/12 text-primary font-semibold"
                              : isSelected
                                ? "border-border bg-muted/60 text-foreground font-medium"
                                : "border-border/60 hover:bg-muted/40 text-foreground"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!isSelected) {
                                onToggleLearningLanguage(lang.code);
                              }
                              onSelectActiveTargetLanguage(lang.code);
                            }}
                            className="flex-1 min-w-0 text-left flex items-center gap-1.5 cursor-pointer"
                          >
                            {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                            <span className="text-xs truncate">{lang.name}</span>
                          </button>

                          {!isSelected ? (
                            <button
                              type="button"
                              data-testid={`user-mode-toggle-lang-${lang.code}`}
                              onClick={() => onToggleLearningLanguage(lang.code)}
                              aria-label={`Add ${lang.name}`}
                              className="inline-flex items-center gap-0.5 rounded-lg border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary px-2 py-1 text-[11px] font-semibold shrink-0 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add</span>
                            </button>
                          ) : canRemove ? (
                            <button
                              type="button"
                              data-testid={`user-mode-toggle-lang-${lang.code}`}
                              onClick={() => onToggleLearningLanguage(lang.code)}
                              aria-label={`Remove ${lang.name}`}
                              className="inline-flex items-center gap-0.5 rounded-lg border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 text-destructive px-2 py-1 text-[11px] font-semibold shrink-0 cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              <span>Remove</span>
                            </button>
                          ) : (
                            <span className="text-[10px] font-medium text-muted-foreground shrink-0 px-1">
                              {isBase ? "Base" : "Active"}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
