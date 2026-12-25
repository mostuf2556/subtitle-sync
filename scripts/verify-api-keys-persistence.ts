/**
 * Verification Script for Prompt 261: Persistent API Keys Across App Installs
 */

import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import {
  API_KEY_STORAGE_KEYS,
  isApiKeyStorageKey,
  serializeApiKeysSnapshotJson,
  serializeStorageToSnapshotJson,
  setupAndroidLocalStoragePersistence,
} from "../src/lib/android-local-storage";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

console.log("=== Verifying Persistent API Keys Across App Installs ===");

// 1. Key classification and priority ordering
for (const k of API_KEY_STORAGE_KEYS) {
  assert.strictEqual(isApiKeyStorageKey(k), true, `${k} must be recognized as API key`);
}
assert.strictEqual(isApiKeyStorageKey("yt_favorite_languages"), false);

const s = new MemoryStorage();
s.setItem("aaa_misc", "123");
s.setItem("yt_speak_api_token_v1", "tok-test-1");
s.setItem("yt_provider_api_key_v1", "prov-test-2");
s.setItem("yt_openrouter_api_key", "or-test-3");
const fullSnap = JSON.parse(serializeStorageToSnapshotJson(s)!) as { entries: Record<string, string> };
const keys = Object.keys(fullSnap.entries);
assert.ok(keys.indexOf("yt_speak_api_token_v1") < keys.indexOf("aaa_misc"));
assert.ok(keys.indexOf("yt_provider_api_key_v1") < keys.indexOf("aaa_misc"));

// Dedicated API key snapshot omits non-key entries and supports allowEmpty for clears
const apiSnap = JSON.parse(serializeApiKeysSnapshotJson(s)!) as { entries: Record<string, string> };
assert.deepStrictEqual(Object.keys(apiSnap.entries).sort(), [
  "yt_openrouter_api_key",
  "yt_provider_api_key_v1",
  "yt_speak_api_token_v1",
]);
const emptyStorage = new MemoryStorage();
assert.strictEqual(serializeApiKeysSnapshotJson(emptyStorage, false), null);
const emptyAllowed = JSON.parse(serializeApiKeysSnapshotJson(emptyStorage, true)!) as {
  entries: Record<string, string>;
};
assert.deepStrictEqual(emptyAllowed.entries, {});
console.log("✅ Step 1 PASS: API key classification, priority sorting, and snapshot serialization");

// 2. Startup hydration & immediate (non-debounced) sync on save/remove
let savedApiKeysBackup = JSON.stringify({
  version: 1,
  updatedAt: Date.now() - 1000,
  entries: {
    yt_openrouter_api_key: "sk-or-reinstalled-key",
    yt_speak_api_token_v1: "sk-speak-reinstalled-token",
  },
});
let apiSaveCalls = 0;

const prevWindow = (globalThis as Record<string, unknown>).window;
const prevDocument = (globalThis as Record<string, unknown>).document;
const prevStorage = (globalThis as Record<string, unknown>).Storage;

