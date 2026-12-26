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

export interface RecoverSpeakableTargetParams {
  preferredTargets: readonly string[];
  orderedCodes: readonly string[];
  baseLanguage: string;
  blacklist: readonly string[];
  hasTextForCode?: (code: string) => boolean;
}

/**
 * Picks the first non-blacklisted, non-source language code that can be spoken
 * when TTS-Play is enabled/resumed with an empty or un-speakable `spoken` list.
 */
export function recoverSpeakableTargetCode({
  preferredTargets,
  orderedCodes,
  baseLanguage,
  blacklist,
  hasTextForCode,
}: RecoverSpeakableTargetParams): string | null {
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const raw of [...preferredTargets, ...orderedCodes]) {
    const code = (raw || "").trim();
    if (!code) continue;
    const id = subtitleLanguageIdentity(code);
    if (seen.has(id)) continue;
    seen.add(id);
    candidates.push(code);
  }

  for (const code of candidates) {
    if (!isTtsSpeakableLanguage(code, baseLanguage, [...blacklist])) continue;
    if (hasTextForCode && !hasTextForCode(code)) continue;
    return code;
  }
  return null;
}

export interface ValidateAllLanguagesTtsParams {
  candidateCodes: readonly string[];
  currentSpoken: readonly string[];
  baseLanguage: string;
  blacklist: readonly string[];
  hasTextForCode?: (code: string) => boolean;
}

export interface ValidateAllLanguagesTtsResult {
  allCodes: string[];
  validCodes: string[];
  readyWithTextCodes: string[];
  missingTextCodes: string[];
  blacklistedCodes: string[];
  baseLanguageCodes: string[];
  nextSpoken: string[];
  spokenChanged: boolean;
  recoveredAll: boolean;
}

/**
 * Validates TTS eligibility across all candidate languages (alias-safe),
 * classifies each language, and ensures `nextSpoken` contains speakable
 * validated languages (preserving an existing valid selection, or enabling
 * all validated ready languages when `currentSpoken` has no speakable entry).
 */
export function validateAllLanguagesForTtsPlay({
  candidateCodes,
  currentSpoken,
  baseLanguage,
  blacklist,
  hasTextForCode,
}: ValidateAllLanguagesTtsParams): ValidateAllLanguagesTtsResult {
  const seen = new Set<string>();
  const allCodes: string[] = [];
  for (const raw of [...currentSpoken, ...candidateCodes]) {
    const code = (raw || "").trim();
    if (!code) continue;
    const id = subtitleLanguageIdentity(code);
    if (seen.has(id)) continue;
    seen.add(id);
    allCodes.push(code);
  }

  const baseId = baseLanguage ? subtitleLanguageIdentity(baseLanguage) : "";
  const validCodes: string[] = [];
  const readyWithTextCodes: string[] = [];
  const missingTextCodes: string[] = [];
  const blacklistedCodes: string[] = [];
  const baseLanguageCodes: string[] = [];

  for (const code of allCodes) {
    if (baseId && subtitleLanguageIdentity(code) === baseId) {
      baseLanguageCodes.push(code);
      continue;
    }
    if (!isTtsSpeakableLanguage(code, baseLanguage, [...blacklist])) {
      blacklistedCodes.push(code);
      continue;
    }
    validCodes.push(code);
    if (!hasTextForCode || hasTextForCode(code)) {
      readyWithTextCodes.push(code);
    } else {
      missingTextCodes.push(code);
    }
  }

  const validSpokenNow = currentSpoken.filter(
    (code) =>
      code &&
      isTtsSpeakableLanguage(code, baseLanguage, [...blacklist]) &&
      (!hasTextForCode || hasTextForCode(code)),
  );

  let nextSpoken: string[];
  let recoveredAll = false;

  if (validSpokenNow.length > 0) {
    // Keep user's explicit spoken selection (minus baseLanguage entries), preserving temporarily blacklisted codes.
    nextSpoken = currentSpoken.filter((code) => isTtsSpeakableLanguage(code, baseLanguage, []));
  } else {
    const recoveryPool = readyWithTextCodes.length > 0 ? readyWithTextCodes : validCodes;
    nextSpoken = [...recoveryPool];
    recoveredAll = recoveryPool.length > 0;
  }

  const spokenChanged =
    nextSpoken.length !== currentSpoken.length ||
    nextSpoken.some((code, index) => code !== currentSpoken[index]);

  return {
    allCodes,
    validCodes,
    readyWithTextCodes,
    missingTextCodes,
    blacklistedCodes,
    baseLanguageCodes,
    nextSpoken,
    spokenChanged,
    recoveredAll,
  };
}
