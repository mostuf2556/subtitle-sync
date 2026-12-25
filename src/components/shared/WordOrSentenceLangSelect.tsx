import React, { useMemo } from "react";
import { Languages, RotateCcw } from "lucide-react";
import { LANGS } from "@/lib/subtitles";
import { resolveEffectiveWordTranslationLanguage } from "@/lib/playback-preferences";
import { SUPPORTED_LANGUAGES_CATALOG } from "@/utils/appSettings";

export interface WordOrSentenceLangOption {
  code: string;
  name: string;
}

export interface WordOrSentenceLangSelectProps {
  /** Stored override language code, or "" when defaulting to subtitles source language. */
  value: string;
  /** Active subtitles source language code used as default when no explicit override is set. */
  subtitlesBaseLang: string;
  /** Optional display name for subtitles source language. */
  subtitlesBaseLangName?: string;
  /** Prioritized languages (e.g. active/video languages) listed first. */
  prioritizedLanguages?: WordOrSentenceLangOption[];
  /** Called with explicit language code, or "" when resetting to source language. */
  onChange: (langCode: string) => void;
  /** Explicit test ID for the select control (defaults to "word-or-sentence-lang"). */
  testId?: string;
  className?: string;
}

function resolveLangName(code: string, customName?: string): string {
  if (customName && customName.trim()) return customName.trim();
  const normalized = code.trim().toLowerCase() === "iw" ? "he" : code.trim();
  const inLangs = LANGS.find((l) => l.code.toLowerCase() === normalized.toLowerCase());
  if (inLangs) return inLangs.name;
  const inCatalog = SUPPORTED_LANGUAGES_CATALOG.find(
    (l) => l.code.toLowerCase() === normalized.toLowerCase(),
  );
  if (inCatalog) return inCatalog.name;
  return code ? code.toUpperCase() : "English";
}

/**
 * Explicit language selector surfaced directly on the Learning Goals section.
 * Always displays and selects the concrete language code used when "Word" mode
 * is chosen instead of "Sentence" translation (defaults to the active source
 * subtitle language rather than an ambiguous empty "Auto" option).
 */
export const WordOrSentenceLangSelect: React.FC<WordOrSentenceLangSelectProps> = ({
  value,
  subtitlesBaseLang,
  subtitlesBaseLangName,
  prioritizedLanguages = [],
  onChange,
  testId = "word-or-sentence-lang",
  className = "",
}) => {
  const sourceCode = (subtitlesBaseLang || "en").trim();
  const sourceName = resolveLangName(sourceCode, subtitlesBaseLangName);
  const explicitSelectedCode = resolveEffectiveWordTranslationLanguage(sourceCode, value);
  const isOverridden =
    Boolean(value.trim()) && value.trim().toLowerCase() !== sourceCode.toLowerCase();
  const selectedName = resolveLangName(
    explicitSelectedCode,
    explicitSelectedCode.toLowerCase() === sourceCode.toLowerCase() ? sourceName : undefined,
  );

  const { prioritizedList, otherList } = useMemo(() => {
    const allMap = new Map<string, WordOrSentenceLangOption>();
    for (const item of LANGS) {
      allMap.set(item.code.toLowerCase(), { code: item.code, name: item.name });
    }
    for (const item of SUPPORTED_LANGUAGES_CATALOG) {
      const key = item.code.toLowerCase();
      if (!allMap.has(key)) {
        allMap.set(key, { code: item.code, name: item.name });
      }
    }

    const seen = new Set<string>();
    const prioritized: WordOrSentenceLangOption[] = [];

    const pushPrioritized = (code: string, name?: string) => {
      const clean = code.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      const resolvedName = resolveLangName(clean, name);
      prioritized.push({ code: clean, name: resolvedName });
      if (!allMap.has(key)) {
        allMap.set(key, { code: clean, name: resolvedName });
      }
    };

    pushPrioritized(sourceCode, sourceName);
    for (const item of prioritizedLanguages) {
      pushPrioritized(item.code, item.name);
    }
    if (explicitSelectedCode) {
      pushPrioritized(explicitSelectedCode);
    }

    const others = Array.from(allMap.values())
      .filter((item) => !seen.has(item.code.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { prioritizedList: prioritized, otherList: others };
  }, [sourceCode, sourceName, prioritizedLanguages, explicitSelectedCode]);

  const handleSelectChange = (nextCode: string) => {
    const cleanNext = nextCode.trim();
    if (!cleanNext || cleanNext.toLowerCase() === sourceCode.toLowerCase()) {
      onChange("");
      return;
    }
    onChange(cleanNext);
  };

  return (
    <div
      data-testid={`${testId}-container`}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
        isOverridden
          ? "border-amber-500/50 bg-amber-500/10"
          : "border-primary/25 bg-card/85"
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
        <div className="flex flex-col min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor={testId} className="font-medium text-foreground">
              Your native language (for word mode):
            </label>
            <span
              data-testid={`${testId}-badge`}
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                isOverridden
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                  : "border-border bg-muted/60 text-muted-foreground"
              }`}
            >
              {isOverridden
                ? `${selectedName} (${explicitSelectedCode}) · override`
                : `${selectedName} (${explicitSelectedCode}) · source`}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Your known language spoken before the translation when learning individual words instead
            of full sentences.
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 max-w-full">
        <select
          id={testId}
          data-testid={testId}
          aria-label="Your native language used when learning individual words instead of full sentences"
          value={explicitSelectedCode}
          onChange={(e) => handleSelectChange(e.target.value)}
          className="max-w-full rounded border border-input bg-background px-2 py-1 text-xs font-medium text-foreground cursor-pointer"
          title="Choose your native or known language spoken before the translation when learning individual words instead of full sentences"
        >
          {prioritizedList.length > 0 && (
            <optgroup label="Video / Active Languages">
              {prioritizedList.map((lang) => (
                <option key={`wos-prio-${lang.code}`} value={lang.code}>
                  {lang.name} ({lang.code})
                  {lang.code.toLowerCase() === sourceCode.toLowerCase() ? " — source" : ""}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="All Supported Languages">
            {otherList.map((lang) => (
              <option key={`wos-all-${lang.code}`} value={lang.code}>
                {lang.name} ({lang.code})
              </option>
            ))}
          </optgroup>
        </select>

        {isOverridden && (
          <button
            type="button"
            data-testid={`${testId}-reset`}
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 rounded border border-border bg-background hover:bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            title={`Reset to source language (${sourceName})`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};