try {
  class MockStorageProto {}
  MockStorageProto.prototype.setItem = function (this: MemoryStorage, k: string, v: string) {
    MemoryStorage.prototype.setItem.call(this, k, v);
  };
  MockStorageProto.prototype.removeItem = function (this: MemoryStorage, k: string) {
    MemoryStorage.prototype.removeItem.call(this, k);
  };
  MockStorageProto.prototype.clear = function (this: MemoryStorage) {
    MemoryStorage.prototype.clear.call(this);
  };
  const mockLocal = new MemoryStorage();
  Object.setPrototypeOf(mockLocal, MockStorageProto.prototype);
  (mockLocal as unknown as { map: Map<string, string> }).map = new Map<string, string>();
  mockLocal.getItem = MemoryStorage.prototype.getItem;
  mockLocal.key = MemoryStorage.prototype.key;
  Object.defineProperty(mockLocal, "length", {
    get() {
      return (this as unknown as { map: Map<string, string> }).map.size;
    },
  });

  (globalThis as Record<string, unknown>).Storage = MockStorageProto;
  (globalThis as Record<string, unknown>).document = { visibilityState: "visible" };
  (globalThis as Record<string, unknown>).window = {
    localStorage: mockLocal,
    addEventListener: () => {},
    AndroidNativeShell: {
      isNativeShell: () => true,
      showToast: () => {},
      readApiKeysBackup: () => savedApiKeysBackup,
      saveApiKeysBackup: (json: string) => {
        apiSaveCalls++;
        savedApiKeysBackup = json;
        return true;
      },
      readLocalStorageBackup: () => "",
      saveLocalStorageBackup: () => true,
    },
  };

  const boot = setupAndroidLocalStoragePersistence();
  assert.strictEqual(boot.restoredCount, 2, "Both API keys must hydrate on startup");
  assert.strictEqual(mockLocal.getItem("yt_openrouter_api_key"), "sk-or-reinstalled-key");
  assert.strictEqual(mockLocal.getItem("yt_speak_api_token_v1"), "sk-speak-reinstalled-token");

  const callsBeforeSave = apiSaveCalls;
  mockLocal.setItem("yt_provider_api_key_v1", "sk-provider-new");
  assert.strictEqual(
    apiSaveCalls,
    callsBeforeSave + 1,
    "Saving an API key must flush synchronously without debounce",
  );
  const parsedAfterSave = JSON.parse(savedApiKeysBackup) as { entries: Record<string, string> };
  assert.strictEqual(parsedAfterSave.entries.yt_provider_api_key_v1, "sk-provider-new");

  mockLocal.removeItem("yt_provider_api_key_v1");
  const parsedAfterRemove = JSON.parse(savedApiKeysBackup) as { entries: Record<string, string> };
  assert.strictEqual(
    "yt_provider_api_key_v1" in parsedAfterRemove.entries,
    false,
    "Intentional API key removal must immediately update backup so it does not restore later",
  );
} finally {
  if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
  else (globalThis as Record<string, unknown>).window = prevWindow;
  if (prevDocument === undefined) delete (globalThis as Record<string, unknown>).document;
  else (globalThis as Record<string, unknown>).document = prevDocument;
  if (prevStorage === undefined) delete (globalThis as Record<string, unknown>).Storage;
  else (globalThis as Record<string, unknown>).Storage = prevStorage;
}
console.log("✅ Step 2 PASS: Startup hydration and immediate non-debounced save/remove verified");

// 3. Static contract checks across types, MainActivity.kt, and ADB scripts
const root = process.cwd();
const typesTs = fs.readFileSync(path.resolve(root, "src/types.ts"), "utf-8");
assert.ok(typesTs.includes("saveApiKeysBackup?: (snapshotJson: string) => boolean;"));
assert.ok(typesTs.includes("readApiKeysBackup?: () => string;"));

const mainKt = fs.readFileSync(
  path.resolve(root, "android-shell/app/src/main/java/com/ytviewer/app/MainActivity.kt"),
  "utf-8",
);
for (const marker of [
  "PREFS_API_KEYS_BACKUP",
  "KEY_API_KEYS_SNAPSHOT",
  "API_KEYS_BACKUP_FILENAME",
  "fun persistApiKeysSnapshot(",
  "fun loadBestApiKeysSnapshot(",
  "fun stripApiKeysFromSnapshot(",
  "fun saveApiKeysBackup(",
  "fun readApiKeysBackup(",
  "extFile.writeText(stripApiKeysFromSnapshot(snapshotJson)",
]) {
  assert.ok(mainKt.includes(marker), `MainActivity.kt missing: ${marker}`);
}

for (const scriptName of ["update.apk.sh", "install-apk.sh"]) {
  const src = fs.readFileSync(path.resolve(root, scriptName), "utf-8");
  assert.ok(src.includes("files/api_keys_backup.json"), `${scriptName} must preserve api_keys_backup.json`);
  assert.ok(src.includes("umask 077"), `${scriptName} must restrict temp API key backup file permissions`);
}
console.log("✅ Step 3 PASS: Types, private Android backup, external mirror stripping, and APK scripts verified");
