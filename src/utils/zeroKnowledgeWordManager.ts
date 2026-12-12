/**
 * Zero Knowledge Word Learning Manager
 * When a user has zero knowledge in a language, learning single words is far more effective
 * than listening to full sentences.
 *
 * Provides:
 * 1. Extraction of distinct words from continuous sentence subtitles across all scripts.
 * 2. Word selection strategies: "longest" (most informative/content-rich) vs "random".
 * 3. Fast caching and translation fetching for the picked word into user's base language.
 */

import { translateWithGoogle, normalizeLanguage } from "./onDemandTranslationManager";
import { removeSpecialCharacters } from "./captionParser";
import { logWarn } from "./logBuffer";
import type { PickWordStrategy } from "../lib/playback-preferences";

// In-memory cache for translated words: key `${fromLang}:${toLang}:${word.toLowerCase()}` -> translation
const wordTranslationCache = new Map<string, string>();
const inFlightWordTranslations = new Map<string, Promise<string>>();

export function getWordTranslationCacheKey(
  word: string,
  fromLang: string,
  toLang: string,
): string | null {
  const trimmed = word.trim();
  if (!trimmed) return null;
  const normalizedFrom = normalizeLanguage(fromLang);
  const normalizedTo = normalizeLanguage(toLang);
  if (!normalizedFrom || !normalizedTo || normalizedFrom === normalizedTo) {
    return null;
  }
  return `${normalizedFrom}:${normalizedTo}:${trimmed.toLowerCase()}`;
}

export function getCachedWordTranslation(
  word: string,
  fromLang: string,
  toLang: string,
): string | null {
  const cacheKey = getWordTranslationCacheKey(word, fromLang, toLang);
  if (!cacheKey) return null;
  return wordTranslationCache.get(cacheKey) ?? null;
}

/**
 * Extracts clean words from a sentence, stripping punctuation, symbols, and whitespace.
 * Supports Latin, Hebrew, Arabic, Cyrillic, CJK, and all Unicode alphabets.
 */
export function extractWordsFromSentence(sentence: string): string[] {
  if (!sentence) return [];
  const clean = removeSpecialCharacters(sentence);
  if (!clean.trim()) return [];

  // Match sequences of Unicode letters, marks, or numbers
  const matched = clean.match(/[\p{L}\p{M}\p{N}]+/gu);
  if (!matched) {
    // Fallback: split by whitespace and strip non-alphanumeric punctuation
    return clean
      .split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{M}\p{N}]/gu, "").trim())
      .filter((w) => w.length > 0);
  }
  return matched.map((w) => w.trim()).filter((w) => w.length > 0);
}

/**
 * Picks a single word from a sentence according to the configured strategy:
 * - "longest": selects the word with maximum character length (prioritizes key vocabulary).
 * - "random": randomly picks any word from the sentence.
 */
export function pickWordFromSentence(
  sentence: string,
  strategy: PickWordStrategy = "longest",
): string {
  const words = extractWordsFromSentence(sentence);
  if (words.length === 0) {
    return sentence.trim();
  }
  if (words.length === 1) {
    return words[0];
  }

  if (strategy === "random") {
    const idx = Math.floor(Math.random() * words.length);
    return words[idx] || words[0];
  }

  // Default: "longest" word
  let longest = words[0];
  for (let i = 1; i < words.length; i++) {
    if (words[i].length > longest.length) {
      longest = words[i];
    }
  }
  return longest;
}

/**
 * Translates a single picked word into the target/base language with aggressive in-memory caching
 * and concurrent request deduplication.
 */
