import React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { LearningGoalAccordion } from "./LearningGoalAccordion";
import { Globe, BookOpen, Sliders } from "lucide-react";

const meta: Meta<typeof LearningGoalAccordion> = {
  title: "Components/LearningGoalAccordion",
  component: LearningGoalAccordion,
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof LearningGoalAccordion>;

export const DefaultFolded: Story = {
  args: {
    id: "demo-folded",
    title: "1. Default Source Language",
    icon: <Globe className="h-3.5 w-3.5" />,
    defaultOpen: false,
    autoTimeout: true,
    children: (
      <div className="p-2 bg-muted/40 rounded text-xs">
        Select source subtitle track for translation.
      </div>
    ),
  },
};

export const OpenWithAutoFoldCountdown: Story = {
  args: {
    id: "demo-open",
    title: "2. Approved Learning Languages",
    icon: <BookOpen className="h-3.5 w-3.5" />,
    defaultOpen: true,
    autoTimeout: true,
    badge: (
      <span className="text-[10px] font-mono bg-primary/10 text-primary px-1.5 py-0.5 rounded">
        3 selected
      </span>
    ),
    children: (
      <div className="p-2 bg-muted/40 rounded text-xs space-y-1">
        <p className="font-semibold text-foreground">Learning Target Languages</p>
        <p className="text-muted-foreground">This accordion auto-folds in 10s unless pinned.</p>
      </div>
    ),
  },
};

export const PinnedStaysOpen: Story = {
  args: {
    id: "demo-pinned",
    title: "3. Narration & Ratios",
    icon: <Sliders className="h-3.5 w-3.5" />,
    defaultOpen: true,
    autoTimeout: false,
    children: (
      <div className="p-2 bg-muted/40 rounded text-xs">Pinned open: will not auto-fold.</div>
    ),
  },
};

export const MobileNarrowLongTitleAndBadge: Story = {
  render: () => (
    <div className="w-[300px] space-y-2 border border-dashed border-border p-2 rounded-lg bg-background">
      <LearningGoalAccordion
        id="mobile-approved"
        title="1. Language Targets & Approved Languages (3)"
        icon={<BookOpen className="h-3.5 w-3.5" />}
        badge={
          <span className="text-muted-foreground text-[10px] font-mono truncate max-w-full sm:max-w-44 block">
            en, es, he, ar, fr
          </span>
        }
        defaultOpen={false}
        autoTimeout={false}
      >
        <div className="p-2 bg-muted/40 rounded text-xs">Language targets content.</div>
      </LearningGoalAccordion>
      <LearningGoalAccordion
        id="mobile-blacklist"
        title="2. Blacklisted Languages (1)"
        icon={<Sliders className="h-3.5 w-3.5" />}
        badge={
          <span className="text-[10px] text-muted-foreground font-mono truncate max-w-full block">
            en (Skip sentence, allow word)
          </span>
        }
        defaultOpen={false}
        autoTimeout={false}
      >
        <div className="p-2 bg-muted/40 rounded text-xs">Blacklist content.</div>
      </LearningGoalAccordion>
      <LearningGoalAccordion
        id="mobile-default"
        title="4. Default Language (Translation Source)"
        icon={<Globe className="h-3.5 w-3.5" />}
        badge={
          <span className="text-[10px] bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-full truncate max-w-full inline-block">
            EN • Synced
          </span>
        }
        defaultOpen={true}
        autoTimeout={true}
      >
        <div className="p-2 bg-muted/40 rounded text-xs">Default source content.</div>
      </LearningGoalAccordion>
    </div>
  ),
};
