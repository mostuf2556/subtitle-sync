import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  Filter,
  Gauge,
  Languages,
  Minus,
  Plus,
  Sparkles,
  Shuffle,
  Sliders,
  Type,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Row } from "@/types";
import { LANGS } from "@/lib/subtitles";
import {
  type CriteriaMatchAction,
  type PickWordStrategy,
  getLanguageTtsRatio,
  getLanguageTtsVolume,
  isLanguageTtsBlacklisted,
} from "@/lib/playback-preferences";
import { SUPPORTED_LANGUAGES_CATALOG } from "@/utils/appSettings";
import type { LanguageRatioComposition } from "@/utils/ratioCompositionsManager";
import { LanguageRatioCompositionSelector } from "@/components/LanguageRatioCompositionSelector";
import { LearningGoalsFiltersPanel } from "@/components/shared/LearningGoalsFiltersPanel";
import { WordTranslationLanguageSelector } from "@/components/shared/WordTranslationLanguageSelector";
import { WordOrSentenceLangSelect } from "@/components/shared/WordOrSentenceLangSelect";

export interface UserModeLanguageGoalsProps {
  /** Active ratio/goal profile ID */
  activeCompositionId: string;
  /** Stored ratio/goal profiles */
  compositions: LanguageRatioComposition[];
  onSelectComposition: (composition: LanguageRatioComposition) => void;
  onSaveProfile: (name: string) => void;
  onUpdateProfile: (id: string, updates: Partial<LanguageRatioComposition>) => void;
  onDuplicateProfile?: (id: string) => void;
  onDeleteProfile: (id: string) => void;

  /** Learning language ordering & metadata */
  baseLanguage: string;
  baseLanguageName: string;
  primaryTtsLang?: string;
  targetLanguages: string[];
  languageOrder: string[];
  onMoveLanguage: (langCode: string, delta: -1 | 1) => void;

  /** Per-language narration controls */
  ttsRatios: Record<string, number>;
  onTtsRatioChange: (langCode: string, ratio: number) => void;
  ttsRates: Record<string, number>;
  onTtsRateChange: (langCode: string, rate: number) => void;
  ttsVolumes: Record<string, number>;
  onTtsVolumeChange: (langCode: string, volume: number) => void;
  ttsBlacklist: string[];
  onToggleTtsBlacklist: (langCode: string) => void;

  /** Sentence vs Word (zero-knowledge) granularity */
  zeroKnowledgeMap: Record<string, boolean>;
  onToggleZeroKnowledge: (langCode: string) => void;
  getWordPickStrategy: (langCode: string) => PickWordStrategy;
  onSetWordPickStrategy: (strategy: PickWordStrategy, langCode: string) => void;
  wordTranslationLang: string;
  onWordTranslationLangChange: (langCode: string) => void;

  /** Row criteria / LearningGoalsFiltersPanel state */
  maxWordsPerSentence: number;
  onMaxWordsPerSentenceChange: (val: number) => void;
  skipIncompleteSentences: boolean;
  onSkipIncompleteSentencesChange: (val: boolean) => void;
  languageMaxWords: Record<string, number>;
  onLanguageMaxWordsChange: (langCode: string, val: number | undefined) => void;
  languageSkipIncomplete: Record<string, boolean>;
  onLanguageSkipIncompleteChange: (langCode: string, val: boolean | undefined) => void;
  onResetAllLanguageCriteria: () => void;
  criteriaMatchAction: CriteriaMatchAction;
  onCriteriaMatchActionChange: (action: CriteriaMatchAction) => void;

  /** Subtitle rows for live eligibility counts & inspection */
  rows: Row[];
}

function getLangDisplayName(code: string): string {
  const normalized = code.trim().toLowerCase() === "iw" ? "he" : code.trim().toLowerCase();
  const inLangs = LANGS.find((l) => l.code.toLowerCase() === normalized);
  if (inLangs) return inLangs.name;
  const inCatalog = SUPPORTED_LANGUAGES_CATALOG.find((l) => l.code.toLowerCase() === normalized);
  if (inCatalog) return inCatalog.name;
  return code.toUpperCase();
}

/**
 * Consumer-friendly Language Goals panel for User Mode.
 * Reuses the exact shared Developer Mode components (LanguageRatioCompositionSelector,
 * WordTranslationLanguageSelector, LearningGoalsFiltersPanel) and state handlers
 * so User Mode and Developer Mode stay in 100% parity.
 */