export async function getWordTranslation(
  word: string,
  fromLang: string,
  toLang: string,
): Promise<string> {
  const trimmed = word.trim();
  if (!trimmed) return "";
  const normalizedFrom = normalizeLanguage(fromLang);
  const normalizedTo = normalizeLanguage(toLang);

  if (normalizedFrom === normalizedTo) {
    return trimmed;
  }

  const cacheKey = getWordTranslationCacheKey(trimmed, normalizedFrom, normalizedTo);
  if (!cacheKey) return "";

  if (wordTranslationCache.has(cacheKey)) {
    return wordTranslationCache.get(cacheKey)!;
  }

  const existingInFlight = inFlightWordTranslations.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const requestPromise = (async () => {
    try {
      const translated = await translateWithGoogle({
        text: trimmed,
        fromLang: normalizedFrom,
        toLang: normalizedTo,
      });
      const result = translated.trim();
      if (result) {
        wordTranslationCache.set(cacheKey, result);
        return result;
      }
    } catch (err) {
      logWarn(
        "ZeroKnowledge",
        `Word translation failed for "${trimmed}" (${normalizedFrom} -> ${normalizedTo}): ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      inFlightWordTranslations.delete(cacheKey);
    }
    return "";
  })();

  inFlightWordTranslations.set(cacheKey, requestPromise);
  return requestPromise;
}

/**
 * Clear the word translation cache (e.g. for testing or memory resets).
 */
export function clearWordTranslationCache(): void {
  wordTranslationCache.clear();
  inFlightWordTranslations.clear();
}

export type WordTranslationFn = (word: string, fromLang: string, toLang: string) => Promise<string>;

export interface ResolveZeroKnowledgeWordTranslationOptions {
  baseSentence: string;
  targetSentence: string;
  baseLang: string;
  targetLang: string;
  strategy?: PickWordStrategy;
  /** Optional pre-picked base word so multiple word-mode languages on the same row share one word */
  prepickedBaseWord?: string;
  /** Optional fallback subtitle sentence (e.g. subtitles source track) when the overridden baseLang track is absent */
  fallbackBaseSentence?: string;
  /** Language code of fallbackBaseSentence */
  fallbackBaseLang?: string;
  /** Optional pre-picked word from fallbackBaseSentence so multiple targets share the same source concept */
  prepickedFallbackWord?: string;
  /** Optional translation callback (defaults to cached getWordTranslation) */
  translateFn?: WordTranslationFn;
}

export interface ResolvedWordTranslationPair {
  /** Base/source word to pronounce BEFORE its translation(s) */
  sourceWord: string;
  /** Language code for sourceWord */
  sourceLang: string;
  /** Translated word in the target language */
  translatedWord: string;
  /** Language code for translatedWord */
  targetLang: string;
  /** Whether sourceWord should be pronounced prior to translatedWord */
  shouldSpeakSourceFirst: boolean;
}

export interface WordTranslationUtterance {
  text: string;
  lang: string;
  role: "source_word" | "translation";
}

/**
 * Resolves a source/base word and its target-language translation for Learning Goals
 * Word mode (`zero_knowledge_in_lang = true`) so the original word is always
 * pronounced BEFORE its translation(s).
 */
export async function resolveZeroKnowledgeWordTranslation(
  options: ResolveZeroKnowledgeWordTranslationOptions,
): Promise<ResolvedWordTranslationPair> {
  const {
    baseSentence,
    targetSentence,
    baseLang,
    targetLang,
    strategy = "longest",
    prepickedBaseWord,
    fallbackBaseSentence,
    fallbackBaseLang,
    prepickedFallbackWord,
    translateFn = getWordTranslation,
  } = options;

  const effectiveBaseLang = baseLang?.trim() || "en";
  const effectiveTargetLang = targetLang?.trim() || effectiveBaseLang;
  const normBase = normalizeLanguage(effectiveBaseLang);
  const normTarget = normalizeLanguage(effectiveTargetLang);

  if (normBase === normTarget) {
    const sameWord = (
      prepickedBaseWord?.trim() || pickWordFromSentence(baseSentence || targetSentence, strategy)
    ).trim();
    return {
      sourceWord: sameWord,
      sourceLang: effectiveBaseLang,
      translatedWord: "",
      targetLang: effectiveTargetLang,
      shouldSpeakSourceFirst: Boolean(sameWord),
    };
  }

  const baseWords = extractWordsFromSentence(baseSentence);
  const targetWords = extractWordsFromSentence(targetSentence);

  // Exact offline shortcut when both base and target rows are already single words
  if (baseWords.length === 1 && targetWords.length === 1) {
    return {
      sourceWord: baseWords[0],
      sourceLang: effectiveBaseLang,
      translatedWord: targetWords[0],
      targetLang: effectiveTargetLang,
      shouldSpeakSourceFirst: true,
    };
  }

  const safeTranslate = async (word: string, from: string, to: string): Promise<string> => {
    try {
      return ((await translateFn(word, from, to)) || "").trim();
    } catch {
      return "";
    }
  };

  const pickedBase = (
    prepickedBaseWord?.trim() ||
    (baseSentence?.trim() ? pickWordFromSentence(baseSentence, strategy) : "")
  ).trim();

  if (pickedBase) {
    const forwardTranslation = await safeTranslate(
      pickedBase,
      effectiveBaseLang,
      effectiveTargetLang,
    );
    if (forwardTranslation) {
      return {
        sourceWord: pickedBase,
        sourceLang: effectiveBaseLang,
        translatedWord: forwardTranslation,
        targetLang: effectiveTargetLang,
        shouldSpeakSourceFirst: true,
      };
    }

    // Forward translation unavailable: fall back to target word and attempt back-translation to base
    const fallbackTarget = targetSentence?.trim()
      ? pickWordFromSentence(targetSentence, strategy).trim()
      : "";
    if (fallbackTarget) {
      const backBase = await safeTranslate(fallbackTarget, effectiveTargetLang, effectiveBaseLang);
      return {
        sourceWord: backBase || pickedBase,
        sourceLang: effectiveBaseLang,
        translatedWord: fallbackTarget,
        targetLang: effectiveTargetLang,
        shouldSpeakSourceFirst: true,
      };
    }

    return {
      sourceWord: pickedBase,
      sourceLang: effectiveBaseLang,
      translatedWord: "",
      targetLang: effectiveTargetLang,
      shouldSpeakSourceFirst: true,
    };
  }

  // No direct base sentence text in overridden baseLang: try resolving from fallbackBaseSentence (subtitles source track)
  const cleanFallbackSentence = (fallbackBaseSentence || "").trim();
  const effectiveFallbackLang = fallbackBaseLang?.trim() || "";
  const normFallback = effectiveFallbackLang ? normalizeLanguage(effectiveFallbackLang) : "";
  if (cleanFallbackSentence && effectiveFallbackLang && normFallback !== normBase) {
    const pickedFallback = (
      prepickedFallbackWord?.trim() || pickWordFromSentence(cleanFallbackSentence, strategy)
    ).trim();
    if (pickedFallback) {
      const translatedBaseFromFallback = await safeTranslate(
        pickedFallback,
        effectiveFallbackLang,
        effectiveBaseLang,
      );
      if (translatedBaseFromFallback) {
        if (normTarget === normFallback) {
          return {
            sourceWord: translatedBaseFromFallback,
            sourceLang: effectiveBaseLang,
            translatedWord: pickedFallback,
            targetLang: effectiveTargetLang,
            shouldSpeakSourceFirst: true,
          };
        }
        const targetFromTranslatedBase = await safeTranslate(
          translatedBaseFromFallback,
          effectiveBaseLang,
          effectiveTargetLang,
        );
        const targetWord =
          targetFromTranslatedBase ||
          (await safeTranslate(pickedFallback, effectiveFallbackLang, effectiveTargetLang)) ||
          (targetSentence?.trim() ? pickWordFromSentence(targetSentence, strategy).trim() : "");
        return {
          sourceWord: translatedBaseFromFallback,
          sourceLang: effectiveBaseLang,
          translatedWord: targetWord,
          targetLang: effectiveTargetLang,
          shouldSpeakSourceFirst: true,
        };
      }
    }
  }

  // No base sentence text available: pick from target sentence and back-translate so base word speaks first
  const fallbackTarget = targetSentence?.trim()
    ? pickWordFromSentence(targetSentence, strategy).trim()
    : "";
  if (!fallbackTarget) {
    return {
      sourceWord: "",
      sourceLang: effectiveBaseLang,
      translatedWord: "",
      targetLang: effectiveTargetLang,
      shouldSpeakSourceFirst: false,
    };
  }

  const backBase = await safeTranslate(fallbackTarget, effectiveTargetLang, effectiveBaseLang);
  if (backBase) {
    return {
      sourceWord: backBase,
      sourceLang: effectiveBaseLang,
      translatedWord: fallbackTarget,
      targetLang: effectiveTargetLang,
      shouldSpeakSourceFirst: true,
    };
  }

  return {
    sourceWord: "",
    sourceLang: effectiveBaseLang,
    translatedWord: fallbackTarget,
    targetLang: effectiveTargetLang,
    shouldSpeakSourceFirst: false,
  };
}

/**
 * Builds the ordered TTS utterance list for a resolved word translation pair,
 * ensuring the source/base word is spoken strictly BEFORE its translation(s) while
 * skipping duplicate consecutive source-word announcements across multiple target
 * languages translating the same word in a single row.
 */
export function buildWordTranslationUtterances(
  pair: ResolvedWordTranslationPair,
  lastSpokenSourceWord?: string | null,
): { utterances: WordTranslationUtterance[]; nextLastSpokenSourceWord: string | null } {
  const utterances: WordTranslationUtterance[] = [];
  const src = pair.sourceWord.trim();
  const tr = pair.translatedWord.trim();
  const normalizedSrc = src.toLowerCase();
  const normalizedPrev = (lastSpokenSourceWord ?? "").trim().toLowerCase();
  const hasDistinctTranslation = Boolean(tr && (!src || tr.toLowerCase() !== normalizedSrc));

  if (pair.shouldSpeakSourceFirst && src) {
    if (normalizedSrc !== normalizedPrev) {
      utterances.push({ text: src, lang: pair.sourceLang, role: "source_word" });
    }
    if (hasDistinctTranslation) {
      utterances.push({ text: tr, lang: pair.targetLang, role: "translation" });
    }
    return { utterances, nextLastSpokenSourceWord: normalizedSrc };
  }

  if (tr) {
    utterances.push({ text: tr, lang: pair.targetLang, role: "translation" });
  }
  return { utterances, nextLastSpokenSourceWord: null };
}

/**
 * Formats a concise TTS play history display label matching spoken order: `sourceWord → translatedWord`.
 */
export function formatWordTranslationHistoryText(pair: ResolvedWordTranslationPair): string {
  const src = pair.sourceWord.trim();
  const tr = pair.translatedWord.trim();
  if (src && tr && tr.toLowerCase() !== src.toLowerCase()) {
    return `${src} → ${tr}`;
  }
  return src || tr;
}
