import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { BottomLogViewer } from "./BottomLogViewer";
import {
  logBuffer,
  logStateMachineAction,
  logError,
  logInfo,
  logWarn,
  logSync,
  logTTS,
  logNetwork,
} from "@/utils/logBuffer";
import type { LogFilterLevel, LogGroupMode } from "@/utils/logViewerHelpers";

const meta: Meta<typeof BottomLogViewer> = {
  title: "Components/BottomLogViewer",
  component: BottomLogViewer,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Universal activity and state machine log viewer with folded-by-default messages, consecutive repeat collapsing (×N), multi-dimension grouping (Level / Category / Event), routine noise hiding, Issues spotlight, and chronological Around-Issue context inspection.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof BottomLogViewer>;

const LogViewerWrapper: React.FC<{
  defaultExpanded?: boolean;
  defaultGroupMode?: LogGroupMode;
  defaultFilterLevel?: LogFilterLevel;
  defaultHideNoise?: boolean;
  defaultCollapseRepeats?: boolean;
  defaultContextAroundLatest?: boolean;
}> = ({
  defaultExpanded,
  defaultGroupMode,
  defaultFilterLevel,
  defaultHideNoise,
  defaultCollapseRepeats,
  defaultContextAroundLatest,
}) => {
  React.useEffect(() => {
    logBuffer.clear();
    logStateMachineAction("INIT_STORYBOOK_SESSION", { mode: "storybook", status: "ready" });
    logInfo("Subtitles", "Subtitles stream initialized for sample video");
    logSync("Video playhead tick synchronized", { driftMs: 4, cueIndex: 3 });
    logSync("Video playhead tick synchronized", { driftMs: 3, cueIndex: 3 });
    logSync("Video playhead tick synchronized", { driftMs: 2, cueIndex: 4 });
    logStateMachineAction("PLAYER_STATE_CHANGED", { state: "PLAYING", code: 1 });
    logStateMachineAction("PLAYER_STATE_CHANGED", { state: "PLAYING", code: 1 });
    logTTS("Queued TTS utterance for row 3", { lang: "he", rate: 0.9 });
    logNetwork({
      category: "TimedText",
      url: "https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=en",
      status: 200,
      duration: 142,
      message: "Fetched English captions",
    });
    logStateMachineAction("TTS_UNJUSTIFIED_DELAY", { elapsedMs: 4200, cueIndex: 4 });
    logWarn("TTS-Play", "Fallback voice selected because requested locale voice is missing", {
      requestedLang: "he-IL",
      fallback: "tts3",
    });
    logError("PlaybackEngine", "Playback paused: waiting for TTS voice synthesis", {
      cueIndex: 4,
      reason: "timeout",
    });
    logInfo("Recovery", "Retrying synthesis queue after timeout", { attempt: 2 });
    logSync("Video playhead tick synchronized", { driftMs: 2, cueIndex: 4 });
  }, []);

  return (
    <div className="flex flex-col min-h-[380px] justify-end bg-background p-4 border border-border rounded-xl">
      <div className="flex-1 p-4 text-xs text-muted-foreground">
        Simulated page contents above bottom log element. Consecutive duplicate chatter collapses
        into ×N rows, routine chatter hides under Hide Noise, and groups switch cleanly between
        Level, Category, and Event.
      </div>
      <BottomLogViewer
        defaultExpanded={defaultExpanded}
        defaultGroupMode={defaultGroupMode}
        defaultFilterLevel={defaultFilterLevel}
        defaultHideNoise={defaultHideNoise}
        defaultCollapseRepeats={defaultCollapseRepeats}
        defaultContextAroundLatest={defaultContextAroundLatest}
      />
    </div>
  );
};

export const Collapsed: Story = {
  render: () => <LogViewerWrapper defaultExpanded={false} />,
};

export const ExpandedWithRecords: Story = {
  render: () => <LogViewerWrapper defaultExpanded={true} />,
};

export const CollapsedRepeatsAndNoiseHidden: Story = {
  render: () => (
    <LogViewerWrapper
      defaultExpanded={true}
      defaultHideNoise={true}
      defaultCollapseRepeats={true}
    />
  ),
};

export const GroupedByTypeNoiseHidden: Story = {
  render: () => <LogViewerWrapper defaultExpanded={true} defaultGroupMode="byType" />,
};

export const GroupedByCategory: Story = {
  render: () => <LogViewerWrapper defaultExpanded={true} defaultGroupMode="byCategory" />,
};

export const GroupedByEventMessage: Story = {
  render: () => <LogViewerWrapper defaultExpanded={true} defaultGroupMode="byMessage" />,
};

export const ContextAroundIssue: Story = {
  render: () => <LogViewerWrapper defaultExpanded={true} defaultContextAroundLatest={true} />,
};
