import type { Row } from "@/types";
import {
  getLanguageTtsRatio,
  isLanguageEligibleForTtsWithRole,
  isTtsSpeakableLanguage,
  resolveEffectivePrimaryTtsLang,
  getEffectiveLanguageMaxWords,
  getEffectiveLanguageSkipIncomplete,
} from "@/lib/playback-preferences";
import { subtitleTextForColumn } from "@/lib/subtitles";
import {
  countWords,
  isCompleteSentence,
  isSentenceWithinWordLimit,
} from "@/utils/newSubtitlesParser";
import type { TtsPlayHistoryEntry } from "@/utils/ttsPlayHistory";

export type TtsQueueItemStatus = "played" | "playing" | "upcoming";

export interface TtsPlaybackQueueItem {
  id: string;
  rowIndex: number;
  startSec: number;
  endSec: number;
  langCode: string;
  langName: string;
  isPrimary: boolean;
  baseText: string;
  textToSpeak: string;
  status: TtsQueueItemStatus;
  playedViaHistory: boolean;
  playedAt?: number;
}

export interface BuildTtsPlaybackQueueParams {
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
  historyEntries: readonly TtsPlayHistoryEntry[];
}

export interface TtsPlaybackQueueResult {
  items: TtsPlaybackQueueItem[];
  counts: {
    total: number;
    played: number;
    playing: number;
    upcoming: number;
  };
}

function isSameLang(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const na = a.toLowerCase().split("-")[0];
  const nb = b.toLowerCase().split("-")[0];
  if (na === nb) return true;
  if ((na === "he" && nb === "iw") || (na === "iw" && nb === "he")) return true;
  return false;
}

function isBlacklistedLang(
  langCode: string,
  blacklist?: Record<string, boolean> | string[],
): boolean {
  if (!blacklist) return false;
  if (Array.isArray(blacklist)) {
    return blacklist.some((c) => isSameLang(c, langCode));
  }
  return Boolean(blacklist[langCode]);
}

/**
 * Builds an ordered list of past (played), current (playing), and future (upcoming)
 * TTS-play records for the active video, using the same eligibility rules as SubtitleRow.
 */
export function buildTtsPlaybackQueue(params: BuildTtsPlaybackQueueParams): TtsPlaybackQueueResult {
  const {
    rows,
    videoId,
    baseLanguage,
    spokenLanguages,
    languageNames = {},
    ttsRatios = {},
    ttsBlacklist,
    maxWordsPerSentence,
    skipIncompleteSentences = false,
    languageMaxWords,
    languageSkipIncomplete,
    activeRowIndex,
    speakingRow,
    speakingLang,
    historyEntries,
  } = params;

  const uniqueSpoken = Array.from(new Set(spokenLanguages.filter(Boolean)));
  const blacklistArr = Array.isArray(ttsBlacklist)
    ? ttsBlacklist
    : ttsBlacklist
      ? Object.keys(ttsBlacklist).filter((k) => ttsBlacklist[k])
      : undefined;
  const resolvedPrimary = resolveEffectivePrimaryTtsLang({
    primaryLang: params.primaryTtsLang,
    spoken: uniqueSpoken,
    baseLanguage,
    blacklist: blacklistArr,
  });
  const primaryRatio = resolvedPrimary ? getLanguageTtsRatio(ttsRatios, resolvedPrimary) : 1;

  // Map video-scoped history records by rowIndex + normalized lang
  const videoHistory = videoId ? historyEntries.filter((entry) => entry.videoId === videoId) : [];
  const historyByRowLang = new Map<string, TtsPlayHistoryEntry>();
  for (const entry of videoHistory) {
    if (entry.rowIndex >= 0) {
      const key = `${entry.rowIndex}::${entry.spokenLang.toLowerCase().split("-")[0]}`;
      const existing = historyByRowLang.get(key);
      if (!existing || entry.timestamp > existing.timestamp) {
        historyByRowLang.set(key, entry);
      }
    }
  }

  const items: TtsPlaybackQueueItem[] = [];
  const effectiveCursorRow =
    speakingRow >= 0 ? speakingRow : activeRowIndex >= 0 ? activeRowIndex : -1;

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
    const row = rows[rowIdx];
    const baseText = (
      subtitleTextForColumn(row, baseLanguage) ||
      Object.values(row.texts || {})[0] ||
      ""
    ).trim();
    const sourceWordCount = baseText ? countWords(baseText) : 0;

    for (const langCode of uniqueSpoken) {
      if (isBlacklistedLang(langCode, ttsBlacklist)) continue;
      if (!isTtsSpeakableLanguage(langCode, baseLanguage, blacklistArr)) continue;

      const textToSpeak = (subtitleTextForColumn(row, langCode) || "").trim();
      const sourceTextForCheck = textToSpeak || baseText;
      if (!sourceTextForCheck) continue;

      const effMaxWords = getEffectiveLanguageMaxWords(
        langCode,
        languageMaxWords,
        maxWordsPerSentence,
      );
      if (effMaxWords > 0) {
        const withinWords = baseText
          ? sourceWordCount <= effMaxWords
          : isSentenceWithinWordLimit(sourceTextForCheck, effMaxWords);
        if (!withinWords) {
          continue;
        }
      }

      const effSkipIncomplete = getEffectiveLanguageSkipIncomplete(
        langCode,
        languageSkipIncomplete,
        skipIncompleteSentences,
      );
      if (effSkipIncomplete && !isCompleteSentence(sourceTextForCheck)) {
        continue;
      }

      const ratio = getLanguageTtsRatio(ttsRatios, langCode);
      const isEligible = isLanguageEligibleForTtsWithRole({
        rowIdx,
        langCode,
        ratio,
        primaryLang: resolvedPrimary,
        primaryRatio,
        blacklist: blacklistArr,
      });
      if (!isEligible) continue;

      const normLang = langCode.toLowerCase().split("-")[0];
      const historyMatch =
        historyByRowLang.get(`${rowIdx}::${normLang}`) ||
        (normLang === "he" ? historyByRowLang.get(`${rowIdx}::iw`) : undefined);

      const isCurrentlyPlaying = speakingRow === rowIdx && isSameLang(speakingLang, langCode);
      const playedViaHistory = Boolean(historyMatch);
      const isBeforeCursor = effectiveCursorRow >= 0 && rowIdx < effectiveCursorRow;

      let status: TtsQueueItemStatus = "upcoming";
      if (isCurrentlyPlaying) {
        status = "playing";
      } else if (playedViaHistory || isBeforeCursor) {
        status = "played";
      }

      items.push({
        id: `queue-${rowIdx}-${langCode}`,
        rowIndex: rowIdx,
        startSec: Math.max(0, (row.start || 0) / 1000),
        endSec: Math.max(0, (row.end || 0) / 1000),
        langCode,
        langName: languageNames[langCode] || langCode,
        isPrimary: resolvedPrimary ? isSameLang(resolvedPrimary, langCode) : false,
        baseText,
        textToSpeak: textToSpeak || baseText,
        status,
        playedViaHistory,
        playedAt: historyMatch?.timestamp,
      });
    }
  }

  let played = 0;
  let playing = 0;
  let upcoming = 0;
  for (const item of items) {
    if (item.status === "played") played += 1;
    else if (item.status === "playing") playing += 1;
    else upcoming += 1;
  }

  return {
    items,
    counts: {
      total: items.length,
      played,
      playing,
      upcoming,
    },
  };
}
