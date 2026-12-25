import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Minimal browser/localStorage shim for Node verification
const store = new Map<string, string>();
const listeners = new Map<string, Set<EventListener>>();

const fakeWindow = {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  },
  addEventListener: (type: string, listener: EventListener) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(listener);
  },
  removeEventListener: (type: string, listener: EventListener) => {
    listeners.get(type)?.delete(listener);
  },
  dispatchEvent: (event: Event) => {
    for (const listener of listeners.get(event.type) ?? []) {
      listener(event);
    }
    return true;
  },
};

(globalThis as unknown as { window: typeof fakeWindow }).window = fakeWindow;

async function main() {
  const prefs = await import("../src/utils/floatingButtonPreferences");
  const backup = await import("../src/utils/settingsBackupManager");

  // 1. Default duration is 5 seconds
  store.clear();
  assert.equal(
    prefs.getFloatingEnlargeDurationSec(),
    5,
    "Default floating button enlarge duration must be 5 seconds",
  );

  // 2. Invalid stored values fall back to default 5s
  store.set(prefs.FLOATING_ENLARGE_DURATION_STORAGE_KEY, "not-a-number");
  assert.equal(prefs.getFloatingEnlargeDurationSec(), 5, "Invalid stored value must fall back to 5s");

  // 3. Clamping behavior
  assert.equal(prefs.clampFloatingEnlargeDurationSec(-5), 0);
  assert.equal(prefs.clampFloatingEnlargeDurationSec(99), 30);
  assert.equal(prefs.clampFloatingEnlargeDurationSec(Number.NaN), 5);
  assert.equal(prefs.clampFloatingEnlargeDurationSec(2.5), 2.5);

  // 4. Auto-save persistence + subscriber notification
  const seenDurations: number[] = [];
  const unsubscribeDuration = prefs.subscribeFloatingEnlargeDuration((sec) => {
    seenDurations.push(sec);
  });
  const saved = prefs.setFloatingEnlargeDurationSec(8);
  assert.equal(saved, 8);
  assert.equal(store.get(prefs.FLOATING_ENLARGE_DURATION_STORAGE_KEY), "8");
  assert.equal(prefs.getFloatingEnlargeDurationSec(), 8);
  assert.deepEqual(seenDurations, [8]);
  unsubscribeDuration();

  // 5. Exportable preference key (not excluded as video data)
  assert.equal(
    backup.isExportablePreferenceKey(prefs.FLOATING_ENLARGE_DURATION_STORAGE_KEY),
    true,
    "Floating enlarge duration key must be included in preference-only exports",
  );

  // 6. Enlarge event trigger & disabled (0s) behavior
  const enlargeEvents: number[] = [];
  const unsubscribeEnlarge = prefs.subscribeFloatingButtonsEnlarge((sec) => {
    enlargeEvents.push(sec);
  });
  assert.equal(prefs.triggerFloatingButtonsEnlarge(), 8);
  assert.deepEqual(enlargeEvents, [8]);

  prefs.setFloatingEnlargeDurationSec(0);
  assert.equal(prefs.triggerFloatingButtonsEnlarge(), 0);
  assert.deepEqual(enlargeEvents, [8], "Duration 0 must disable enlarge event emission");

  prefs.setFloatingEnlargeDurationSec(5);
  assert.equal(prefs.triggerFloatingButtonsEnlarge(), 5);
  assert.deepEqual(enlargeEvents, [8, 5]);
  unsubscribeEnlarge();

  // 7. Static wiring & parity checks
  const root = process.cwd();
  const pauseBtn = fs.readFileSync(
    path.join(root, "src/components/FloatingDraggablePauseButton.tsx"),
    "utf8",
  );
  const errorBtn = fs.readFileSync(
    path.join(root, "src/components/FloatingErrorButton.tsx"),
    "utf8",
  );
  const indexRoute = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");
  const beginnerPrefs = fs.readFileSync(
    path.join(root, "src/components/beginner/tabs/BeginnerPreferencesTab.tsx"),
    "utf8",
  );

  assert.ok(
    pauseBtn.includes("triggerFloatingButtonsEnlarge()"),
    "FloatingDraggablePauseButton must trigger enlarge on single click",
  );
  assert.ok(
    pauseBtn.includes("subscribeFloatingButtonsEnlarge") &&
      pauseBtn.includes("subscribeFloatingEnlargeDuration"),
    "FloatingDraggablePauseButton must subscribe to enlarge and duration updates",
  );
  assert.ok(
    pauseBtn.includes('data-enlarged={isEnlarged ? "true" : "false"}'),
    "FloatingDraggablePauseButton must expose data-enlarged attribute",
  );
  assert.ok(
    pauseBtn.includes("h-12 w-12") && pauseBtn.includes("rounded-full"),
    "FloatingDraggablePauseButton must preserve h-12 w-12 rounded-full styling",
  );
  assert.ok(
    pauseBtn.includes("clearTimeout(enlargeTimerRef.current)"),
    "FloatingDraggablePauseButton must clean up enlarge timer",
  );
  assert.ok(
    pauseBtn.includes('data-size-ratio={isEnlarged ? "0.75" : "0.5"}') &&
      pauseBtn.includes("h-6 min-w-6") &&
      pauseBtn.includes("h-9 min-w-9"),
    "Floating settings button must be 50% (h-6/24px) at rest and 75% (h-9/36px) when touched/enlarged",
  );
  assert.ok(
    pauseBtn.includes('isEnlarged ? "h-5 w-5" : "h-3.5 w-3.5"'),
    "Floating settings SlidersHorizontal icon must scale cleanly when enlarged",
  );

  assert.ok(
    errorBtn.includes("subscribeFloatingButtonsEnlarge") &&
      errorBtn.includes("triggerFloatingButtonsEnlarge()"),
    "FloatingErrorButton must participate in synchronized floating button enlargement",
  );
  assert.ok(
    errorBtn.includes('data-enlarged={isEnlarged ? "true" : "false"}'),
    "FloatingErrorButton must expose data-enlarged attribute",
  );

  assert.ok(
    indexRoute.includes("<FloatingButtonEnlargeSettingCard"),
    "Advanced Mode settings must mount FloatingButtonEnlargeSettingCard",
  );
  assert.ok(
    beginnerPrefs.includes("<FloatingButtonEnlargeSettingCard"),
    "Beginner Mode settings must mount FloatingButtonEnlargeSettingCard for parity",
  );

  console.log("PASS: verify-floating-button-enlarge (all assertions passed)");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
