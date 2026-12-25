/**
 * Android WebView localStorage Cross-Installation Persistence Bridge
 *
 * Ensures WebView localStorage (and especially user-provided API keys) survives
 * Android APK updates, WebView storage clears, and signature/downgrade collision
 * reinstalls (via dedicated app-private SharedPreferences, filesDir backups,
 * Android Auto Backup rules, and ADB run-as).
 */

export interface LocalStorageSnapshotPayload {
  version: 1;
  updatedAt: number;
  entries: Record<string, string>;
}

/**
 * Canonical set of localStorage keys that hold user-entered API keys/tokens.
 * These are persisted synchronously into a dedicated app-private backup store
 * (`yt_viewer_api_keys_backup` / `filesDir/api_keys_backup.json`) so they
 * survive app updates and reinstalls without ever touching public storage.
 */
export const API_KEY_STORAGE_KEYS: readonly string[] = [
  "yt_openrouter_api_key",
  "yt_openrouter_api_key_v1",
  "yt_alternative_tts_lovable_api_key_v1",
  "yt_speak_api_token_v1",
  "yt_provider_api_key_v1",
];

const API_KEY_STORAGE_KEY_SET: ReadonlySet<string> = new Set(API_KEY_STORAGE_KEYS);

const MAX_VALUE_LENGTH_BYTES = 512 * 1024; // 512 KB cap per entry
const MAX_TOTAL_SNAPSHOT_BYTES = 3 * 1024 * 1024; // 3 MB safety cap for SharedPreferences + JSON file
const SYNC_DEBOUNCE_MS = 350;

let isBridgeInstalled = false;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Returns true if the given localStorage key stores a user API key or token.
 */
export function isApiKeyStorageKey(key: string): boolean {
  return API_KEY_STORAGE_KEY_SET.has(key);
}

function isPrioritySettingsKey(key: string): boolean {
  return (
    isApiKeyStorageKey(key) ||
    key.startsWith("yt_app_settings") ||
    key.startsWith("yt_vsettings_") ||
    key.startsWith("yt_parser_settings") ||
    key.startsWith("yt_floating_") ||
    key.startsWith("yt_tts_") ||
    key.startsWith("yt_openrouter_") ||
    key.startsWith("yt_alternative_tts_") ||
    key.startsWith("subtitle_sync_")
  );
}

/**
 * Parses either a wrapped LocalStorageSnapshotPayload or a flat key-value JSON map.
 */
export function parseLocalStorageBackupJson(raw: string): Record<string, string> | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) return null;

  try {
    const parsed = JSON.parse(trimmed) as Partial<LocalStorageSnapshotPayload> &
      Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const source =
      "entries" in parsed && parsed.entries && typeof parsed.entries === "object"
        ? (parsed.entries as Record<string, unknown>)
        : (parsed as Record<string, unknown>);

    const result: Record<string, string> = {};
    for (const [key, val] of Object.entries(source)) {
      if (typeof key === "string" && typeof val === "string") {
        if (key === "version" || key === "updatedAt") continue;
        result[key] = val;
      }
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

/**
 * Serializes only the user's API keys/tokens into a compact dedicated snapshot.
 * Includes empty `entries: {}` when requested so intentional key clears persist
 * across app restarts/reinstalls instead of restoring stale keys.
 */
export function serializeApiKeysSnapshotJson(storage: Storage, allowEmpty = false): string | null {
  try {
    const entries: Record<string, string> = {};
    for (const key of API_KEY_STORAGE_KEYS) {
      const value = storage.getItem(key);
      if (typeof value === "string" && value.trim().length > 0) {
        entries[key] = value;
      }
    }
    if (!allowEmpty && Object.keys(entries).length === 0) {
      return null;
    }
    const payload: LocalStorageSnapshotPayload = {
      version: 1,
      updatedAt: Date.now(),
      entries,
    };
    return JSON.stringify(payload);
  } catch {
    return null;
  }
}

/**
 * Serializes current Storage entries into a compact LocalStorageSnapshotPayload JSON string.
 * Prioritizes API keys and core app/user settings keys if storage contains large transient caches.
 */
export function serializeStorageToSnapshotJson(storage: Storage): string | null {
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (typeof k === "string" && k.length > 0) {
        keys.push(k);
      }
    }
    if (keys.length === 0) return null;

    // Sort priority user settings (and API keys) first so size caps never drop core preferences
    keys.sort((a, b) => {
      const pa = isPrioritySettingsKey(a) ? 0 : 1;
      const pb = isPrioritySettingsKey(b) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return a.localeCompare(b);
    });

    const entries: Record<string, string> = {};
    let totalBytes = 64;
    for (const key of keys) {
      const value = storage.getItem(key);
      if (typeof value !== "string") continue;
      if (value.length > MAX_VALUE_LENGTH_BYTES) continue;
      const entryCost = key.length + value.length + 8;
      if (totalBytes + entryCost > MAX_TOTAL_SNAPSHOT_BYTES) continue;
      entries[key] = value;
      totalBytes += entryCost;
    }

    if (Object.keys(entries).length === 0) return null;
    const payload: LocalStorageSnapshotPayload = {
      version: 1,
      updatedAt: Date.now(),
      entries,
    };
    return JSON.stringify(payload);
  } catch {
    return null;
  }
}

