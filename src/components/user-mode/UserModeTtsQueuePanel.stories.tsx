import type { Meta, StoryObj } from "@storybook/react-vite";
import { UserModeTtsQueuePanel } from "./UserModeTtsQueuePanel";

const meta: Meta<typeof UserModeTtsQueuePanel> = {
  title: "Components/UserModeTtsQueuePanel",
  component: UserModeTtsQueuePanel,
  args: {
    videoId: "L2Ryrr6txwA",
    baseLanguage: "en",
    spokenLanguages: ["es", "he"],
    languageNames: { en: "English", es: "Spanish", he: "Hebrew" },
    primaryTtsLang: "es",
    ttsRatios: { es: 1, he: 2 },
    activeRowIndex: 1,
    speakingRow: 1,
    speakingLang: "es",
    rows: [
      {
        start: 1000,
        end: 3500,
        texts: {
          en: "First sentence already played.",
          es: "Primera frase ya reproducida.",
          he: "המשפט הראשון כבר נוגן.",
        },
      },
      {
        start: 4000,
        end: 7000,
        texts: {
          en: "Second sentence playing now.",
          es: "Segunda frase reproduciéndose ahora.",
          he: "המשפט השני מתנגן כעת.",
        },
      },
      {
        start: 8000,
        end: 11000,
        texts: {
          en: "Third sentence coming up next.",
          es: "Tercera frase a continuación.",
          he: "המשפט השלישי מגיע בקרוב.",
        },
      },
    ],
    historyOverride: [
      {
        id: "h-1",
        timestamp: Date.now() - 15000,
        formattedTime: new Date(Date.now() - 15000).toISOString(),
        videoId: "L2Ryrr6txwA",
        videoTitle: "Demo",
        videoTimeSec: 1,
        rowIndex: 0,
        sentence: "First sentence already played.",
        playedText: "Primera frase ya reproducida.",
        spokenLang: "es",
        baseLang: "en",
        translationText: "Primera frase ya reproducida.",
        translationLang: "es",
        ttsProvider: "native",
        source: "auto_playback",
      },
    ],
    onSeekSec: () => {},
    onSpeakText: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof UserModeTtsQueuePanel>;

export const Default: Story = {};
