import type { Meta, StoryObj } from "@storybook/react-vite";
import { UserModeComparisonView } from "./UserModeComparisonView";

const meta: Meta<typeof UserModeComparisonView> = {
  title: "Components/UserModeComparisonView",
  component: UserModeComparisonView,
  args: {
    baseLanguage: "en",
    baseLanguageName: "English",
    comparisonLanguages: [
      { code: "es", name: "Spanish" },
      { code: "he", name: "Hebrew" },
    ],
    activeRowIndex: 1,
    rows: [
      {
        start: 1000,
        end: 4000,
        texts: {
          en: "Welcome back to another lesson.",
          es: "Bienvenido de nuevo a otra lección.",
          he: "ברוכים הבאים לשיעור נוסף.",
        },
      },
      {
        start: 4200,
        end: 7800,
        texts: {
          en: "Compare each translation side by side.",
          es: "Compara cada traducción lado a lado.",
          he: "השווה כל תרגום זה לצד זה.",
        },
      },
      {
        start: 8000,
        end: 11200,
        texts: {
          en: "Empty cells show the uncalculated pattern.",
          es: "",
          he: "",
        },
      },
    ],
    onSeekSec: () => {},
    onSpeakText: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof UserModeComparisonView>;

export const Default: Story = {};