export const UserModeLanguageGoalsPanel: React.FC<UserModeLanguageGoalsProps> = ({
  activeCompositionId,
  compositions,
  onSelectComposition,
  onSaveProfile,
  onUpdateProfile,
  onDuplicateProfile,
  onDeleteProfile,
  baseLanguage,
  baseLanguageName,
  primaryTtsLang,
  targetLanguages,
  languageOrder,
  onMoveLanguage,
  ttsRatios,
  onTtsRatioChange,
  ttsRates,
  onTtsRateChange,
  ttsVolumes,
  onTtsVolumeChange,
  ttsBlacklist,
  onToggleTtsBlacklist,
  zeroKnowledgeMap,
  onToggleZeroKnowledge,
  getWordPickStrategy,
  onSetWordPickStrategy,
  wordTranslationLang,
  onWordTranslationLangChange,
  maxWordsPerSentence,
  onMaxWordsPerSentenceChange,
  skipIncompleteSentences,
  onSkipIncompleteSentencesChange,
  languageMaxWords,
  onLanguageMaxWordsChange,
  languageSkipIncomplete,
  onLanguageSkipIncompleteChange,
  onResetAllLanguageCriteria,
  criteriaMatchAction,
  onCriteriaMatchActionChange,
  rows,
}) => {
  const [expandedLangControls, setExpandedLangControls] = useState<Record<string, boolean>>({});
  const [showFilters, setShowFilters] = useState(true);

  const orderedLearningCodes = useMemo(() => {
    const unique = Array.from(
      new Set(
        [baseLanguage, primaryTtsLang, ...targetLanguages].filter((c): c is string => Boolean(c)),
      ),
    );
    return [...unique].sort((a, b) => {
      const ia = languageOrder.indexOf(a);
      const ib = languageOrder.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return 0;
    });
  }, [baseLanguage, primaryTtsLang, targetLanguages, languageOrder]);

  const learningLanguageOptions = useMemo(
    () =>
      orderedLearningCodes.map((code) => ({
        code,
        name: getLangDisplayName(code),
      })),
    [orderedLearningCodes],
  );

  const toggleLangExpanded = (code: string) => {
    setExpandedLangControls((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const activeProfileName =
    compositions.find((c) => c.id === activeCompositionId)?.name || "Standard (Even)";

  return (
    <div data-testid="user-mode-language-goals-panel" className="space-y-4 text-sm">
      {/* 1. Learning Profile Selector */}
      <section
        data-testid="user-mode-goals-profile-section"
        className="rounded-2xl border border-border/70 bg-background/60 p-3.5 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-foreground tracking-tight">
                Learning Profile
              </h3>
              <p className="text-[11px] text-muted-foreground truncate">
                Switch, save, or update your goal preset ({activeProfileName})
              </p>
            </div>
          </div>
        </div>
        <LanguageRatioCompositionSelector
          activeCompositionId={activeCompositionId}
          compositions={compositions}
          onSelectComposition={onSelectComposition}
          onSaveProfile={onSaveProfile}
          onUpdateProfile={onUpdateProfile}
          onDuplicateProfile={onDuplicateProfile}
          onDeleteProfile={onDeleteProfile}
          className="w-full"
        />
      </section>

      {/* 2. Per-Language Narration Goals */}
      <section
        data-testid="user-mode-goals-languages-section"
        className="rounded-2xl border border-border/70 bg-background/60 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Languages className="h-4 w-4 text-primary shrink-0" />
            <div>
              <h3 className="text-xs font-semibold text-foreground tracking-tight">
                Languages &amp; Narration
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Order, ratio, speed, volume, and sentence vs. word mode
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono text-muted-foreground shrink-0">
            {orderedLearningCodes.length} active
          </span>
        </div>

        <div className="space-y-2">
          {orderedLearningCodes.map((langCode, idx) => {
            const name = getLangDisplayName(langCode);
            const isPrimary =
              langCode === primaryTtsLang || (!primaryTtsLang && langCode === baseLanguage);
            const isBlacklisted = isLanguageTtsBlacklisted(langCode, ttsBlacklist);
            const isWordMode = Boolean(zeroKnowledgeMap[langCode]);
            const wordStrategy = getWordPickStrategy(langCode);
            const currentRatio = getLanguageTtsRatio(ttsRatios, langCode);
            const currentRate = typeof ttsRates[langCode] === "number" ? ttsRates[langCode] : 1.0;
            const currentVolume = getLanguageTtsVolume(ttsVolumes, langCode);
            const volumePercent = Math.round(currentVolume * 100);
            const isExpanded = expandedLangControls[langCode] ?? idx === 0;

            return (
              <div
                key={langCode}
                data-testid={`user-mode-goal-lang-card-${langCode}`}
                className="rounded-xl border border-border/70 bg-card overflow-hidden"
              >
                <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleLangExpanded(langCode)}
                    aria-expanded={isExpanded}
                    data-testid={`user-mode-goal-lang-expand-${langCode}`}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 text-primary shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {idx + 1}. {name}
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          ({langCode})
                        </span>
                        {isPrimary && (
                          <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/12 text-primary">
                            Source
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        1:{currentRatio} · {currentRate.toFixed(2)}× · {volumePercent}% ·{" "}
                        {isWordMode ? `Word (${wordStrategy})` : "Sentence"}
                        {isBlacklisted ? " · Muted" : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`user-mode-goal-move-up-${langCode}`}
                      onClick={() => onMoveLanguage(langCode, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${name} earlier`}
                      title="Move earlier"
                      className="h-8 w-8 rounded-lg border border-border/60 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`user-mode-goal-move-down-${langCode}`}
                      onClick={() => onMoveLanguage(langCode, 1)}
                      disabled={idx === orderedLearningCodes.length - 1}
                      aria-label={`Move ${name} later`}
                      title="Move later"
                      className="h-8 w-8 rounded-lg border border-border/60 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-35 cursor-pointer"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid={`user-mode-goal-blacklist-${langCode}`}
                      aria-pressed={isBlacklisted}
                      onClick={() => onToggleTtsBlacklist(langCode)}
                      title={
                        isBlacklisted
                          ? `Unmute ${name} sentence voice`
                          : `Mute ${name} sentence voice (word taps still speak)`
                      }
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                        isBlacklisted
                          ? "border-destructive/40 bg-destructive/12 text-destructive"
                          : "border-border/60 text-emerald-600 dark:text-emerald-400 hover:bg-muted"
                      }`}
                    >
                      {isBlacklisted ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border/50 bg-muted/20 px-3 py-3 space-y-3 text-xs">
                    {/* Sentence vs Word Mode */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Narration Mode
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isWordMode && (
                          <div className="inline-flex rounded-lg border border-border/70 bg-background p-0.5">
                            <button
                              type="button"
                              data-testid={`user-mode-goal-word-longest-${langCode}`}
                              onClick={() => onSetWordPickStrategy("longest", langCode)}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium cursor-pointer ${
                                wordStrategy === "longest"
                                  ? "bg-primary text-primary-foreground font-semibold"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              <span>Longest</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`user-mode-goal-word-random-${langCode}`}
                              onClick={() => onSetWordPickStrategy("random", langCode)}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium cursor-pointer ${
                                wordStrategy === "random"
                                  ? "bg-primary text-primary-foreground font-semibold"
                                  : "text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <Shuffle className="h-2.5 w-2.5" />
                              <span>Random</span>
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          data-testid={`user-mode-goal-granularity-${langCode}`}
                          onClick={() => onToggleZeroKnowledge(langCode)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                            isWordMode
                              ? "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "border-border bg-background text-foreground hover:bg-muted"
                          }`}
                        >
                          {isWordMode ? (
                            <Type className="h-3.5 w-3.5" />
                          ) : (
                            <FileText className="h-3.5 w-3.5" />
                          )}
                          <span>{isWordMode ? "Word" : "Sentence"}</span>
                        </button>
                      </div>
                    </div>

                    {/* TTS Ratio */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                        <Gauge className="h-3 w-3 text-primary" />
                        <span>Play Ratio</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`user-mode-goal-ratio-dec-${langCode}`}
                          onClick={() => onTtsRatioChange(langCode, Math.max(1, currentRatio - 1))}
                          disabled={currentRatio <= 1}
                          aria-label={`Decrease ratio for ${name}`}
                          className="h-7 w-7 rounded-lg border border-border bg-background flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span
                          data-testid={`user-mode-goal-ratio-val-${langCode}`}
                          className="font-mono font-bold text-primary w-10 text-center tabular-nums"
                        >
                          1:{currentRatio}
                        </span>
                        <button
                          type="button"
                          data-testid={`user-mode-goal-ratio-inc-${langCode}`}
                          onClick={() => onTtsRatioChange(langCode, Math.min(20, currentRatio + 1))}
                          disabled={currentRatio >= 20}
                          aria-label={`Increase ratio for ${name}`}
                          className="h-7 w-7 rounded-lg border border-border bg-background flex items-center justify-center hover:bg-muted disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Speech Rate */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-muted-foreground">Speech Rate</span>
                        <span
                          data-testid={`user-mode-goal-rate-val-${langCode}`}
                          className="font-mono font-semibold text-foreground tabular-nums"
                        >
                          {currentRate.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        data-testid={`user-mode-goal-rate-slider-${langCode}`}
                        min={0.25}
                        max={2.5}
                        step={0.05}
                        value={currentRate}
                        onChange={(e) =>
                          onTtsRateChange(
                            langCode,
                            Math.max(0.25, Math.min(2.5, Number(e.target.value))),
                          )
                        }
                        aria-label={`Speech rate for ${name}`}
                        className="w-full h-1.5 accent-primary cursor-pointer rounded-lg"
                      />
                    </div>

                    {/* Volume */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-muted-foreground">Voice Volume</span>
                        <span
                          data-testid={`user-mode-goal-volume-val-${langCode}`}
                          className="font-mono font-semibold text-foreground tabular-nums"
                        >
                          {volumePercent}%
                        </span>
                      </div>
                      <input
                        type="range"
                        data-testid={`user-mode-goal-volume-slider-${langCode}`}
                        min={0}
                        max={100}
                        step={5}
                        value={volumePercent}
                        onChange={(e) =>
                          onTtsVolumeChange(
                            langCode,
                            Math.max(0, Math.min(1, Number(e.target.value) / 100)),
                          )
                        }
                        aria-label={`Voice volume for ${name}`}
                        className="w-full h-1.5 accent-primary cursor-pointer rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Explicit word-vs-sentence language selector (shared component) */}
        <WordOrSentenceLangSelect
          value={wordTranslationLang}
          subtitlesBaseLang={baseLanguage}
          subtitlesBaseLangName={baseLanguageName}
          prioritizedLanguages={learningLanguageOptions}
          onChange={onWordTranslationLangChange}
          testId="word-or-sentence-lang"
        />

        {/* Word Translation Language Override (shared component) */}
        <WordTranslationLanguageSelector
          value={wordTranslationLang}
          subtitlesBaseLang={baseLanguage}
          subtitlesBaseLangName={baseLanguageName}
          prioritizedLanguages={learningLanguageOptions}
          onChange={onWordTranslationLangChange}
          testIdPrefix="user-mode-word-translation-lang"
        />
      </section>

      {/* 3. Subtitle Row Filters / Criteria (shared LearningGoalsFiltersPanel) */}
      <section
        data-testid="user-mode-goals-filters-section"
        className="rounded-2xl border border-border/70 bg-background/60 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <Filter className="h-4 w-4 text-primary shrink-0" />
            <div>
              <h3 className="text-xs font-semibold text-foreground tracking-tight">
                Sentence Criteria &amp; Filters
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Max {maxWordsPerSentence} words
                {skipIncompleteSentences ? " · Complete sentences only" : ""}
              </p>
            </div>
          </button>

          <div
            role="group"
            aria-label="Matching rows behavior"
            className="inline-flex rounded-lg border border-border/70 bg-muted/60 p-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="user-mode-criteria-filter-btn"
              onClick={() => onCriteriaMatchActionChange("filter")}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer transition-colors ${
                criteriaMatchAction === "filter"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Filter
            </button>
            <button
              type="button"
              data-testid="user-mode-criteria-highlight-btn"
              onClick={() => onCriteriaMatchActionChange("highlight")}
              className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer transition-colors ${
                criteriaMatchAction === "highlight"
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Highlight
            </button>
          </div>
        </div>

        {showFilters && (
          <LearningGoalsFiltersPanel
            maxWords={maxWordsPerSentence}
            onMaxWordsChange={onMaxWordsPerSentenceChange}
            skipIncompleteSentences={skipIncompleteSentences}
            onSkipIncompleteSentencesChange={onSkipIncompleteSentencesChange}
            learningLanguages={learningLanguageOptions}
            languageMaxWords={languageMaxWords}
            onLanguageMaxWordsChange={onLanguageMaxWordsChange}
            languageSkipIncomplete={languageSkipIncomplete}
            onLanguageSkipIncompleteChange={onLanguageSkipIncompleteChange}
            onResetAllLanguageCriteria={onResetAllLanguageCriteria}
            rows={rows}
            baseLanguage={baseLanguage}
            compact={true}
          />
        )}
      </section>
    </div>
  );
};
