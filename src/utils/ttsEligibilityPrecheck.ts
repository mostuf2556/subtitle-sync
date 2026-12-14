import type { PickWordStrategy } from "@/lib/playback-preferences";
import {
  buildWordTranslationUtterances,
  extractWordsFromSentence,
  getWordTranslation,
  pickWordFromSentence,
  resolveZeroKnowledgeWordTranslation,
  type ResolvedWordTranslationPair,
  type WordTranslationFn,
  type WordTranslationUtterance,
} from "@/utils/zeroKnowledgeWordManager";

/**
 * Determines whether a subtitle string contains actual speakable content
 * (letters or digits) after stripping bracketed stage/sound cues like `[Music]`,
 * `(Applause)`, music notes, HTML tags, and pure punctuation/whitespace.
 */
export function hasSpeakableTtsText(text?: string | null): boolean {
  if (!text) return false;
  const stripped = text
    .replace(/<[^>]*>/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[♪♫•·…—–\-_~^*|\\/]+/g, " ")
    .trim();
  if (!stripped) return false;
  return /[\p{L}\p{N}]/u.test(stripped);
}

/**
 * Checks beforehand whether Learning Goals Word mode (`zero_knowledge_in_lang`)
 * has at least one extractable word from the candidate base, fallback, or target sentences.
 */
export function canResolveWordModeTts(params: {
  targetSentence?: string | null;
  baseSentence?: string | null;
  fallbackBaseSentence?: string | null;
}): boolean {
  const { targetSentence, baseSentence, fallbackBaseSentence } = params;
  return (
    extractWordsFromSentence(baseSentence ?? "").length > 0 ||
    extractWordsFromSentence(fallbackBaseSentence ?? "").length > 0 ||
    extractWordsFromSentence(targetSentence ?? "").length > 0
  );
}

/**
 * Checks whether at least one usable TTS output path exists for speaking a language
 * before pausing video playback.
 */
export function hasUsableTtsEngineForLanguage(options: {
  isAudioTrackMode?: boolean;
  canFallbackToTts3?: boolean;
  hasAndroidBridge?: boolean;
  hasWebSpeech?: boolean;
}): boolean {
  const {
    isAudioTrackMode = false,
    canFallbackToTts3 = true,
    hasAndroidBridge = false,
    hasWebSpeech = false,
  } = options;
  if (isAudioTrackMode || canFallbackToTts3) return true;
  return Boolean(hasAndroidBridge || hasWebSpeech);
}

/**
 * Deterministic pre-check for whether a specific row + language can produce
 * playable TTS output (used inside `getEligibleLangs` before pausing the video).
 */
export function isRowLanguageSpeakableForTts(params: {
  targetSentence?: string | null;
  baseSentence?: string | null;
  fallbackBaseSentence?: string | null;
  isZeroKnowledge: boolean;
  isAudioTrackMode: boolean;
  canFallbackToTts3: boolean;
  hasAndroidBridge: boolean;
  hasWebSpeech: boolean;
}): boolean {
  const {
    targetSentence,
    baseSentence,
    fallbackBaseSentence,
    isZeroKnowledge,
    isAudioTrackMode,
    canFallbackToTts3,
    hasAndroidBridge,
    hasWebSpeech,
  } = params;

  if (
    !hasUsableTtsEngineForLanguage({
      isAudioTrackMode,
      canFallbackToTts3,
      hasAndroidBridge,
      hasWebSpeech,
    })
  ) {
    return false;
  }

  if (isAudioTrackMode) return true;

  if (isZeroKnowledge) {
    return canResolveWordModeTts({
      targetSentence,
      baseSentence,
      fallbackBaseSentence,
    });
  }

  return hasSpeakableTtsText(targetSentence);
}

export interface PreparedWordModeEntry {
  langCode: string;
  strategy: PickWordStrategy;
  effectiveBaseLang: string;
  baseSentenceText: string;
  fallbackSourceSentenceText: string;
  rawText: string;
  resolvedPair: ResolvedWordTranslationPair;
  utterances: WordTranslationUtterance[];
  nextLastSpokenSourceWord: string | null;
}

export interface PreparedRowSpeechPlan<TLang extends { code: string }> {
  hasPlayableOutput: boolean;
  playableLangs: TLang[];
  wordEntriesByLang: Map<string, PreparedWordModeEntry>;
}

/**
 * Resolves speakable utterances (including async Word-mode translations) BEFORE
 * calling `pauseVideo()`, so rows that resolve to zero playable utterances never
 * cause a short video pause followed by no TTS.
 */
