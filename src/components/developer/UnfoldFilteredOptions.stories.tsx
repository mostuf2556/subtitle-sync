import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { UnfoldFilteredOptions } from "./UnfoldFilteredOptions";
import { DeveloperMenuModeToggle } from "./DeveloperMenuModeToggle";
import type { DeveloperMenuMode } from "@/utils/developerMenuMode";

const meta: Meta<typeof UnfoldFilteredOptions> = {
  title: "Developer/UnfoldFilteredOptions",
  component: UnfoldFilteredOptions,
  parameters: {
    layout: "padded",
  },
};

export default meta;
type Story = StoryObj<typeof UnfoldFilteredOptions>;

const InteractiveDemo: React.FC<{ inline?: boolean; defaultExpanded?: boolean }> = ({
  inline = false,
  defaultExpanded = false,
}) => {
  const [mode, setMode] = useState<DeveloperMenuMode>("filtered");
  return (
    <div className="space-y-3 max-w-2xl">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold">Developer Menu Profile</span>
        <DeveloperMenuModeToggle mode={mode} onChange={setMode} />
      </div>
      <div className="rounded-xl border border-border bg-card p-3 space-y-2">
        <div className="text-xs font-medium">Primary always-visible option</div>
        <UnfoldFilteredOptions
          isFiltered={mode === "filtered"}
          inline={inline}
          defaultExpanded={defaultExpanded}
          label="Show filtered options"
          expandedLabel="Hide filtered options"
          count={2}
          testId="story-filtered-options"
        >
          <div className="rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs">
            Rarely used option A
          </div>
          <div className="rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs">
            Rarely used option B
          </div>
        </UnfoldFilteredOptions>
      </div>
    </div>
  );
};

export const BlockFiltered: Story = {
  render: () => <InteractiveDemo />,
};

export const InlineToolbarFiltered: Story = {
  render: () => <InteractiveDemo inline />,
};

export const InitiallyExpanded: Story = {
  render: () => <InteractiveDemo defaultExpanded />,
};
