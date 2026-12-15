import type { SpeechProgress } from "@/components/HighlightedSubtitle";
import { matchesLanguageCode, normalizeLanguageCode } from "@/utils/speechVoiceUtils";

export interface SpeechWordToken {
  word: string;
  start: number;
  end: number;
}

export interface SpeechWordSyncOptions {
  text: string;
  lang: string;
  progressLang?: string;
  sentenceText?: string;
  rate: number;
  row: number;
  onProgress: (value: SpeechProgress) => void;
  fallbackGraceMs?: number;
  shouldContinue?: () => boolean;
}

export interface SpeechWordSyncController {
  onStart: () => void;
  onBoundary: (charIndex: number, bounds?: { endIndex?: number; charLength?: number }) => void;
  onPercentProgress: (pct: number) => void;
  stop: () => void;
  hasReceivedNativeBoundary: () => boolean;
}

const CJK_CHAR_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/;
const CJK_SEGMENT_RE =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]{1,3}[、。！？，．]?/;

/**
 * Checks whether an active SpeechProgress language code matches a target column/subtitle language.
 * Handles regional tags ("pt-BR" === "pt-br", "en-US" -> "en") and ISO aliases ("iw" <-> "he"),
 * while keeping distinct regional variants separated ("zh-CN" vs "zh-TW").
 */
export function doesSpeechProgressMatchLang(
  progressLang: string | null | undefined,
  targetLang: string | null | undefined,
): boolean {
  if (!progressLang || !targetLang) return false;
  const normA = normalizeLanguageCode(progressLang);
  const normB = normalizeLanguageCode(targetLang);
  if (normA === normB) return true;
  const [, regionA] = normA.split("-");
  const [, regionB] = normB.split("-");
  if (regionA && regionB && regionA !== regionB) {
    return false;
  }
  return matchesLanguageCode(normA, normB);
}

/**
 * Resolves the canonical language key stored on SpeechProgress without truncating regional tags
 * such as "pt-BR" or "zh-CN".
 */
export function resolveSpeechProgressLang(lang: string, progressLang?: string): string {
  const preferred = (progressLang || "").trim();
  if (preferred) return preferred;
  return (lang || "").trim();
}

/**
 * Splits text into non-whitespace word tokens (or compact 1-3 char CJK segments for unspaced scripts)
 * using UTF-16 indices compatible with String.prototype.slice() and platform boundary events.
 */
export function tokenizeSpeechWords(text: string): SpeechWordToken[] {
  if (!text) return [];
  const tokens: SpeechWordToken[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const chunk = match[0];
    const baseOffset = match.index;
    if (CJK_CHAR_RE.test(chunk) && chunk.length > 3) {
      let cursor = 0;
      while (cursor < chunk.length) {
        const sub = chunk.slice(cursor);
        const cjkMatch = sub.match(CJK_SEGMENT_RE);
        const segLen =
          cjkMatch && cjkMatch.index === 0 ? cjkMatch[0].length : Math.min(3, sub.length);
        tokens.push({
          word: sub.slice(0, segLen),
          start: baseOffset + cursor,
          end: baseOffset + cursor + segLen,
        });
        cursor += segLen;
      }
    } else {
      tokens.push({
        word: chunk,
        start: baseOffset,
        end: baseOffset + chunk.length,
      });
    }
  }
  return tokens;
}

/**
 * Finds the UTF-16 offset range of a spoken target word inside a longer display sentence.
 */
export function findSpokenTextRangeInSentence(
  sentenceText: string | undefined,
  spokenText: string,
): { start: number; end: number } | null {
  if (!sentenceText || !spokenText) return null;
  const trimmedSpoken = spokenText.trim();
  if (!trimmedSpoken || sentenceText === trimmedSpoken) return null;

  const escaped = trimmedSpoken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try {
    const boundaryRe = new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, "iu");
    const match = boundaryRe.exec(sentenceText);
    if (match && match.index >= 0) {
      return { start: match.index, end: match.index + match[0].length };
    }
  } catch {
    // Fallback if lookbehind unsupported
  }

  const lowerIdx = sentenceText.toLowerCase().indexOf(trimmedSpoken.toLowerCase());
  if (lowerIdx >= 0) {
    return { start: lowerIdx, end: lowerIdx + trimmedSpoken.length };
  }
  return null;
}

