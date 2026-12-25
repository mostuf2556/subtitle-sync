export const FLOATING_ENLARGE_DURATION_STORAGE_KEY = "yt_floating_enlarge_duration_sec_v1";
export const DEFAULT_FLOATING_ENLARGE_DURATION_SEC = 5;
export const MIN_FLOATING_ENLARGE_DURATION_SEC = 0;
export const MAX_FLOATING_ENLARGE_DURATION_SEC = 30;

export const FLOATING_ENLARGE_DURATION_CHANGED_EVENT = "yt:floating-enlarge-duration-changed";
export const FLOATING_BUTTONS_ENLARGE_EVENT = "yt:floating-buttons-enlarge";

export function clampFloatingEnlargeDurationSec(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_FLOATING_ENLARGE_DURATION_SEC;
  }
  const rounded = Math.round(value * 10) / 10;
  return Math.min(
    MAX_FLOATING_ENLARGE_DURATION_SEC,
    Math.max(MIN_FLOATING_ENLARGE_DURATION_SEC, rounded),
  );
}

export function getFloatingEnlargeDurationSec(): number {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_FLOATING_ENLARGE_DURATION_SEC;
  }
  try {
    const raw = window.localStorage.getItem(FLOATING_ENLARGE_DURATION_STORAGE_KEY);
    if (raw === null || raw.trim() === "") {
      return DEFAULT_FLOATING_ENLARGE_DURATION_SEC;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return DEFAULT_FLOATING_ENLARGE_DURATION_SEC;
    }
    return clampFloatingEnlargeDurationSec(parsed);
  } catch {
    return DEFAULT_FLOATING_ENLARGE_DURATION_SEC;
  }
}

export function setFloatingEnlargeDurationSec(seconds: number): number {
  const clamped = clampFloatingEnlargeDurationSec(seconds);
  if (typeof window !== "undefined") {
    try {
      window.localStorage?.setItem(FLOATING_ENLARGE_DURATION_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage quota or access errors
    }
    try {
      window.dispatchEvent(
        new CustomEvent<{ seconds: number }>(FLOATING_ENLARGE_DURATION_CHANGED_EVENT, {
          detail: { seconds: clamped },
        }),
      );
    } catch {
      // Ignore event dispatch errors in restricted environments
    }
  }
  return clamped;
}

export function subscribeFloatingEnlargeDuration(callback: (seconds: number) => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleCustom = (event: Event) => {
    const customEvent = event as CustomEvent<{ seconds?: number }>;
    const next =
      typeof customEvent.detail?.seconds === "number"
        ? clampFloatingEnlargeDurationSec(customEvent.detail.seconds)
        : getFloatingEnlargeDurationSec();
    callback(next);
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === FLOATING_ENLARGE_DURATION_STORAGE_KEY) {
      callback(getFloatingEnlargeDurationSec());
    }
  };
  window.addEventListener(FLOATING_ENLARGE_DURATION_CHANGED_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(FLOATING_ENLARGE_DURATION_CHANGED_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

export function triggerFloatingButtonsEnlarge(overrideDurationSec?: number): number {
  const durationSec =
    overrideDurationSec !== undefined
      ? clampFloatingEnlargeDurationSec(overrideDurationSec)
      : getFloatingEnlargeDurationSec();
  if (durationSec <= 0) {
    return 0;
  }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent<{ durationSec: number }>(FLOATING_BUTTONS_ENLARGE_EVENT, {
          detail: { durationSec },
        }),
      );
    } catch {
      // Ignore event dispatch errors in restricted environments
    }
  }
  return durationSec;
}

export function subscribeFloatingButtonsEnlarge(
  callback: (durationSec: number) => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleEnlarge = (event: Event) => {
    const customEvent = event as CustomEvent<{ durationSec?: number }>;
    const durationSec =
      typeof customEvent.detail?.durationSec === "number"
        ? clampFloatingEnlargeDurationSec(customEvent.detail.durationSec)
        : getFloatingEnlargeDurationSec();
    if (durationSec > 0) {
      callback(durationSec);
    }
  };
  window.addEventListener(FLOATING_BUTTONS_ENLARGE_EVENT, handleEnlarge);
  return () => {
    window.removeEventListener(FLOATING_BUTTONS_ENLARGE_EVENT, handleEnlarge);
  };
}
