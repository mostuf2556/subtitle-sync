import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const panelSrc = fs.readFileSync(
  path.resolve(process.cwd(), "src/components/ListeningGamePanel.tsx"),
  "utf8",
);
const selectedHandler = panelSrc.match(
  /const handlePlaySelectedList = useCallback\(\(\) => \{([\s\S]*?)\n {2}\}, \[/,
)?.[1];

assert.ok(selectedHandler, "The selected-list playback handler must exist");
assert.match(
  selectedHandler,
  /activeListFilter === "words"[\s\S]*?handlePlayAllWords\(\)/,
  "Selecting Words must start word playback",
);
assert.match(
  selectedHandler,
  /activeListFilter === "sentences"[\s\S]*?handlePlayAllSentences\(\)/,
  "Selecting Sentences must start sentence playback",
);
assert.match(
  selectedHandler,
  /handlePlayAllBoth\(\)/,
  "Selecting Both must start combined playback",
);
assert.match(
  selectedHandler,
  /isPlayingAll !== null[\s\S]*?stopSequentialPlayback\(true\)/,
  "The selected-list button must stop whichever list is currently playing",
);
assert.match(panelSrc, /data-testid="listening-play-selected-btn"/);
assert.match(
  panelSrc,
  /const playbackButtonLabel = isPlayingAll[\s\S]*?Listen \$\{playbackListLabels\[activeListFilter\]\}/,
);
assert.match(panelSrc, /disabled=\{isPlayingAll === null && !selectedListHasItems\}/);
assert.doesNotMatch(panelSrc, /data-testid="listening-play-all-both-btn"/);

console.log("PASS: Listening playback follows the selected list and its label.");
