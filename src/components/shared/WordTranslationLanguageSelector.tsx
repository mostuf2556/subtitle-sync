import React, { useMemo } from "react";
import { Languages, RotateCcw } from "lucide-react";
import { LANGS } from "@/lib/subtitles";
import { SUPPORTED_LANGUAGES_CATALOG } from "@/utils/appSettings";

export interface WordTranslationLanguageOption {
  code: string;
  name: string;
}

export interface WordTranslationLanguageSelectorProps {
  /** Overridden word translation language code, or "" when defaulting to subtitles source language. */
  value: string;
  /** Active subtitles source language code used as default when value is empty. */
  subtitlesBaseLang: string;
  /** Optional display name for subtitles source language. */
  subtitlesBaseLangName?: string;
  /** Optional prioritized languages (e.g. fetched subtitle tracks) shown first. */
  prioritizedLanguages?: WordTranslationLanguageOption[];
  /** Called with language code, or "" to revert to subtitles source default. */
  onChange: (langCode: string) => void;
  /** Prefix for data-testid attributes to avoid collisions across containers. */
  testIdPrefix?: string;
  className?: string;
}

function getLanguageDisplayName(code: string, customName?: string): string {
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

export const WordTranslationLanguageSelector: React.FC<WordTranslationLanguageSelectorProps> = ({
  value,
  subtitlesBaseLang,
  subtitlesBaseLangName,
  prioritizedLanguages = [],
  onChange,
  testIdPrefix = "word-translation-lang",
  className = "",
}) => {
  const cleanOverride = value.trim();
  const effectiveSourceCode = (subtitlesBaseLang || "en").trim();
  const effectiveSourceName = getLanguageDisplayName(effectiveSourceCode, subtitlesBaseLangName);
  const isOverridden = Boolean(cleanOverride);
  const overrideName = isOverridden ? getLanguageDisplayName(cleanOverride) : effectiveSourceName;

  const { prioritizedList, otherList } = useMemo(() => {
    const allMap = new Map<string, WordTranslationLanguageOption>();
    for (const item of LANGS) {
      allMap.set(item.code.toLowerCase(), { code: item.code, name: item.name });
    }
    for (const item of SUPPORTED_LANGUAGES_CATALOG) {
      const key = item.code.toLowerCase();
      if (!allMap.has(key)) {
        allMap.set(key, { code: item.code, name: item.name });
      }
    }

    const seenPrioritized = new Set<string>();
    const prioritized: WordTranslationLanguageOption[] = [];
    for (const item of prioritizedLanguages) {
      const code = item.code?.trim();
      if (!code) continue;
      const key = code.toLowerCase();
      if (seenPrioritized.has(key)) continue;
      seenPrioritized.add(key);
      prioritized.push({
        code,
        name: getLanguageDisplayName(code, item.name),
      });
      if (!allMap.has(key)) {
        allMap.set(key, { code, name: getLanguageDisplayName(code, item.name) });
      }
    }

    if (cleanOverride && !allMap.has(cleanOverride.toLowerCase())) {
      allMap.set(cleanOverride.toLowerCase(), {
        code: cleanOverride,
        name: getLanguageDisplayName(cleanOverride),
      });
    }

    const others = Array.from(allMap.values())
      .filter((item) => !seenPrioritized.has(item.code.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { prioritizedList: prioritized, otherList: others };
  }, [prioritizedLanguages, cleanOverride]);

  return (
    <div
      data-testid={`${testIdPrefix}-container`}
      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs ${
        isOverridden
          ? "border-amber-500/50 bg-amber-500/10"
          : "border-border/70 bg-background/80"
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="font-medium text-foreground">Word translation language:</span>
        <span
          data-testid={`${testIdPrefix}-status`}
          className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
            isOverridden
              ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
              : "border-border bg-muted/60 text-muted-foreground"
          }`}
        >
          {isOverridden
            ? `Override: ${overrideName} (${cleanOverride})`
            : `Default: ${effectiveSourceName} (${effectiveSourceCode})`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 max-w-full">
        <select
          data-testid={`${testIdPrefix}-select`}
          aria-label="Word translation language override"
          value={cleanOverride}
          onChange={(e) => onChange(e.target.value)}
          className="max-w-full rounded border border-input bg-background px-2 py-1 text-xs text-foreground cursor-pointer"
          title="Override the language used for word translations (defaults to subtitles source language)"
        >
          <option value="">
            Auto (Subtitles source: {effectiveSourceName} · {effectiveSourceCode})
          </option>
          {prioritizedList.length > 0 && (
            <optgroup label="Video / Active Languages">
              {prioritizedList.map((lang) => (
                <option key={`prio-${lang.code}`} value={lang.code}>
                  {lang.name} ({lang.code})
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={prioritizedList.length > 0 ? "All Supported Languages" : "Languages"}>
            {otherList.map((lang) => (
              <option key={`all-${lang.code}`} value={lang.code}>
                {lang.name} ({lang.code})
              </option>
            ))}
          </optgroup>
        </select>

        {isOverridden && (
          <button
            type="button"
            data-testid={`${testIdPrefix}-reset`}
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 rounded border border-border bg-background hover:bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            title={`Reset to subtitles source (${effectiveSourceName})`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  );
};
