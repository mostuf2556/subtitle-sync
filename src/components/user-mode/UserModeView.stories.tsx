import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { UserModeView, type UserModeViewProps } from "./UserModeView";
import type { Row } from "@/types";
import type { AppSurfaceMode } from "@/utils/surfaceMode";

const SAMPLE_ROWS: Row[] = [
  {
    start: 0,
    end: 4200,
    texts: {
      en: "Welcome back! Today we are learning natural everyday phrases together.",
      es: "¡Bienvenidos de nuevo! Hoy aprendemos frases cotidianas naturales juntos.",
      he: "ברוכים השבים! היום נלמד ביטויים יומיומיים טבעיים יחד.",
    },
  },
  {
    start: 4200,
    end: 8900,
    texts: {
      en: "Tap any word to hear its pronunciation clearly at your own pace.",
      es: "Toca cualquier palabra para escuchar su pronunciación con claridad a tu propio ritmo.",
      he: "הקישו על כל מילה כדי לשמוע את ההגייה שלה בבירור בקצב שלכם.",
    },
  },
  {
    start: 8900,
    end: 13500,
    texts: {
      en: "Switch anytime between clean User Mode and full Developer Mode.",
      es: "Cambia en cualquier momento entre el Modo Usuario limpio y el Modo Desarrollador completo.",
      he: "עברו בכל עת בין מצב משתמש נקי למצב מפתח מלא.",
    },
  },
];

const meta: Meta<typeof UserModeView> = {
  title: "Components/UserModeView",
  component: UserModeView,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "Thin, intuitive, App-Store-grade consumer interface for watching videos with synced bilingual subtitles and tap-to-pronounce voice support.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof UserModeView>;

const InteractiveStoryWrapper: React.FC<Partial<UserModeViewProps>> = (props) => {
  const [surfaceMode, setSurfaceMode] = useState<AppSurfaceMode>("user");
  const [isVideoPlaying, setIsVideoPlaying] = useState(props.isVideoPlaying ?? false);
  const [activeRowIndex, setActiveRowIndex] = useState(props.activeRowIndex ?? 1);
  const [activeTargetLanguage, setActiveTargetLanguage] = useState(
    props.activeTargetLanguage ?? "es",
  );
  const [selectedTargetLanguages, setSelectedTargetLanguages] = useState(["es", "he"]);
  const [isTtsPlayEnabled, setIsTtsPlayEnabled] = useState(props.isTtsPlayEnabled ?? true);
  const [rate, setRate] = useState(1.0);
  const [theme, setTheme] = useState<"light" | "dark" | "dark-blue">("light");
  const [currentTimeSec, setCurrentTimeSec] = useState(5.4);

  const rows = props.rows ?? SAMPLE_ROWS;

  return (
    <div className={theme === "light" ? "" : "dark"}>
      <UserModeView
        surfaceMode={surfaceMode}
        onSurfaceModeChange={setSurfaceMode}
        videoId="L2Ryrr6txwA"
        videoTitle="Guitar Lesson · Natural Everyday English"
        videoAuthor="JustinGuitar"
        playerSlot={
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white/80 text-sm">
            Video Player Stage
          </div>
        }
        isVideoPlaying={isVideoPlaying}
        currentTimeSec={currentTimeSec}
        durationSec={180}
        onTogglePlay={() => setIsVideoPlaying((p) => !p)}
        onSeekSec={(sec) => {
          setCurrentTimeSec(sec);
          const found = rows.findIndex((r) => sec * 1000 >= r.start && sec * 1000 <= r.end);
          if (found >= 0) setActiveRowIndex(found);
        }}
        onPrevSentence={() => setActiveRowIndex((idx) => Math.max(0, idx - 1))}
        onNextSentence={() => setActiveRowIndex((idx) => Math.min(rows.length - 1, idx + 1))}
        onReplaySentence={() => setIsVideoPlaying(true)}
        rows={rows}
        activeRowIndex={activeRowIndex}
        baseLanguage="en"
        baseLanguageName="English"
        activeTargetLanguage={activeTargetLanguage}
        activeTargetLanguageName={activeTargetLanguage === "he" ? "Hebrew" : "Spanish"}
        availableTargetLanguages={[
          { code: "es", name: "Spanish" },
          { code: "he", name: "Hebrew" },
        ]}
        allLanguageCatalog={[
          { code: "es", name: "Spanish" },
          { code: "he", name: "Hebrew" },
          { code: "fr", name: "French" },
          { code: "de", name: "German" },
        ]}
        selectedTargetLanguages={selectedTargetLanguages}
        onSelectActiveTargetLanguage={setActiveTargetLanguage}
        onToggleLearningLanguage={(code) =>
          setSelectedTargetLanguages((prev) => (prev.includes(code) ? prev : [...prev, code]))
        }
        speechProgress={props.speechProgress ?? null}
        speakingLang={props.speakingLang ?? null}
        speakingRow={props.speakingRow ?? -1}
        isTtsPlayEnabled={isTtsPlayEnabled}
        onToggleTtsPlay={() => setIsTtsPlayEnabled((v) => !v)}
        activeTtsRate={rate}
        onCycleTtsRate={() => setRate((r) => (r >= 1.4 ? 0.8 : Number((r + 0.2).toFixed(1))))}
        onSpeakText={() => {}}
        libraryVideos={[
          {
            id: "L2Ryrr6txwA",
            originalUrl: "https://www.youtube.com/watch?v=L2Ryrr6txwA",
            title: "Guitar Lesson · Natural Everyday English",
            cues: [],
            timestamp: Date.now(),
          },
          {
            id: "vBURridJXZ0",
            originalUrl: "https://www.youtube.com/watch?v=vBURridJXZ0",
            title: "YouTube Default Video",
            cues: [],
            timestamp: Date.now() - 1000,
          },
        ]}
        onSelectVideo={() => {}}
        onLoadDemoSubtitles={props.onLoadDemoSubtitles}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
      />
    </div>
  );
};

export const DefaultBilingual: Story = {
  render: () => <InteractiveStoryWrapper />,
};

export const ActiveTtsSyncHighlight: Story = {
  render: () => (
    <InteractiveStoryWrapper
      activeRowIndex={1}
      speakingRow={1}
      speakingLang="es"
      speechProgress={{ lang: "es", row: 1, start: 28, end: 41 }}
    />
  ),
};

export const HebrewRtlSubtitles: Story = {
  render: () => (
    <InteractiveStoryWrapper
      activeTargetLanguage="he"
      activeRowIndex={0}
      speakingRow={0}
      speakingLang="he"
      speechProgress={{ lang: "he", row: 0, start: 15, end: 25 }}
    />
  ),
};

export const EmptySubtitlesPrompt: Story = {
  render: () => (
    <InteractiveStoryWrapper rows={[]} activeRowIndex={-1} onLoadDemoSubtitles={() => {}} />
  ),
};
