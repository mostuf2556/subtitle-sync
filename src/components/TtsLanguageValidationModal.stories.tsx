import React, { useState } from "react";
import { TtsLanguageValidationModal } from "./TtsLanguageValidationModal";
import { Button } from "@/components/ui/button";
import type { TtsLanguageScanReport } from "@/utils/selectedLanguageTtsValidator";

export default {
  title: "Components/TtsLanguageValidationModal",
  component: TtsLanguageValidationModal,
};

const MOCK_ANDROID_MIXED_REPORT: TtsLanguageScanReport = {
  scannedAt: Date.now(),
  platform: "android",
  hasNativeBridge: true,
  engineReady: true,
  defaultEngine: "com.google.android.tts",
  defaultEngineLabel: "Speech Recognition & Synthesis from Google",
  availableEngines: [
    {
      name: "com.google.android.tts",
      label: "Speech Recognition & Synthesis from Google",
    },
  ],
  summary: {
    total: 3,
    pass: 1,
    warning: 0,
    missingData: 1,
    unsupported: 1,
    error: 0,
    needsAttention: 2,
  },
  results: [
    {
      code: "en",
      name: "English",
      ttsTag: "en-US",
      roles: ["base"],
      isBlacklisted: false,
      rate: 1.0,
      selectedVoiceUri: null,
      status: "pass",
      statusLabel: "Ready",
      headline: "English ready with 2 Android voices.",
      details: "Speech Recognition & Synthesis from Google · Locale en-US · en-us-x-sfg-local",
      voicesCount: 2,
      localVoicesCount: 2,
      networkVoicesCount: 0,
      voiceNames: ["en-us-x-sfg-local"],
      localeTag: "en-US",
      fixSuggestions: [
        'English (en) is ready on Speech Recognition & Synthesis from Google. Use "Test Speak" to confirm audible output.',
      ],
      recommendedAndroidApp: {
        label: "Open TTS Engine Settings",
        packageName: "com.google.android.tts",
        mode: "tts_settings",
      },
    },
    {
      code: "he",
      name: "Hebrew",
      ttsTag: "he-IL",
      roles: ["target", "spoken", "primary"],
      isBlacklisted: false,
      rate: 0.9,
      selectedVoiceUri: null,
      status: "missing_data",
      statusLabel: "Missing Voice Data",
      headline: "Android TTS lacks offline voice data for Hebrew (iw-IL).",
      details: "Speech Recognition & Synthesis from Google returned LANG_MISSING_DATA (0 voices).",
      voicesCount: 0,
      localVoicesCount: 0,
      networkVoicesCount: 0,
      voiceNames: [],
      localeTag: "iw-IL",
      fixSuggestions: [
        "Download the offline voice pack for Hebrew (he) in Android Text-to-Speech settings.",
        'Tap "Download Voice Data" or open Speech Recognition & Synthesis from Google → Install voice data → choose Hebrew.',
      ],
      recommendedAndroidApp: {
        label: "Install Hebrew Voice Data",
        packageName: "install_tts_data",
        mode: "install_tts_data",
      },
    },
    {
      code: "uk",
      name: "Ukrainian",
      ttsTag: "uk-UA",
      roles: ["target"],
      isBlacklisted: false,
      rate: 1.0,
      selectedVoiceUri: null,
      status: "unsupported",
      statusLabel: "Not Supported",
      headline: "Ukrainian (uk-UA) is not supported by Speech Recognition & Synthesis from Google.",
      details: "Switch engine or install voice support in Android TTS Settings.",
      voicesCount: 0,
      localVoicesCount: 0,
      networkVoicesCount: 0,
      voiceNames: [],
      localeTag: "uk-UA",
      fixSuggestions: [
        "Active engine does not support Ukrainian (uk).",
        'Open Android TTS Settings and switch Preferred engine to "Speech Recognition & Synthesis from Google" (com.google.android.tts).',
      ],
      recommendedAndroidApp: {
        label: "Open Speech Recognition & Synthesis from Google",
        packageName: "com.google.android.tts",
        mode: "app",
      },
    },
  ],
};

export const AndroidMixedResults: React.FC = () => {
  const [open, setOpen] = useState(true);
  return (
    <div className="p-4 space-y-3">
      <Button onClick={() => setOpen(true)}>Open Selected Languages TTS Validation</Button>
      <TtsLanguageValidationModal
        open={open}
        onOpenChange={setOpen}
        baseLanguage="en"
        primaryTtsLang="he"
        targetLanguages={["he", "uk"]}
        spokenLanguages={{ he: true, uk: true }}
        isAndroid
        initialReport={MOCK_ANDROID_MIXED_REPORT}
        autoScanOnOpen={false}
      />
    </div>
  );
};