/**
 * Synchronously hydrates missing localStorage keys from a serialized native backup JSON string.
 * Existing local keys are preserved; only missing keys are restored.
 */
export function restoreStorageFromBackupJson(
  storage: Storage,
  rawBackupJson: string,
  setItemFn?: (key: string, value: string) => void,
): number {
  const entries = parseLocalStorageBackupJson(rawBackupJson);
  if (!entries) return 0;

  let restoredCount = 0;
  const writer = setItemFn || ((k: string, v: string) => storage.setItem(k, v));

  for (const [key, value] of Object.entries(entries)) {
    try {
      if (storage.getItem(key) === null) {
        writer(key, value);
        restoredCount++;
      }
    } catch {
      // Ignore quota or restricted storage write errors per key
    }
  }
  return restoredCount;
}

/**
 * Immediately flushes only API key entries to AndroidNativeShell's dedicated
 * app-private backup store (zero debounce).
 */
export function flushAndroidApiKeysBackup(allowEmpty = false): boolean {
  if (typeof window === "undefined") return false;
  const shell = window.AndroidNativeShell;
  if (!shell?.saveApiKeysBackup) return false;

  try {
    const json = serializeApiKeysSnapshotJson(window.localStorage, allowEmpty);
    if (!json) return false;
    return Boolean(shell.saveApiKeysBackup(json));
  } catch {
    return false;
  }
}

/**
 * Flushes current window.localStorage to AndroidNativeShell native persistence.
 */
export function flushAndroidLocalStorageBackup(): boolean {
  if (typeof window === "undefined") return false;
  const shell = window.AndroidNativeShell;
  if (!shell?.saveLocalStorageBackup) return false;

  try {
    const json = serializeStorageToSnapshotJson(window.localStorage);
    if (!json) return false;
    return Boolean(shell.saveLocalStorageBackup(json));
  } catch {
    return false;
  }
}

function scheduleBackupFlush(): void {
  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
  }
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    flushAndroidLocalStorageBackup();
  }, SYNC_DEBOUNCE_MS);
}

/**
 * Runs synchronously at client startup before React initializes:
 * 1. Restores missing API keys from the dedicated app-private native API keys store first.
 * 2. Restores missing localStorage entries from AndroidNativeShell backup (if running inside Android APK).
 * 3. Wraps Storage mutations on window.localStorage to persist API keys immediately (no debounce)
 *    and keep native backups up to date across installations.
 */
