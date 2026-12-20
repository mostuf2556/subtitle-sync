import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { UserModeLanguageGoalsPanel } from "./UserModeLanguageGoalsPanel";
import type { Row } from "@/types";
import type { CriteriaMatchAction, PickWordStrategy } from "@/lib/playback-preferences";
import { BUILT_IN_COMPOSITIONS } from "@/utils/ratioCompositionsManager";

const SAMPLE_ROWS: Row[] = [
  {
    start: 0,
    end: 3500,
    texts: {
      en: "Hello there, welcome back!",
      es: "¡Hola, bienvenido de nuevo!",
      he: "שלום, ברוך הבא שוב!",
    },
  },
  {
    start: 3500,
    end: 8200,
    texts: {
      en: "Today we practice short clear sentences together for effortless retention.",
      es: "Hoy practicamos frases cortas y claras juntos para recordarlas fácilmente.",
      he: "היום נתרגל משפטים קצרים וברורים יחד.",
    },
  },
];

const meta: Meta<typeof UserModeLanguageGoalsPanel> = {
  title: "Components/UserModeLanguageGoalsPanel",
  component: UserModeLanguageGoalsPanel,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "Consumer-friendly Language Goals panel inside User Mode, reusing LanguageRatioCompositionSelector, WordTranslationLanguageSelector, and LearningGoalsFiltersPanel for full parity with Developer Mode.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof UserModeLanguageGoalsPanel>;

const InteractiveGoalsWrapper: React.FC = () => {
  const [activeCompositionId, setActiveCompositionId] = useState(
    BUILT_IN_COMPOSITIONS[0]?.id || "even",
  );
  const [languageOrder, setLanguageOrder] = useState(["en", "es", "he"]);
  const [ttsRatios, setTtsRatios] = useState<Record<string, number>>({ en: 1, es: 2, he: 1 });
  const [ttsRates, setTtsRates] = useState<Record<string, number>>({ en: 1.0, es: 0.9, he: 0.85 });
  const [ttsVolumes, setTtsVolumes] = useState<Record<string, number>>({ en: 1, es: 1, he: 0.8 });
  const [ttsBlacklist, setTtsBlacklist] = useState<string[]>([]);
  const [zeroKnowledgeMap, setZeroKnowledgeMap] = useState<Record<string, boolean>>({ he: true });
  const [wordStrategies, setWordStrategies] = useState<Record<string, PickWordStrategy>>({});
  const [wordTranslationLang, setWordTranslationLang] = useState("");
  const [maxWords, setMaxWords] = useState(10);
  const [skipIncomplete, setSkipIncomplete] = useState(false);
  const [languageMaxWords, setLanguageMaxWords] = useState<Record<string, number>>({ es: 8 });
  const [languageSkipIncomplete, setLanguageSkipIncomplete] = useState<Record<string, boolean>>({});
  const [criteriaAction, setCriteriaAction] = useState<CriteriaMatchAction>("filter");

  return (
    <div className="max-w-lg mx-auto">
      <UserModeLanguageGoalsPanel
        activeCompositionId={activeCompositionId}
        compositions={BUILT_IN_COMPOSITIONS}
        onSelectComposition={(comp) => setActiveCompositionId(comp.id)}
        onSaveProfile={() => {}}
        onUpdateProfile={() => {}}
        onDeleteProfile={() => {}}
        baseLanguage="en"
        baseLanguageName="English"
        targetLanguages={["es", "he"]}
        languageOrder={languageOrder}
        onMoveLanguage={(code, delta) => {
          setLanguageOrder((prev) => {
            const idx = prev.indexOf(code);
            const nextIdx = idx + delta;
            if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
            const copy = [...prev];
            [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
            return copy;
          });
        }}
        ttsRatios={ttsRatios}
        onTtsRatioChange={(code, ratio) => setTtsRatios((p) => ({ ...p, [code]: ratio }))}
        ttsRates={ttsRates}
        onTtsRateChange={(code, rate) => setTtsRates((p) => ({ ...p, [code]: rate }))}
        ttsVolumes={ttsVolumes}
        onTtsVolumeChange={(code, vol) => setTtsVolumes((p) => ({ ...p, [code]: vol }))}
        ttsBlacklist={ttsBlacklist}
        onToggleTtsBlacklist={(code) =>
          setTtsBlacklist((prev) =>
            prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
          )
        }
        zeroKnowledgeMap={zeroKnowledgeMap}
        onToggleZeroKnowledge={(code) =>
          setZeroKnowledgeMap((prev) => ({ ...prev, [code]: !prev[code] }))
        }
        getWordPickStrategy={(code) => wordStrategies[code] || "longest"}
        onSetWordPickStrategy={(strategy, code) =>
          setWordStrategies((prev) => ({ ...prev, [code]: strategy }))
        }
        wordTranslationLang={wordTranslationLang}
        onWordTranslationLangChange={setWordTranslationLang}
        maxWordsPerSentence={maxWords}
        onMaxWordsPerSentenceChange={setMaxWords}
        skipIncompleteSentences={skipIncomplete}
        onSkipIncompleteSentencesChange={setSkipIncomplete}
        languageMaxWords={languageMaxWords}
        onLanguageMaxWordsChange={(code, val) =>
          setLanguageMaxWords((prev) => {
            const next = { ...prev };
            if (val === undefined) delete next[code];
            else next[code] = val;
            return next;
          })
        }
        languageSkipIncomplete={languageSkipIncomplete}
        onLanguageSkipIncompleteChange={(code, val) =>
          setLanguageSkipIncomplete((prev) => {
            const next = { ...prev };
            if (val === undefined) delete next[code];
            else next[code] = val;
            return next;
          })
        }
        onResetAllLanguageCriteria={() => {
          setLanguageMaxWords({});
          setLanguageSkipIncomplete({});
        }}
        criteriaMatchAction={criteriaAction}
        onCriteriaMatchActionChange={setCriteriaAction}
        rows={SAMPLE_ROWS}
      />
    </div>
  );
};

export const Default: Story = {
  render: () => <InteractiveGoalsWrapper />,
};
