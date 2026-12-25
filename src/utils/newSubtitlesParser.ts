import { Cue, Json3, Row, parseCues, subtitleTextForColumn } from "@/lib/subtitles";

/**
 * New and Easier Subtitles Parser
 * Replaces the old complex multi-criteria parser with an easy, transparent sentence-splitting engine.
 * Specifically enables reliable splitting on the dot '.' character and configurable punctuation marks.
 */

export interface SimpleParserConfig {
  enabled: boolean;
  splitOnDot: boolean;
  splitOnQuestion: boolean;
  splitOnExclamation: boolean;
  splitOnComma: boolean;
  splitOnColonSemicolon: boolean;
  splitIntraCue: boolean;
  shortCompleteSentences: boolean;
  maxWordsPerSentence: number;
  skipIncompleteSentences?: boolean;
  customDelimiters: string;
  dotAbbreviationExceptions: string;
  wrapCoupledPunctuation: boolean;
}

export const DEFAULT_SIMPLE_PARSER_CONFIG: SimpleParserConfig = {
  enabled: true,
  splitOnDot: true,
  splitOnQuestion: true,
  splitOnExclamation: true,
  splitOnComma: true,
  splitOnColonSemicolon: true,
  splitIntraCue: true,
  shortCompleteSentences: true,
  maxWordsPerSentence: 10,
  skipIncompleteSentences: false,
  customDelimiters: "",
  dotAbbreviationExceptions: "dr., mrs., mr., ms., prof., etc., e.g., i.e.",
  wrapCoupledPunctuation: true,
};

export function parseAbbreviationExceptions(rawValue: string): string[] {
  if (!rawValue || rawValue.trim().length === 0) return [];

  return Array.from(
    new Set(
      rawValue
        .split(/[\n,;|]+/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => part.toLowerCase().replace(/[^a-z]/g, ""))
        .filter(Boolean),
    ),
  );
}