/**
 * Resolves a valid non-empty [start, end) range in `text` from Android TextToSpeech
 * `onRangeStart(start, end)` or Web Speech `onboundary(charIndex, charLength)`.
 */
export function resolveBoundaryRange(
  text: string,
  charIndex: number,
  bounds?: { endIndex?: number; charLength?: number },
  tokens: SpeechWordToken[] = tokenizeSpeechWords(text),
): { start: number; end: number } | null {
  if (!text || !Number.isFinite(charIndex)) return null;
  const start = Math.max(0, Math.min(text.length, Math.floor(charIndex)));

  if (
    bounds?.endIndex !== undefined &&
    Number.isFinite(bounds.endIndex) &&
    bounds.endIndex > start
  ) {
    const end = Math.min(text.length, Math.floor(bounds.endIndex));
    if (text.slice(start, end).trim().length > 0) {
      return { start, end };
    }
  }

  if (
    bounds?.charLength !== undefined &&
    Number.isFinite(bounds.charLength) &&
    bounds.charLength > 0
  ) {
    const end = Math.min(text.length, start + Math.floor(bounds.charLength));
    if (text.slice(start, end).trim().length > 0) {
      return { start, end };
    }
  }

  if (tokens.length === 0) return null;
  const containing = tokens.find((t) => start >= t.start && start < t.end);
  if (containing) {
    return { start: containing.start, end: containing.end };
  }
  const upcoming = tokens.find((t) => t.start >= start);
  if (upcoming) {
    return { start: upcoming.start, end: upcoming.end };
  }
  const last = tokens[tokens.length - 1];
  return { start: last.start, end: last.end };
}

/**
 * Estimates spoken duration (ms) for a word token scaled by TTS playback rate.
 */
