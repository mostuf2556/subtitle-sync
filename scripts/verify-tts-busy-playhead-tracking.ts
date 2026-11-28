import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { detectManualProgressBarSeek } from "../src/lib/playback-seek-coordinator";

const isSeek = (params: { ms: number; lastMs: number; wallElapsedMs: number }) =>
  detectManualProgressBarSeek({
    ...params,
    playbackRate: 1,
    isBusyForTts: true,
    isAudioTrackMode: false,
  });

assert.equal(
  isSeek({ ms: 12_500, lastMs: 10_000, wallElapsedMs: 2_500 }),
  false,
  "A delayed browser tick matching normal forward playhead movement during TTS is not a seek",
);
assert.equal(
  isSeek({ ms: 30_000, lastMs: 10_000, wallElapsedMs: 500 }),
  true,
  "A large forward scrub during TTS is still detected",
);
assert.equal(
  isSeek({ ms: 8_000, lastMs: 10_000, wallElapsedMs: 500 }),
  true,
  "A large backward scrub during TTS is still detected",
);

let lastMs = 10_000;
for (const ms of [10_700, 11_400, 12_100, 12_800]) {
  assert.equal(
    isSeek({ ms, lastMs, wallElapsedMs: 700 }),
    false,
    "Small consecutive browser playhead ticks during TTS must not accumulate into a false seek",
  );
  lastMs = ms;
}

const route = fs.readFileSync(path.resolve(process.cwd(), "src/routes/index.tsx"), "utf8");
assert.match(
  route,
  /if \(busy\.current\) \{[\s\S]*?lastMs\.current = ms;\s*return;/,
  "The playback polling loop must refresh its playhead baseline after each non-seek TTS tick",
);

console.log("PASS: TTS busy playhead drift no longer triggers same-row seek retries.");
