import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hasSpeakableTtsSelection } from "../src/lib/playback-preferences";

const activeLanguages = ["en", "ru", "es"];

assert.equal(
  hasSpeakableTtsSelection(activeLanguages, ["en"], "en"),
  false,
  "A saved base-language-only selection must not count as a speakable target",
);
assert.equal(
  hasSpeakableTtsSelection(activeLanguages, ["ru"], "en"),
  true,
  "A selected non-base target must count as speakable",
);
assert.equal(
  hasSpeakableTtsSelection(activeLanguages, ["ru"], "en", ["ru"]),
  false,
  "A blacklisted target must not suppress fallback to another eligible target",
);
assert.equal(
  hasSpeakableTtsSelection(activeLanguages, [], "en"),
  false,
  "An empty spoken-language selection must use the existing target fallback",
);

const routeSource = fs.readFileSync(
  path.resolve(process.cwd(), "src/routes/index.tsx"),
  "utf8",
);
assert.match(
  routeSource,
  /eligibleLanguages\.length === 0 && !hasSpeakableSelection && orderedLangs\.length > 0/,
  "Normal playback must fall back when no selected language is speakable",
);
assert.match(
  routeSource,
  /setSpoken\(recoveredSpoken\);/,
  "Fallback playback must repair the persisted TTS-play selection and checkbox state",
);
assert.match(
  routeSource,
  /hasSpeakableTtsSelection\(\s*curOrdered\.map/,
  "TTS-play re-enable recovery must share the same speakable-selection rule",
);

console.log("PASS: target-language TTS fallback handles stale base-only selections.");