export function isDotAbbreviationBoundary(
  text: string,
  dotIndex: number,
  config: SimpleParserConfig,
): boolean {
  if (dotIndex < 0 || dotIndex >= text.length || text[dotIndex] !== ".") return false;

  const prefix = text.slice(0, dotIndex + 1);
  const match = prefix.match(/(?:^|[\s([])(([a-z][a-z'.-]{0,15}))\.$/i);
  if (!match) return false;

  const normalized = match[1]!.toLowerCase().replace(/[^a-z]/g, "");
  if (!normalized) return false;

  const exceptions = parseAbbreviationExceptions(
    config.dotAbbreviationExceptions || DEFAULT_SIMPLE_PARSER_CONFIG.dotAbbreviationExceptions,
  );
  return exceptions.includes(normalized);
}

/**
 * Checks whether character index in `text` is strictly inside an open paired wrapper
 * such as quotes ("...", '...', “...”, «...») or brackets ((...), [...], {...}).
 * Text within start/closing couples of punctuation chars is kept wrapped together.
 */
export function isInsidePairedWrapper(text: string, index: number): boolean {
  if (index <= 0 || index >= text.length) return false;

  const stack: string[] = [];

  for (let i = 0; i <= index; i++) {
    const ch = text[i]!;

    if (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (ch === top) {
        stack.pop();
        continue;
      }
      if (i === index) {
        return true;
      }
      if (ch === "(") stack.push(")");
      else if (ch === "[") stack.push("]");
      else if (ch === "{") stack.push("}");
      else if (ch === "“") stack.push("”");
      else if (ch === "«") stack.push("»");
      continue;
    }

    if (i === index) {
      return false;
    }

    if (ch === '"') {
      stack.push('"');
    } else if (ch === "“") {
      stack.push("”");
    } else if (ch === "«") {
      stack.push("»");
    } else if (ch === "(") {
      stack.push(")");
    } else if (ch === "[") {
      stack.push("]");
    } else if (ch === "{") {
      stack.push("}");
    } else if (ch === "'") {
      const prev = i > 0 ? text[i - 1]! : " ";
      if (/\s|[([{"«]/.test(prev)) {
        stack.push("'");
      }
    } else if (ch === "‘") {
      stack.push("’");
    }
  }

  return stack.length > 0;
}

/**
 * Builds a regex pattern matching any configured sentence-splitting delimiter.
 */
export function buildSplitRegex(config: SimpleParserConfig): RegExp | null {
  if (!config.enabled) return null;

  const escapedChars: string[] = [];
  if (config.splitOnDot || config.shortCompleteSentences) {
    escapedChars.push("\\.", "。");
  }
  if (config.splitOnQuestion || config.shortCompleteSentences) {
    escapedChars.push("\\?", "؟");
  }
  if (config.splitOnExclamation || config.shortCompleteSentences) {
    escapedChars.push("!");
  }
  if (config.splitOnComma || config.shortCompleteSentences) {
    escapedChars.push(",", "،", "、");
  }
  if (config.splitOnColonSemicolon || config.shortCompleteSentences) {
    escapedChars.push(";", "؛", ":", "—", "–");
  }

  if (config.customDelimiters && config.customDelimiters.trim().length > 0) {
    for (const ch of config.customDelimiters.trim()) {
      const escaped = ch.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
      if (!escapedChars.includes(escaped)) {
        escapedChars.push(escaped);
      }
    }
  }

  if (escapedChars.length === 0) return null;

  // Match delimiter followed by optional closing quotes/brackets and either whitespace or end of string,
  // OR delimiter preceded by whitespace (handles patterns like "XXX ,YYY")
  return new RegExp(
    `(?:(?<=\\s)[${escapedChars.join("")}]+["'»)”]*)|(?:[${escapedChars.join("")}]+["'»)”]*(?=\\s+|$))`,
    "gu",
  );
}

export interface SplitSegment {
  start: number;
  end: number;
  text: string;
}

/**
 * Counts whitespace-delimited words in a string.
 */
export function countWords(text: string): number {
  if (!text || !text.trim()) return 0;
  return text
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0).length;
}

export function isSentenceWithinWordLimit(text: string, maxWords: number): boolean {
  return !Number.isFinite(maxWords) || maxWords <= 0 || countWords(text) <= maxWords;
}

/**
 * Checks if a string is a complete sentence ending with terminal punctuation: ',' or '.' or '?' or '!'
 * Strips any trailing whitespace and quotes/brackets before testing.
 */
export function isCompleteSentence(text: string): boolean {
  if (!text || !text.trim()) return false;
  const cleaned = text.trim().replace(/[\s"'”’»)\]}]+$/, "");
  return /[,.?!]$/.test(cleaned);
}

/**
 * Splits each native timed cue independently so parser output never crosses cue boundaries.
 * Grabs grammatically complete sentence/clause units bounded by punctuation (e.g. XXX, YYY? ZZ -> XXX, YYY?, ZZ).
 * Rejects anti-patterns like "XXX, Y" or "Y? ZZ" by strictly requiring whole-clause boundaries.
 */
export function splitCuesIntoSentences(
  cues: Cue[],
  config: SimpleParserConfig = DEFAULT_SIMPLE_PARSER_CONFIG,
  options?: { preserveTrailingComma?: boolean },
): SplitSegment[] {
  const preserveComma = Boolean(config.skipIncompleteSentences || options?.preserveTrailingComma);
  if (!cues || cues.length === 0) return [];
  if (!config.enabled) {
    return cues.map((c) => ({ start: c.start, end: c.end, text: c.text.trim() }));
  }

  const splitRegex = buildSplitRegex(config);
  if (!splitRegex) {
    return cues.map((c) => ({ start: c.start, end: c.end, text: c.text.trim() }));
  }

  const segments: SplitSegment[] = [];

  for (const cue of cues) {
    const cueText = cue.text.trim();
    if (!cueText) continue;

    const cueStart = cue.start;
    const cueEnd = cue.end;
    const cueDuration = cueEnd - cueStart;

    if (!config.splitIntraCue) {
      segments.push({ start: cueStart, end: cueEnd, text: cueText });
      continue;
    }

    splitRegex.lastIndex = 0;
    const matches = Array.from(cueText.matchAll(splitRegex));
    let lastMatchEnd = 0;
    const cueSegments: SplitSegment[] = [];

    for (const match of matches) {
      const delimiterEnd = match.index + match[0].length;
      if (
        config.wrapCoupledPunctuation !== false &&
        isInsidePairedWrapper(cueText, match.index) &&
        isInsidePairedWrapper(cueText, delimiterEnd - 1)
      ) {
        continue;
      }
      const actualDotIndex = match[0].includes(".") ? match.index + match[0].lastIndexOf(".") : -1;
      if (actualDotIndex >= 0 && isDotAbbreviationBoundary(cueText, actualDotIndex, config)) {
        continue;
      }

      let partText = cueText.slice(lastMatchEnd, delimiterEnd).trim();
      if (config.shortCompleteSentences && !preserveComma) {
        partText = partText.replace(/^[,\s;:]+|[,\s;:]+$/g, "").trim();
      } else if (config.shortCompleteSentences && preserveComma) {
        partText = partText.replace(/^[,\s;:]+|[;\s:]+$/g, "").trim();
      }
      const charStartFraction = Math.min(1, Math.max(0, lastMatchEnd / cueText.length));
      const charEndFraction = Math.min(1, Math.max(0, delimiterEnd / cueText.length));
      const partStart =
        lastMatchEnd === 0 ? cueStart : Math.round(cueStart + charStartFraction * cueDuration);
      const partEnd = Math.round(cueStart + charEndFraction * cueDuration);

      // Only push if partText contains actual readable word content (avoids isolated dangling punctuation like ",")
      if (partText && /[^\s\p{P}]/u.test(partText)) {
        cueSegments.push({ start: partStart, end: partEnd, text: partText });
        lastMatchEnd = delimiterEnd;
      }
    }

    let leftover = cueText.slice(lastMatchEnd).trim();
    if (config.shortCompleteSentences && !preserveComma) {
      leftover = leftover.replace(/^[,\s;:]+|[,\s;:]+$/g, "").trim();
    } else if (config.shortCompleteSentences && preserveComma) {
      leftover = leftover.replace(/^[,\s;:]+|[;\s:]+$/g, "").trim();
    }
    if (leftover && /[^\s\p{P}]/u.test(leftover)) {
      const charStartFraction = Math.min(1, Math.max(0, lastMatchEnd / cueText.length));
      const partStart =
        lastMatchEnd === 0 ? cueStart : Math.round(cueStart + charStartFraction * cueDuration);
      cueSegments.push({ start: partStart, end: cueEnd, text: leftover });
    } else if (leftover && cueSegments.length > 0 && !config.shortCompleteSentences) {
      // Append any trailing punctuation to the last segment
      cueSegments[cueSegments.length - 1]!.text += " " + leftover;
    }

    if (cueSegments.length === 0) {
      segments.push({ start: cueStart, end: cueEnd, text: cueText });
    } else {
      cueSegments[cueSegments.length - 1]!.end = cueEnd;
      segments.push(...cueSegments);
    }
  }

  let result = segments;

  // User-defined max words per sentence filter: discard sentences exceeding word count limit
  if (
    config.enabled &&
    typeof config.maxWordsPerSentence === "number" &&
    config.maxWordsPerSentence > 0
  ) {
    result = result.filter((seg) => countWords(seg.text) <= config.maxWordsPerSentence);
  }

  // Complete sentence filter: skip any record which is not a complete sentence (not ending with "," or "." or "?" or "!")
  if (config.enabled && config.skipIncompleteSentences) {
    result = result.filter((seg) => isCompleteSentence(seg.text));
  }

  return result;
}

/**
 * Extracts overlapping text from a target language track for a given time window [start, end].
 * Prefers segments with substantial overlap or midpoint containment and avoids concatenating
 * multiple adjacent segments past `maxWords` when a word limit is active.
 */
function getTextInWindow(
  cues: Cue[],
  start: number,
  end: number,
  maxWords: number = 0,
): string {
  if (!cues || cues.length === 0) return "";
  const overlapping = cues
    .map((c, idx) => {
      if (!(c.start < end && c.end > start)) return null;
      const ov = Math.min(c.end, end) - Math.max(c.start, start);
      const cDur = Math.max(1, c.end - c.start);
      const wDur = Math.max(1, end - start);
      const cMid = (c.start + c.end) / 2;
      const wMid = (start + end) / 2;
      const strongOverlap =
        ov / cDur >= 0.35 ||
        ov / wDur >= 0.35 ||
        (cMid >= start && cMid <= end) ||
        (wMid >= c.start && wMid <= c.end);
      return { cue: c, idx, ov, strongOverlap };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (overlapping.length === 0) return "";

  const strongMatches = overlapping.filter((entry) => entry.strongOverlap);
  const candidates = strongMatches.length > 0 ? strongMatches : overlapping;

  const fullJoined = candidates
    .map((entry) => entry.cue.text.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  if (maxWords <= 0 || candidates.length === 1 || countWords(fullJoined) <= maxWords) {
    return fullJoined;
  }

  // Pick the highest-overlap segment and expand chronologically only while within maxWords
  let bestPos = 0;
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i]!.ov > candidates[bestPos]!.ov) {
      bestPos = i;
    }
  }

  const chosenIndices = new Set<number>([bestPos]);
  let currentWords = countWords(candidates[bestPos]!.cue.text);
  let left = bestPos - 1;
  let right = bestPos + 1;

  while (left >= 0 || right < candidates.length) {
    const leftOv = left >= 0 ? candidates[left]!.ov : -1;
    const rightOv = right < candidates.length ? candidates[right]!.ov : -1;
    const pickRight = rightOv >= leftOv;
    const nextPos = pickRight ? right : left;
    if (nextPos < 0 || nextPos >= candidates.length) break;
    const candidateWords = countWords(candidates[nextPos]!.cue.text);
    if (currentWords + candidateWords <= maxWords) {
      chosenIndices.add(nextPos);
      currentWords += candidateWords;
    }
    if (pickRight) right++;
    else left--;
  }

  return candidates
    .filter((_, pos) => chosenIndices.has(pos))
    .map((entry) => entry.cue.text.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * New simple align function that parses tracks into parallel language rows.
 */
export function simpleAlign(
  tracks: Record<string, Json3>,
  baseLanguage: string,
  config: SimpleParserConfig = DEFAULT_SIMPLE_PARSER_CONFIG,
  options?: { preserveTrailingComma?: boolean },
): Row[] {
  if (!tracks || Object.keys(tracks).length === 0) return [];

  // Parse all tracks into clean cues
  const parsedTracks: Record<string, Cue[]> = {};
  for (const [code, j3] of Object.entries(tracks)) {
    if (j3) {
      parsedTracks[code] = parseCues(j3);
    }
  }

  // Find base cues
  let baseCues = parsedTracks[baseLanguage] || [];
  let effectiveBaseLang = baseLanguage;
  if (baseCues.length === 0) {
    const firstKey = Object.keys(parsedTracks).find((k) => (parsedTracks[k]?.length ?? 0) > 0);
    if (firstKey) {
      baseCues = parsedTracks[firstKey]!;
      effectiveBaseLang = firstKey;
    }
  }

  if (baseCues.length === 0) return [];

  // Split base cues into sentences using simple parser
  let segments = splitCuesIntoSentences(baseCues, config, options);
  if (!segments || segments.length === 0) {
    const hasWordFilter =
      config.enabled &&
      typeof config.maxWordsPerSentence === "number" &&
      config.maxWordsPerSentence > 0;
    const hasPunctFilter = Boolean(config.enabled && config.skipIncompleteSentences);
    if (!hasWordFilter && !hasPunctFilter) {
      // Fallback: use raw cues directly so table is never empty when valid subtitles exist
      segments = baseCues.map((c) => ({ start: c.start, end: c.end, text: c.text }));
    } else {
      segments = [];
    }
  }

  const targetSegmentLimit =
    config.enabled &&
    typeof config.maxWordsPerSentence === "number" &&
    config.maxWordsPerSentence > 0
      ? config.maxWordsPerSentence
      : 0;

  // Split target track cues by sentence boundaries so overlapping windows don't pull entire multi-sentence cues
  const alignedTargetTracks: Record<string, Cue[]> = {};
  for (const [code, cues] of Object.entries(parsedTracks)) {
    if (code === effectiveBaseLang || code === baseLanguage) continue;
    if (config.enabled && config.splitIntraCue && cues.length > 0) {
      const splitTarget = splitCuesIntoSentences(
        cues,
        {
          ...config,
          maxWordsPerSentence: 0,
          skipIncompleteSentences: false,
        },
        {
          preserveTrailingComma: Boolean(
            config.skipIncompleteSentences || options?.preserveTrailingComma,
          ),
        },
      );
      alignedTargetTracks[code] = splitTarget.length > 0 ? splitTarget : cues;
    } else {
      alignedTargetTracks[code] = cues;
    }
  }

  // Formulate rows aligned across all tracks
  const rows: Row[] = segments.map((seg) => {
    const texts: Record<string, string> = {
      [effectiveBaseLang]: seg.text,
    };
    if (baseLanguage && baseLanguage !== effectiveBaseLang) {
      texts[baseLanguage] = seg.text;
    }

    for (const [code, cues] of Object.entries(alignedTargetTracks)) {
      texts[code] = getTextInWindow(cues, seg.start, seg.end, targetSegmentLimit);
    }

    return {
      start: seg.start,
      end: seg.end,
      texts,
      criteria: ["simple-sentence"],
    };
  });

  return rows;
}

export interface LanguageCriteriaStats {
  eligible: number;
  total: number;
  excluded: number;
  percentage: number;
}

/**
 * Evaluates whether a subtitle row matches global and per-language row criteria
 * (max words limitation per language and complete-sentence punctuation check).
 */
export function isSubtitleRowMatchingCriteria(
  row: Row,
  defaultLang: string,
  maxWords?: number,
  skipIncomplete?: boolean,
  languageMaxWords?: Record<string, number>,
  languageSkipIncomplete?: Record<string, boolean>,
): boolean {
  const langSpecificLimit =
    defaultLang && languageMaxWords && typeof languageMaxWords[defaultLang] === "number"
      ? languageMaxWords[defaultLang]
      : undefined;
  const effectiveDefaultLimit =
    typeof langSpecificLimit === "number" && langSpecificLimit > 0
      ? langSpecificLimit
      : typeof maxWords === "number" && maxWords > 0
        ? maxWords
        : 0;

  const baseText = defaultLang
    ? subtitleTextForColumn(row, defaultLang) || ""
    : Object.values(row.texts || {}).find((t) => Boolean(t && t.trim())) || "";
  const hasBaseText = baseText.trim().length > 0;
  const baseWordCount = hasBaseText ? countWords(baseText) : 0;

  if (effectiveDefaultLimit > 0 && hasBaseText && baseWordCount > effectiveDefaultLimit) {
    return false;
  }

  if (languageMaxWords) {
    for (const [langCode, limit] of Object.entries(languageMaxWords)) {
      if (typeof limit !== "number" || limit <= 0) continue;
      if (hasBaseText) {
        if (baseWordCount > limit) {
          return false;
        }
        continue;
      }
      const text = subtitleTextForColumn(row, langCode);
      if (text && text.trim().length > 0 && countWords(text) > limit) {
        return false;
      }
    }
  }

  const effectiveDefaultSkipIncomplete =
    defaultLang &&
    languageSkipIncomplete &&
    typeof languageSkipIncomplete[defaultLang] === "boolean"
      ? languageSkipIncomplete[defaultLang]
      : Boolean(skipIncomplete);

  if (
    effectiveDefaultSkipIncomplete &&
    baseText.trim().length > 0 &&
    !isCompleteSentence(baseText)
  ) {
    return false;
  }

  if (languageSkipIncomplete) {
    for (const [langCode, requireComplete] of Object.entries(languageSkipIncomplete)) {
      if (requireComplete !== true) continue;
      const text = subtitleTextForColumn(row, langCode);
      if (text && text.trim().length > 0 && !isCompleteSentence(text)) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Filters subtitle rows against global and per-language row criteria.
 */
export function filterSubtitleRowsByCriteria(
  rows: Row[],
  defaultLang: string,
  maxWords?: number,
  skipIncomplete?: boolean,
  languageMaxWords?: Record<string, number>,
  languageSkipIncomplete?: Record<string, boolean>,
): Row[] {
  const hasGlobalMaxWords = typeof maxWords === "number" && maxWords > 0;
  const hasLanguageLimits = Boolean(
    languageMaxWords && Object.values(languageMaxWords).some((v) => typeof v === "number" && v > 0),
  );
  const hasLanguageSkipIncomplete = Boolean(
    languageSkipIncomplete && Object.values(languageSkipIncomplete).some((v) => v === true),
  );
  if (!hasGlobalMaxWords && !skipIncomplete && !hasLanguageLimits && !hasLanguageSkipIncomplete) {
    return rows;
  }
  return rows.filter((row) =>
    isSubtitleRowMatchingCriteria(
      row,
      defaultLang,
      maxWords,
      skipIncomplete,
      languageMaxWords,
      languageSkipIncomplete,
    ),
  );
}

export interface EligibleLanguageRecord {
  index: number;
  start: number;
  end: number;
  languageText: string;
  defaultLanguageText: string;
  evaluatedText: string;
  wordCount: number;
}

/**
 * Returns all eligible/valid subtitle records for a single language along with
 * the matching default language text, based on effective max words and complete-sentence criteria.
 */
export function getEligibleLanguageRecords(
  rows: Row[],
  langCode: string,
  baseLanguage: string | undefined,
  maxWords: number,
  skipIncomplete: boolean,
): EligibleLanguageRecord[] {
  if (!rows || rows.length === 0) {
    return [];
  }

  const eligible: EligibleLanguageRecord[] = [];
  rows.forEach((row, index) => {
    const languageText = langCode ? (subtitleTextForColumn(row, langCode) || "").trim() : "";
    const defaultLanguageText = baseLanguage
      ? (subtitleTextForColumn(row, baseLanguage) || "").trim()
      : "";
    const evaluatedText = languageText || defaultLanguageText;
    if (!evaluatedText) return;

    const wordCount = countWords(defaultLanguageText || languageText);
    const withinWords = maxWords <= 0 || wordCount <= maxWords;
    const punctOk = !skipIncomplete || isCompleteSentence(evaluatedText);
    if (withinWords && punctOk) {
      eligible.push({
        index,
        start: row.start,
        end: row.end,
        languageText,
        defaultLanguageText,
        evaluatedText,
        wordCount,
      });
    }
  });

  return eligible;
}

/**
 * Computes how many subtitle records are eligible/valid for a single language
 * given its effective max words limit and complete-sentence requirement.
 */
export function computeLanguageCriteriaStats(
  rows: Row[],
  langCode: string,
  baseLanguage: string | undefined,
  maxWords: number,
  skipIncomplete: boolean,
): LanguageCriteriaStats {
  if (!rows || rows.length === 0) {
    return { eligible: 0, total: 0, excluded: 0, percentage: 0 };
  }

  const eligible = getEligibleLanguageRecords(
    rows,
    langCode,
    baseLanguage,
    maxWords,
    skipIncomplete,
  ).length;
  const total = rows.length;
  const excluded = Math.max(0, total - eligible);
  const percentage = total > 0 ? Math.round((eligible / total) * 100) : 0;
  return { eligible, total, excluded, percentage };
}

/**
 * Computes overall subtitle record eligibility across all active global and per-language criteria.
 */
export function computeOverallCriteriaStats(
  rows: Row[],
  defaultLang: string,
  maxWords?: number,
  skipIncomplete?: boolean,
  languageMaxWords?: Record<string, number>,
  languageSkipIncomplete?: Record<string, boolean>,
): LanguageCriteriaStats {
  if (!rows || rows.length === 0) {
    return { eligible: 0, total: 0, excluded: 0, percentage: 0 };
  }

  const eligible = filterSubtitleRowsByCriteria(
    rows,
    defaultLang,
    maxWords,
    skipIncomplete,
    languageMaxWords,
    languageSkipIncomplete,
  ).length;
  const total = rows.length;
  const excluded = Math.max(0, total - eligible);
  const percentage = total > 0 ? Math.round((eligible / total) * 100) : 0;
  return { eligible, total, excluded, percentage };
}
