import { isLanguageSpoken, isTtsSpeakableLanguage } from "@/lib/playback-preferences";
import { subtitleLanguageIdentity } from "@/utils/subtitleLanguageColumns";

/**
 * Checks whether a language code (or its canonical alias such as he/iw/il)
 * is already present in a Set of spoken language codes for a row section.
 */
export function hasSpokenLanguageEntry(
  alreadySpoken: ReadonlySet<string>,
  langCode: string,
): boolean {
  if (!langCode || alreadySpoken.size === 0) return false;
  if (alreadySpoken.has(langCode)) return true;
  const targetIdentity = subtitleLanguageIdentity(langCode);
  for (const entry of alreadySpoken) {
    if (subtitleLanguageIdentity(entry) === targetIdentity) {
      return true;
    }
  }
  return false;
}

/**
 * Toggles a language in the spoken list using alias-aware matching so he/iw/il
 * or dialect variants never get stuck enabled or duplicated.
 */
export function toggleSpokenLanguageList(spoken: readonly string[], langCode: string): string[] {
  const code = (langCode || "").trim();
  if (!code) return [...spoken];
  const targetIdentity = subtitleLanguageIdentity(code);
  if (isLanguageSpoken(code, [...spoken])) {
    return spoken.filter((entry) => subtitleLanguageIdentity(entry) !== targetIdentity);
  }
  return [...spoken, code];
}

export interface ReconcileSpokenParams {
  prevSpoken: readonly string[];
  baseLanguage: string;
  autoRemovedByBase: ReadonlySet<string>;
  eligibleRestoreCodes: readonly string[];
}

export interface ReconcileSpokenResult {
  nextSpoken: string[];
  changed: boolean;
  nextAutoRemoved: Set<string>;
}

/**
 * Keeps `baseLanguage` excluded from active `spoken` state without permanently
 * discarding either:
 * 1) languages temporarily blacklisted (blacklist is enforced at runtime), or
 * 2) languages that temporarily matched `baseLanguage` during track loading
 *    before the final default/King-of-Comma base language settled.
 */
export function reconcileSpokenForBaseLanguage({
  prevSpoken,
  baseLanguage,
  autoRemovedByBase,
  eligibleRestoreCodes,
}: ReconcileSpokenParams): ReconcileSpokenResult {
  const nextAutoRemoved = new Set(autoRemovedByBase);
  const nextSpoken: string[] = [];

  for (const lang of prevSpoken) {
    // Pass [] for blacklist so temporary blacklisting never deletes the user's spoken toggle.
    if (isTtsSpeakableLanguage(lang, baseLanguage, [])) {
      nextSpoken.push(lang);
    } else if (lang) {
      nextAutoRemoved.add(lang);
    }
  }

  for (const code of Array.from(nextAutoRemoved)) {
    if (!isTtsSpeakableLanguage(code, baseLanguage, [])) continue;
    nextAutoRemoved.delete(code);
    const isStillSelected = eligibleRestoreCodes.some(
      (candidate) => subtitleLanguageIdentity(candidate) === subtitleLanguageIdentity(code),
    );
    if (isStillSelected && !isLanguageSpoken(code, nextSpoken)) {
      nextSpoken.push(code);
    }
  }

  const changed =
    nextSpoken.length !== prevSpoken.length ||
    nextSpoken.some((code, index) => code !== prevSpoken[index]);

  return { nextSpoken, changed, nextAutoRemoved };
}

/**
 * Returns whether a previously exhausted section can still be skipped at the
 * current TTS eligibility revision.
 */
export function isSectionExhaustedAtRevision(
  sectionId: string,
  playedRecords: ReadonlySet<string>,
  sectionRevisions: ReadonlyMap<string, number>,
  currentRevision: number,
): boolean {
  if (!sectionId || !playedRecords.has(sectionId)) return false;
  return sectionRevisions.get(sectionId) === currentRevision;
}
