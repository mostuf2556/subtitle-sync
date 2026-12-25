import React, { useState } from "react";
import { ChevronDown, ChevronUp, ListFilter } from "lucide-react";

export interface UnfoldFilteredOptionsProps {
  /** When false (Full mode), children render straight through with zero wrapper changes. */
  isFiltered: boolean;
  /** Label shown on the unfold button when folded. */
  label: string;
  /** Optional label shown when unfolded. */
  expandedLabel?: string;
  /** Optional count badge indicating how many options are tucked inside. */
  count?: number;
  /** Render toggle button inline (for toolbars / steppers) rather than as a block section card. */
  inline?: boolean;
  /** Start expanded in filtered mode (defaults to false). */
  defaultExpanded?: boolean;
  /** Prefix for data-testid attributes (`${testId}`, `${testId}-toggle`, `${testId}-content`). */
  testId: string;
  /** Optional extra class on the wrapper in filtered mode. */
  className?: string;
  /** Optional extra class on the revealed content container in filtered mode. */
  contentClassName?: string;
  children: React.ReactNode;
}

/**
 * Progressively hides rarely used Developer Mode menus behind an explicit Unfold button.
 * Uses CSS `hidden` when folded so child component state is preserved across fold/unfold cycles.
 */
export const UnfoldFilteredOptions: React.FC<UnfoldFilteredOptionsProps> = ({
  isFiltered,
  label,
  expandedLabel,
  count,
  inline = false,
  defaultExpanded = false,
  testId,
  className = "",
  contentClassName = "",
  children,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!isFiltered) {
    return <>{children}</>;
  }

  const contentId = `${testId}-panel`;
  const buttonText = expanded ? expandedLabel || `Hide ${label.toLowerCase()}` : label;

  if (inline) {
    return (
      <div
        data-testid={testId}
        data-filtered-expanded={expanded ? "true" : "false"}
        className={`flex flex-wrap items-center gap-1.5 max-w-full ${className}`}
      >
        <button
          type="button"
          data-testid={`${testId}-toggle`}
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 transition-colors cursor-pointer shrink-0"
          title={expanded ? "Collapse filtered menu options" : "Unfold filtered menu options"}
        >
          <ListFilter className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span>{buttonText}</span>
          {typeof count === "number" && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-mono font-semibold text-amber-900 dark:text-amber-100">
              {count}
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
          )}
        </button>

        <div
          id={contentId}
          data-testid={`${testId}-content`}
          aria-hidden={!expanded}
          className={
            expanded
              ? `flex flex-wrap items-center gap-1.5 max-w-full ${contentClassName}`
              : "hidden"
          }
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-filtered-expanded={expanded ? "true" : "false"}
      className={`rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-2.5 space-y-2.5 ${className}`}
    >
      <button
        type="button"
        data-testid={`${testId}-toggle`}
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-background/80 hover:bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer"
        title={expanded ? "Collapse filtered options" : "Unfold filtered options"}
      >
        <span className="flex items-center gap-2 min-w-0">
          <ListFilter className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span className="truncate">{buttonText}</span>
          {typeof count === "number" && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-mono font-semibold shrink-0">
              {count}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-amber-500 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-amber-500 shrink-0" />
        )}
      </button>

      <div
        id={contentId}
        data-testid={`${testId}-content`}
        aria-hidden={!expanded}
        className={expanded ? `space-y-3 ${contentClassName}` : "hidden"}
      >
        {children}
      </div>
    </div>
  );
};

export interface FilteredUnfoldButtonProps {
  expanded: boolean;
  onToggle: () => void;
  label: string;
  expandedLabel?: string;
  count?: number;
  inline?: boolean;
  testId: string;
  className?: string;
}

/**
 * Controlled unfold button used in Developer Filtered mode when the filtered items
 * sit in non-contiguous slots that must keep their exact original order in Full mode.
 */
export const FilteredUnfoldButton: React.FC<FilteredUnfoldButtonProps> = ({
  expanded,
  onToggle,
  label,
  expandedLabel,
  count,
  inline = false,
  testId,
  className = "",
}) => {
  const buttonText = expanded ? expandedLabel || `Hide ${label.toLowerCase()}` : label;

  return (
    <button
      type="button"
      data-testid={`${testId}-toggle`}
      aria-expanded={expanded}
      onClick={onToggle}
      className={`${
        inline
          ? "inline-flex items-center px-2.5 py-1.5 h-7"
          : "w-full flex items-center justify-between px-3 py-2"
      } gap-1.5 rounded-lg border border-dashed border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/15 text-xs font-semibold text-amber-800 dark:text-amber-200 transition-colors cursor-pointer shrink-0 ${className}`}
      title={expanded ? "Collapse filtered menu options" : "Unfold filtered menu options"}
    >
      <span className="inline-flex items-center gap-1.5 min-w-0">
        <ListFilter className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        <span className="truncate">{buttonText}</span>
        {typeof count === "number" && (
          <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-mono font-semibold text-amber-900 dark:text-amber-100 shrink-0">
            {count}
          </span>
        )}
      </span>
      {expanded ? (
        <ChevronUp className="h-3.5 w-3.5 text-amber-500 shrink-0" />
      ) : (
        <ChevronDown className="h-3.5 w-3.5 text-amber-500 shrink-0" />
      )}
    </button>
  );
};
