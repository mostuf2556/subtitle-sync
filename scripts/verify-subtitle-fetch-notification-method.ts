import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  formatSubtitleFetchMethodBadge,
  getSubtitleFetchChannel,
  buildSubtitleFetchAnnouncement,
} from "../src/utils/subtitleFetchAnnouncement";
import {
  notifySubtitleFetch,
  subscribeSubtitleNotification,
  dismissSubtitleNotification,
  type SubtitleFetchNotification,
} from "../src/utils/subtitleNotificationManager";

function main() {
  // 1. Badge labels & channel mapping
  assert.equal(formatSubtitleFetchMethodBadge("server"), "Server");
  assert.equal(formatSubtitleFetchMethodBadge("session"), "Client · Session");
  assert.equal(formatSubtitleFetchMethodBadge("anon"), "Client · Anon");
  assert.equal(formatSubtitleFetchMethodBadge("direct"), "Client · Direct");
  assert.equal(formatSubtitleFetchMethodBadge("interception"), "Client · Intercepted");
  assert.equal(formatSubtitleFetchMethodBadge("cache"), "Cache");
  assert.equal(formatSubtitleFetchMethodBadge("fixture"), "Fixture");
  assert.equal(formatSubtitleFetchMethodBadge("manual"), "Manual");

  assert.equal(getSubtitleFetchChannel("server"), "server");
  assert.equal(getSubtitleFetchChannel("session"), "client");
  assert.equal(getSubtitleFetchChannel("anon"), "client");
  assert.equal(getSubtitleFetchChannel("direct"), "client");
  assert.equal(getSubtitleFetchChannel("interception"), "client");
  assert.equal(getSubtitleFetchChannel("cache"), "cache");

  // 2. Notification manager stores method, derived channel, cue count, and details
  let latest: SubtitleFetchNotification | null = null;
  const unsub = subscribeSubtitleNotification((n) => {
    latest = n;
  });

  notifySubtitleFetch(
    "completed",
    buildSubtitleFetchAnnouncement({
      languageName: "Spanish",
      langCode: "es",
      method: "server",
    }),
    "es",
    "Spanish",
    { method: "server", cuesCount: 42, details: "mode: tlang · proxy" },
  );

  assert.ok(latest, "Notification must be delivered to subscribers");
  assert.equal(latest.method, "server");
  assert.equal(latest.channel, "server");
  assert.equal(latest.cuesCount, 42);
  assert.equal(latest.details, "mode: tlang · proxy");

  notifySubtitleFetch("completed", "French subtitles fetched via client with session", "fr", "French", {
    method: "session",
    cuesCount: 18,
    details: "mode: lang",
  });
  assert.equal(latest.method, "session");
  assert.equal(latest.channel, "client");
  assert.equal(latest.cuesCount, 18);
  assert.equal(latest.details, "mode: lang");

  dismissSubtitleNotification();
  unsub();

  // 3. Static checks for SubtitleFetchToast & index.tsx wiring
  const root = process.cwd();
  const toastSrc = fs.readFileSync(path.join(root, "src/components/SubtitleFetchToast.tsx"), "utf8");
  const indexSrc = fs.readFileSync(path.join(root, "src/routes/index.tsx"), "utf8");

  assert.ok(
    toastSrc.includes('data-testid="subtitle-fetch-toast-method-badge"') &&
      toastSrc.includes("data-fetch-channel") &&
      toastSrc.includes('data-testid="subtitle-fetch-toast-details"'),
    "SubtitleFetchToast must render method badge, fetch channel attribute, and details line",
  );
  assert.ok(
    indexSrc.includes("<SubtitleFetchToast\n            floating={true}") ||
      indexSrc.includes("floating={true}"),
    "Main SubtitleFetchToast in index.tsx must render floating={true}",
  );
  assert.ok(
    indexSrc.includes('details: "mode: tlang · proxy"') &&
      indexSrc.includes("details: winnerDetails"),
    "index.tsx must pass server/client method & mode metadata into notifySubtitleFetch",
  );

  console.log("PASS: verify-subtitle-fetch-notification-method (all assertions passed)");
}

main();
