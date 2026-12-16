export type AppSurfaceMode = "user" | "developer";

export const SURFACE_MODE_STORAGE_KEY = "yt_app_surface_mode_v1";

/**
 * Resolves the active surface mode ("user" vs "developer").
 * Explicit URL overrides (`?surface=user|developer`, `?ui=user|developer`, `?mode=user|expert|beginner`, `?debug=true`)
 * take precedence over persisted localStorage choice, defaulting to "developer" when unset.
 */
export function resolveInitialSurfaceMode(search?: string): AppSurfaceMode {
  const rawSearch =
    typeof search === "string"
      ? search
      : typeof window !== "undefined"
        ? window.location.search
        : "";

  if (rawSearch) {
    try {
      const params = new URLSearchParams(rawSearch);
      const surface = (params.get("surface") || params.get("ui") || "").toLowerCase();
      if (surface === "user") return "user";
      if (surface === "developer" || surface === "dev") return "developer";

      const mode = (params.get("mode") || "").toLowerCase();
      if (mode === "user") return "user";
      if (mode === "expert" || mode === "beginner" || mode === "advanced") {
        return "developer";
      }

      const debug = (params.get("debug") || "").toLowerCase();
      if (debug === "true") return "developer";
    } catch {
      // ignore malformed search string
    }
  }

  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(SURFACE_MODE_STORAGE_KEY);
      if (stored === "user" || stored === "developer") {
        return stored;
      }
    } catch {
      // ignore storage errors
    }
  }

  return "developer";
}

export function saveSurfaceMode(mode: AppSurfaceMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SURFACE_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("surface") || params.has("ui") || params.get("mode") === "user") {
      params.set("surface", mode);
      params.delete("ui");
      if (params.get("mode") === "user" && mode === "developer") {
        params.delete("mode");
      }
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  } catch {
    // ignore history errors
  }
}