export function setupAndroidLocalStoragePersistence(): {
  restoredCount: number;
  hookInstalled: boolean;
} {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return { restoredCount: 0, hookInstalled: false };
  }

  const shell = window.AndroidNativeShell;
  let restoredCount = 0;

  const nativeSetItem = Storage.prototype.setItem;
  const nativeRemoveItem = Storage.prototype.removeItem;
  const nativeClear = Storage.prototype.clear;

  // 1. Dedicated app-private API keys backup hydration (highest priority)
  let hadDedicatedApiKeysBackup = false;
  if (shell?.readApiKeysBackup) {
    try {
      const apiBackupRaw = shell.readApiKeysBackup();
      if (apiBackupRaw && apiBackupRaw.trim().startsWith("{")) {
        hadDedicatedApiKeysBackup = true;
        restoredCount += restoreStorageFromBackupJson(window.localStorage, apiBackupRaw, (k, v) =>
          nativeSetItem.call(window.localStorage, k, v),
        );
      }
    } catch {
      // Keep app boot resilient even if bridge read fails
    }
  }

  // 2. Full localStorage snapshot hydration
  if (shell?.readLocalStorageBackup) {
    try {
      const backupRaw = shell.readLocalStorageBackup();
      if (backupRaw && backupRaw.trim().startsWith("{")) {
        restoredCount += restoreStorageFromBackupJson(window.localStorage, backupRaw, (k, v) =>
          nativeSetItem.call(window.localStorage, k, v),
        );
      } else if (window.localStorage.length > 0 && shell.saveLocalStorageBackup) {
        // Seed native backup immediately when upgrading from an older APK with existing WebView storage
        flushAndroidLocalStorageBackup();
      }
    } catch {
      // Keep app boot resilient even if bridge read fails
    }
  }

  // 3. Seed dedicated API keys backup if upgrading from an older APK that only had localStorage/full backup
  if (!hadDedicatedApiKeysBackup && shell?.saveApiKeysBackup) {
    flushAndroidApiKeysBackup(false);
  }

  if (restoredCount > 0) {
    if (shell?.saveLocalStorageBackup) {
      flushAndroidLocalStorageBackup();
    }
    if (shell?.saveApiKeysBackup) {
      flushAndroidApiKeysBackup(false);
    }
  }

  if (!isBridgeInstalled && (shell?.saveLocalStorageBackup || shell?.saveApiKeysBackup)) {
    isBridgeInstalled = true;

    Storage.prototype.setItem = function (key: string, value: string): void {
      nativeSetItem.call(this, key, value);
      if (this === window.localStorage) {
        if (isApiKeyStorageKey(key)) {
          flushAndroidApiKeysBackup(true);
          flushAndroidLocalStorageBackup();
        } else {
          scheduleBackupFlush();
        }
      }
    };

    Storage.prototype.removeItem = function (key: string): void {
      nativeRemoveItem.call(this, key);
      if (this === window.localStorage) {
        if (isApiKeyStorageKey(key)) {
          flushAndroidApiKeysBackup(true);
          flushAndroidLocalStorageBackup();
        } else {
          scheduleBackupFlush();
        }
      }
    };

    Storage.prototype.clear = function (): void {
      // Snapshot API keys before clearing? No: intentional clear should clear backup as well.
      nativeClear.call(this);
      if (this === window.localStorage) {
        flushAndroidApiKeysBackup(true);
        scheduleBackupFlush();
      }
    };

    window.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flushAndroidApiKeysBackup(false);
        flushAndroidLocalStorageBackup();
      }
    });
    window.addEventListener("pagehide", () => {
      flushAndroidApiKeysBackup(false);
      flushAndroidLocalStorageBackup();
    });
    window.addEventListener("beforeunload", () => {
      flushAndroidApiKeysBackup(false);
      flushAndroidLocalStorageBackup();
    });
  }

  return { restoredCount, hookInstalled: isBridgeInstalled };
}