export function estimateWordDurationMs(word: string, rate: number): number {
  const normalizedRate = Math.max(0.25, Math.min(2.5, rate || 1.0));
  const cjkCount = Array.from(word).filter((ch) => CJK_CHAR_RE.test(ch)).length;
  const cleanNonCjk = word
    .replace(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g, "")
    .replace(/[.,!?;:"'()[\]{}…—–-]/g, "");
  const effectiveChars = Math.max(2, cleanNonCjk.length + cjkCount * 2.6);
  const punctPauseMs = /[.!?…。！？]$/.test(word)
    ? 220
    : /[,;:、，—–-]$/.test(word)
      ? 120
      : 0;
  const rawMs = (effectiveChars * 62 + 85 + punctPauseMs) / normalizedRate;
  return Math.max(95, Math.min(2400, Math.round(rawMs)));
}

/**
 * Coordinates word-level subtitle highlighting across Android Native TTS (`onRangeStart`),
 * Web Speech (`onboundary`), and audio-percent playback, automatically falling back to
 * rate-scaled progressive word stepping when a native engine or voice omits boundary callbacks.
 */
export function createSpeechWordSyncController(
  options: SpeechWordSyncOptions,
): SpeechWordSyncController {
  const {
    text,
    lang,
    progressLang,
    sentenceText,
    rate,
    row,
    onProgress,
    fallbackGraceMs,
    shouldContinue,
  } = options;
  const resolvedLang = resolveSpeechProgressLang(lang, progressLang);
  const tokens = tokenizeSpeechWords(text);
  const matchedSentenceRange = findSpokenTextRangeInSentence(sentenceText, text);
  const rangeOffset = matchedSentenceRange ? matchedSentenceRange.start : 0;

  let stopped = false;
  let started = false;
  let receivedNativeBoundary = false;
  let graceTimer: ReturnType<typeof setTimeout> | null = null;
  let stepTimer: ReturnType<typeof setTimeout> | null = null;
  let fallbackWordIdx = 0;

  const isActive = () => !stopped && (shouldContinue ? shouldContinue() : true);

  const clearTimers = () => {
    if (graceTimer) {
      clearTimeout(graceTimer);
      graceTimer = null;
    }
    if (stepTimer) {
      clearTimeout(stepTimer);
      stepTimer = null;
    }
  };

  const emitRange = (start: number, end: number) => {
    if (!isActive() || end <= start) return;
    onProgress({
      lang: resolvedLang,
      row,
      start: start + rangeOffset,
      end: end + rangeOffset,
    });
  };

  const emitToken = (idx: number) => {
    const token = tokens[idx];
    if (!token) return;
    emitRange(token.start, token.end);
  };

  const scheduleNextFallbackStep = () => {
    if (!isActive() || receivedNativeBoundary) return;
    const currentToken = tokens[fallbackWordIdx];
    if (!currentToken || fallbackWordIdx >= tokens.length - 1) return;
    const delayMs = estimateWordDurationMs(currentToken.word, rate);
    stepTimer = setTimeout(() => {
      stepTimer = null;
      if (!isActive() || receivedNativeBoundary) {
        clearTimers();
        return;
      }
      fallbackWordIdx += 1;
      emitToken(fallbackWordIdx);
      if (fallbackWordIdx < tokens.length - 1) {
        scheduleNextFallbackStep();
      }
    }, delayMs);
  };

  const wordWeights = tokens.map((t) => estimateWordDurationMs(t.word, rate));
  const totalWeight = wordWeights.reduce((sum, w) => sum + w, 0);

  return {
    onStart() {
      if (!isActive() || started) return;
      started = true;
      if (tokens.length === 0) return;

      if (!receivedNativeBoundary) {
        fallbackWordIdx = 0;
        emitToken(0);
      }

      if (tokens.length > 1 && !receivedNativeBoundary) {
        const firstWordMs = Math.max(
          160,
          Math.min(420, Math.round(estimateWordDurationMs(tokens[0].word, rate) * 0.92)),
        );
        const initialWaitMs = fallbackGraceMs ?? firstWordMs;
        graceTimer = setTimeout(() => {
          graceTimer = null;
          if (!isActive() || receivedNativeBoundary) {
            clearTimers();
            return;
          }
          if (tokens.length > 1) {
            fallbackWordIdx = 1;
            emitToken(1);
            scheduleNextFallbackStep();
          }
        }, initialWaitMs);
      }
    },

    onBoundary(charIndex: number, bounds?: { endIndex?: number; charLength?: number }) {
      if (!isActive()) {
        clearTimers();
        return;
      }
      started = true;
      receivedNativeBoundary = true;
      clearTimers();

      const resolved = resolveBoundaryRange(text, charIndex, bounds, tokens);
      if (resolved) {
        emitRange(resolved.start, resolved.end);
      }
    },

    onPercentProgress(pct: number) {
      if (!isActive() || receivedNativeBoundary) {
        clearTimers();
        return;
      }
      clearTimers();
      started = true;
      if (tokens.length === 0) return;
      const clampedPct = Math.max(0, Math.min(100, pct));
      if (totalWeight <= 0) {
        emitToken(0);
        return;
      }
      const targetWeight = (clampedPct / 100) * totalWeight;
      let acc = 0;
      let chosenIdx = tokens.length - 1;
      for (let i = 0; i < tokens.length; i += 1) {
        acc += wordWeights[i];
        if (targetWeight <= acc) {
          chosenIdx = i;
          break;
        }
      }
      emitToken(chosenIdx);
    },

    stop() {
      stopped = true;
      clearTimers();
    },

    hasReceivedNativeBoundary() {
      return receivedNativeBoundary;
    },
  };
}
