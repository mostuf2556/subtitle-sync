import type { Meta, StoryObj } from "@storybook/react-vite";
import { TtsStartupStatusAlert } from "./TtsStartupStatusAlert";
import type { TtsLanguageScanReport } from "@/utils/selectedLanguageTtsValidator";

const baseReport: TtsLanguageScanReport = {
  scannedAt: Date.now(),
  platform: "android",
  hasNativeBridge: true,
  engineReady: false,
  defaultEngine: "com.google.android.tts",
  defaultEngineLabel: "Speech Services by Google",
  availableEngines: [],
  summary: {
    total: 2,
    pass: 0,
    warning: 0,
    missingData: 1,
    unsupported: 0,
    error: 1,
    needsAttention: 2,
  },
  results: [
    {
      code: "en",
      name: "English",
      ttsTag: "en-US",
      roles: ["base"],
      isBlacklisted: false,
      rate: 1,
      selectedVoiceUri: null,
      status: "error",
      statusLabel: "Not Ready",
      headline: "Android TextToSpeech engine is not initialized or missing.",
      details: "Cold start binding failed.",
      voicesCount: 0,
      localVoicesCount: 0,
      networkVoicesCount: 0,
      voiceNames: [],
      localeTag: "en-US",
      fixSuggestions: ["Tap Retry TTS"],
      recommendedAndroidApp: {
        label: "Speech Services",
        packageName: "com.google.android.tts",
        mode: "tts_settings",
      },
    },
  ],
};

const meta: Meta<typeof TtsStartupStatusAlert> = {
  title: "Components/TtsStartupStatusAlert",
  component: TtsStartupStatusAlert,
  args: {
    onRetry: () => {},
    onOpenDetails: () => {},
    onDismiss: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof TtsStartupStatusAlert>;

export const EngineNotReady: Story = {
  args: {
    report: baseReport,
  },
};

export const MissingVoiceWarning: Story = {
  args: {
    report: {
      ...baseReport,
      engineReady: true,
      summary: {
        ...baseReport.summary,
        pass: 1,
        error: 0,
        warning: 1,
        missingData: 0,
        needsAttention: 1,
      },
      results: [
        {
          ...baseReport.results[0],
          code: "he",
          name: "Hebrew",
          status: "warning",
          statusLabel: "Warning",
        },
      ],
    },
  },
};
