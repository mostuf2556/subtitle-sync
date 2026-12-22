import React, { useState } from "react";
import { Scissors, Settings2, RotateCcw, ChevronDown, ChevronUp, CheckCheck } from "lucide-react";
import { SimpleParserConfig, DEFAULT_SIMPLE_PARSER_CONFIG } from "@/utils/newSubtitlesParser";
import { MaxWordsPerSentenceInput } from "@/components/shared/MaxWordsPerSentenceInput";

export interface NewSubtitlesParserBarProps {
  config: SimpleParserConfig;
  onChange: (newConfig: SimpleParserConfig) => void;
  sentenceCount: number;
  className?: string;
}

export function NewSubtitlesParserBar({
  config,
  onChange,
  sentenceCount,
  className = "",
}: NewSubtitlesParserBarProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  const handleToggle = (key: keyof SimpleParserConfig) => {
    onChange({
      ...config,
      [key]: !config[key],
    });
  };

  const handleCustomDelimitersChange = (val: string) => {
    onChange({
      ...config,
      customDelimiters: val,
    });
  };

  const handleAbbreviationExceptionsChange = (val: string) => {
    onChange({
      ...config,
      dotAbbreviationExceptions: val,
    });
  };

  const handleReset = () => {
    onChange({ ...DEFAULT_SIMPLE_PARSER_CONFIG });
  };

  const allPunctuationChecked = Boolean(
    config.splitOnDot &&
      config.splitOnQuestion &&
      config.splitOnExclamation &&
      config.splitOnComma &&
      config.splitOnColonSemicolon &&
      config.splitIntraCue &&
      config.shortCompleteSentences,
  );

  const handleCheckAllPunctuation = () => {
    onChange({
      ...config,
      enabled: true,
      splitOnDot: true,
      splitOnQuestion: true,
      splitOnExclamation: true,
      splitOnComma: true,
      splitOnColonSemicolon: true,
      splitIntraCue: true,
      shortCompleteSentences: true,
    });
  };

  return (
    <div
      data-testid="new-subtitles-parser-bar"
      className={`border-b border-border bg-card/70 px-3 py-2 text-xs transition-colors ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-primary">
            <Scissors className="h-3.5 w-3.5" />
          </div>
          <span className="font-semibold text-foreground">New Subtitles Parser</span>
          <span
            data-testid="parser-sentence-count-badge"
            className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
          >
            {sentenceCount} {sentenceCount === 1 ? "sentence" : "sentences"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="parser-check-all-punctuation-btn"
            aria-pressed={allPunctuationChecked}
            onClick={handleCheckAllPunctuation}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
              allPunctuationChecked
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold"
                : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 font-medium"
            }`}
            title="Check on all punctuation splitting options"
          >
            <CheckCheck className="h-3 w-3" />
            <span>All punctuation</span>
          </button>
          <button
            type="button"
            data-testid="parser-reset-defaults-btn"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            title="Reset parser to default splitting configuration"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            data-testid="parser-expand-toggle-btn"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            title={isExpanded ? "Collapse parser controls" : "Expand parser controls"}
          >
            <Settings2 className="h-3 w-3" />
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 pt-2 text-muted-foreground">
          {/* Short Complete Sentences (TTS Optimized Clauses) toggle */}
          <label className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
            <input
              type="checkbox"
              data-testid="parser-short-complete-sentences-toggle"
              checked={config.shortCompleteSentences}
              onChange={() => handleToggle("shortCompleteSentences")}
              className="h-3.5 w-3.5 rounded border-border accent-emerald-600 cursor-pointer"
            />
            <span>Short Sentences (TTS)</span>
          </label>

          {/* Max Words Per Sentence input */}
          <MaxWordsPerSentenceInput
            compact
            value={config.maxWordsPerSentence ?? 10}
            onChange={(val) => onChange({ ...config, maxWordsPerSentence: val })}
          />

          {/* Main Dot split toggle */}
          <label className="flex items-center gap-1.5 font-medium text-foreground cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-split-dot-toggle"
              checked={config.splitOnDot}
              onChange={() => handleToggle("splitOnDot")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Dot ( . )</span>
          </label>

          {/* Question mark split toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-split-question-toggle"
              checked={config.splitOnQuestion}
              onChange={() => handleToggle("splitOnQuestion")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Question ( ? )</span>
          </label>

          {/* Exclamation split toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-split-exclamation-toggle"
              checked={config.splitOnExclamation}
              onChange={() => handleToggle("splitOnExclamation")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Exclamation ( ! )</span>
          </label>

          {/* Comma split toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-split-comma-toggle"
              checked={config.splitOnComma}
              onChange={() => handleToggle("splitOnComma")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Comma ( , )</span>
          </label>

          {/* Semicolon & Colon split toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-split-colon-semicolon-toggle"
              checked={config.splitOnColonSemicolon}
              onChange={() => handleToggle("splitOnColonSemicolon")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Colons ( ; : )</span>
          </label>

          {/* Intra-cue splitting toggle */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              data-testid="parser-intra-cue-toggle"
              checked={config.splitIntraCue}
              onChange={() => handleToggle("splitIntraCue")}
              className="h-3.5 w-3.5 rounded border-border accent-primary cursor-pointer"
            />
            <span>Intra-cue</span>
          </label>

          {/* Abbreviation exceptions input */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="parser-abbreviation-exceptions-input" className="text-[11px]">
              Ignore dots:
            </label>
            <input
              id="parser-abbreviation-exceptions-input"
              data-testid="parser-abbreviation-exceptions-input"
              type="text"
              placeholder="dr., mrs."
              value={config.dotAbbreviationExceptions}
              onChange={(e) => handleAbbreviationExceptionsChange(e.target.value)}
              className="h-6 w-28 rounded border border-input bg-background px-1.5 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          {/* Custom Delimiters input */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="parser-custom-delimiters-input" className="text-[11px]">
              Custom chars:
            </label>
            <input
              id="parser-custom-delimiters-input"
              data-testid="parser-custom-delimiters-input"
              type="text"
              placeholder="e.g. ; :"
              value={config.customDelimiters}
              onChange={(e) => handleCustomDelimitersChange(e.target.value)}
              className="h-6 w-20 rounded border border-input bg-background px-1.5 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
      )}
    </div>
  );
}
