export type DeveloperMenuMode = "full" | "filtered";

export const DEV_MENU_MODE_STORAGE_KEY = "yt_dev_menu_mode_v1";

/**
 * Resolves which Developer Mode menu profile is active:
 * - "full": uses all current menus unchanged (default for backward compatibility)
 * - "filtered": keeps frequently used menus visible and folds rarely used options behind an unfold button
 *
 * Explicit URL param (`?dev_menus=full|filtered`) takes precedence over localStorage.
 */
export function resolveInitialDeveloperMenuMode(search?: string): DeveloperMenuMode {
  const rawSearch =
    typeof search === "string"
      ? search
      : typeof window !== "undefined"
        ? window.location.search
        : "";

  if (rawSearch) {
    try {
      const params = new URLSearchParams(rawSearch);
      const devMenus = (params.get("dev_menus") || "").trim().toLowerCase();
      if (devMenus === "filtered" || devMenus === "clean") return "filtered";
      if (devMenus === "full" || devMenus === "all") return "full";
    } catch {
      // ignore malformed search string
    }
  }

  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(DEV_MENU_MODE_STORAGE_KEY);
      if (stored === "full" || stored === "filtered") {
        return stored;
      }
    } catch {
      // ignore storage errors
    }
  }

  return "full";
}

export function saveDeveloperMenuMode(mode: DeveloperMenuMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEV_MENU_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("dev_menus")) {
      params.set("dev_menus", mode);
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  } catch {
    // ignore history errors
  }
}
