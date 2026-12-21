import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildSubtitleFetchAnnouncement,
  describeSubtitleFetchMethod,
  getSubtitleFetchChannel,
} from "../src/utils/subtitleFetchAnnouncement.ts";

console.log("=== Verify Task 494: TTS Announcement — Server vs Client Fetch ===");

// 1. Unit tests for helper labels & channel mapping
assert.equal(describeSubtitleFetchMethod("server"), "via server");
assert.equal(describeSubtitleFetchMethod("anon"), "via client anonymously");
assert.equal(describeSubtitleFetchMethod("session"), "via client with session");
assert.equal(describeSubtitleFetchMethod("cache"), "from cache");
assert.equal(describeSubtitleFetchMethod("direct"), "via client directly");
assert.equal(describeSubtitleFetchMethod("interception"), "via client from video captions");
assert.equal(describeSubtitleFetchMethod(undefined), "");

assert.equal(getSubtitleFetchChannel("server"), "server");
assert.equal(getSubtitleFetchChannel("anon"), "client");
assert.equal(getSubtitleFetchChannel("session"), "client");
assert.equal(getSubtitleFetchChannel("direct"), "client");
assert.equal(getSubtitleFetchChannel("interception"), "client");
assert.equal(getSubtitleFetchChannel("cache"), "cache");
assert.equal(getSubtitleFetchChannel(undefined), null);

assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "Spanish (Español)", method: "server" }),
  "Spanish subtitles fetched via server",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "Hebrew (עברית)", method: "anon" }),
  "Hebrew subtitles fetched via client anonymously",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "Arabic", method: "session" }),
  "Arabic subtitles fetched via client with session",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "French", method: "direct" }),
  "French subtitles fetched via client directly",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "German", method: "interception" }),
  "German subtitles fetched via client from video captions",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "English", method: "cache" }),
  "English subtitles fetched from cache",
);
assert.equal(
  buildSubtitleFetchAnnouncement({ languageName: "Russian" }),
  "Russian subtitles fetched",
);

// 2. Integration wiring checks in src/routes/index.tsx
const indexSrc = fs.readFileSync(path.resolve("src/routes/index.tsx"), "utf8");
assert.ok(
  indexSrc.includes("buildSubtitleFetchAnnouncement"),
  "src/routes/index.tsx must import and use buildSubtitleFetchAnnouncement",
);
assert.ok(
  indexSrc.includes('method: "server"'),
  "src/routes/index.tsx must announce server fetch method",
);
assert.ok(
  indexSrc.includes('result.winner.send === "session" ? "session" : "anon"'),
  "src/routes/index.tsx must distinguish session vs anonymous client fetch method",
);
assert.ok(
  indexSrc.includes('method: "cache"'),
  "src/routes/index.tsx must announce cache fetch method",
);
assert.ok(
  indexSrc.includes('method: "interception"'),
  "src/routes/index.tsx must announce interception fetch method",
);
assert.ok(
  indexSrc.includes("handleSaveTrackFromUrl(langCode, parsed, inputUrl, fetchedVia)"),
  "handleFetchTableUrl must pass fetchedVia ('server' or 'direct') to handleSaveTrackFromUrl",
);
assert.ok(
  indexSrc.includes("fetchMethod: SubtitleFetchMethod"),
  "YouTube API track fetch must track server vs client fetchMethod and announce it",
);

console.log("PASS: Task 494 TTS announcement for server vs client fetch verified.");
