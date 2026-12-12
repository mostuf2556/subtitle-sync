import type { Meta, StoryObj } from "@storybook/react-vite";
import { WordTranslationLanguageSelector } from "./WordTranslationLanguageSelector";

const meta: Meta<typeof WordTranslationLanguageSelector> = {
  title: "Components/WordTranslationLanguageSelector",
  component: WordTranslationLanguageSelector,
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof WordTranslationLanguageSelector>;

export const DefaultSubtitlesSource: Story = {
  args: {
    value: "",
    subtitlesBaseLang: "en",
    subtitlesBaseLangName: "English",
    prioritizedLanguages: [
      { code: "en", name: "English" },
      { code: "es", name: "Spanish" },
      { code: "he", name: "Hebrew" },
    ],
    onChange: () => {},
  },
};

export const OverriddenLanguage: Story = {
  args: {
    value: "he",
    subtitlesBaseLang: "en",
    subtitlesBaseLangName: "English",
    prioritizedLanguages: [
      { code: "en", name: "English" },
      { code: "es", name: "Spanish" },
      { code: "he", name: "Hebrew" },
    ],
    onChange: () => {},
  },
};