export async function prepareRowSpeechPlan<TLang extends { code: string }>(params: {
  langs: TLang[];
  rowTexts: Record<string, string | undefined> | undefined;
  subtitlesSourceLang: string;
  wordTranslationLanguage?: string;
  isAudioTrackMode: boolean;
  isZeroKnowledgeLang: (langCode: string) => boolean;
  getStrategy: (langCode: string) => PickWordStrategy;
  resolveEffectiveBaseLang: (subtitlesSourceLang: string, overrideLang?: string) => string;
  translateFn?: WordTranslationFn;
  isCancelled?: () => boolean;
}): Promise<PreparedRowSpeechPlan<TLang>> {
  const {
    langs,
    rowTexts,
    subtitlesSourceLang,
    wordTranslationLanguage,
    isAudioTrackMode,
    isZeroKnowledgeLang,
    getStrategy,
    resolveEffectiveBaseLang,
    translateFn = getWordTranslation,
    isCancelled,
  } = params;

  const playableLangs: TLang[] = [];
  const wordEntriesByLang = new Map<string, PreparedWordModeEntry>();

  if (!langs || langs.length === 0) {
    return { hasPlayableOutput: false, playableLangs, wordEntriesByLang };
  }

  if (isAudioTrackMode) {
    return {
      hasPlayableOutput: true,
      playableLangs: [...langs],
      wordEntriesByLang,
    };
  }

  const rowPickedBaseWordsByStrategy = new Map<PickWordStrategy, string>();
  const rowPickedFallbackWordsByStrategy = new Map<PickWordStrategy, string>();
  let lastSpokenWordSource: string | null = null;
  const effectiveBaseLang = resolveEffectiveBaseLang(
    subtitlesSourceLang || "en",
    wordTranslationLanguage,
  );

  for (const l of langs) {
    if (isCancelled?.()) {
      return { hasPlayableOutput: false, playableLangs: [], wordEntriesByLang };
    }

    const rawText = rowTexts?.[l.code] ?? "";
    if (!isZeroKnowledgeLang(l.code)) {
      lastSpokenWordSource = null;
      if (hasSpeakableTtsText(rawText)) {
        playableLangs.push(l);
      }
      continue;
    }

    const strategy = getStrategy(l.code);
    const baseSentenceText = rowTexts?.[effectiveBaseLang] ?? "";
    const fallbackSourceSentenceText = rowTexts?.[subtitlesSourceLang] ?? "";

    if (
      !canResolveWordModeTts({
        targetSentence: rawText,
        baseSentence: baseSentenceText,
        fallbackBaseSentence: fallbackSourceSentenceText,
      })
    ) {
      continue;
    }

    let prepickedBaseWord = rowPickedBaseWordsByStrategy.get(strategy);
    if (!prepickedBaseWord && baseSentenceText.trim().length > 0) {
      prepickedBaseWord = pickWordFromSentence(baseSentenceText, strategy);
      if (prepickedBaseWord) {
        rowPickedBaseWordsByStrategy.set(strategy, prepickedBaseWord);
      }
    }

    let prepickedFallbackWord = rowPickedFallbackWordsByStrategy.get(strategy);
    if (
      !prepickedBaseWord &&
      !prepickedFallbackWord &&
      fallbackSourceSentenceText.trim().length > 0 &&
      subtitlesSourceLang.toLowerCase() !== effectiveBaseLang.toLowerCase()
    ) {
      prepickedFallbackWord = pickWordFromSentence(fallbackSourceSentenceText, strategy);
      if (prepickedFallbackWord) {
        rowPickedFallbackWordsByStrategy.set(strategy, prepickedFallbackWord);
      }
    }

    const resolvedPair = await resolveZeroKnowledgeWordTranslation({
      baseSentence: baseSentenceText,
      targetSentence: rawText,
      baseLang: effectiveBaseLang,
      targetLang: l.code,
      strategy,
      prepickedBaseWord,
      fallbackBaseSentence: fallbackSourceSentenceText,
      fallbackBaseLang: subtitlesSourceLang,
      prepickedFallbackWord,
      translateFn,
    });

    if (isCancelled?.()) {
      return { hasPlayableOutput: false, playableLangs: [], wordEntriesByLang };
    }

    const built = buildWordTranslationUtterances(resolvedPair, lastSpokenWordSource);
    const utterances = built.utterances.filter((u) => hasSpeakableTtsText(u.text));
    const nextLastSpokenSourceWord = built.nextLastSpokenSourceWord;

    if (utterances.length === 0) {
      continue;
    }

    lastSpokenWordSource = nextLastSpokenSourceWord;
    wordEntriesByLang.set(l.code, {
      langCode: l.code,
      strategy,
      effectiveBaseLang,
      baseSentenceText,
      fallbackSourceSentenceText,
      rawText,
      resolvedPair,
      utterances,
      nextLastSpokenSourceWord,
    });
    playableLangs.push(l);
  }

  return {
    hasPlayableOutput: playableLangs.length > 0,
    playableLangs,
    wordEntriesByLang,
  };
}
