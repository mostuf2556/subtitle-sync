import React, { useState, useEffect, useRef, useSyncExternalStore, useMemo, memo } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Workflow,
  X,
  Layers,
  EyeOff,
  Crosshair,
  Search,
  ChevronsUpDown,
  Repeat,
} from "lucide-react";
import {
  getLogEntriesSnapshot,
  logBuffer,
  subscribeToLogEntries,
  copyAllLogToClipboard,
  copyErrorOnlyToClipboard,
  copyLogAroundErrorToClipboard,
  type LogEntry,
} from "@/utils/logBuffer";
import {
  collapseConsecutiveRepeatedEntries,
  filterLogViewerEntries,
  formatLogPreviewLine,
  getLogContextWindow,
  groupLogEntriesByCategory,
  groupLogEntriesByMessage,
  groupLogEntriesByType,
  hasExpandableLogPayload,
  isIssueLogLevel,
  type CollapsedLogEntryItem,
  type LogFilterLevel,
  type LogGroupDimension,
  type LogGroupMode,
} from "@/utils/logViewerHelpers";
import { Button } from "@/components/ui/button";

function filterLogEntriesOptimized(
  entries: readonly LogEntry[],
  filterLevel: LogFilterLevel,
  isActive: boolean,
  hideNoise: boolean = false,
  searchQuery: string = "",
): LogEntry[] {
  if (!isActive || entries.length === 0) return [];
  if (filterLevel === "ACTIONS_ERRORS" && !hideNoise && !searchQuery.trim()) {
    return entries.filter((entry) => entry.level === "ACTION" || entry.level === "ERROR");
  }
  return filterLogViewerEntries(entries, { filterLevel, hideNoise, searchQuery });
}

function formatDetails(details: unknown): string {
  if (typeof details === "string") return details;
  try {
    return JSON.stringify(details, null, 2);
  } catch {
    return String(details);
  }
}

function getLevelBadgeClasses(level: LogEntry["level"]): string {
  switch (level) {
    case "ERROR":
      return "bg-destructive/20 text-destructive border border-destructive/30";
    case "WARN":
      return "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30";
    case "ACTION":
      return "bg-sky-500/20 text-sky-600 dark:text-sky-300 border border-sky-500/30";
    case "NETWORK":
      return "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30";
    case "SUCCESS":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30";
    default:
      return "bg-muted text-muted-foreground border border-border";
  }
}

function toGroupTestIdSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "general"
  );
}

interface BottomLogViewerProps {
  className?: string;
  defaultExpanded?: boolean;
  defaultGroupMode?: LogGroupMode;
  defaultFilterLevel?: LogFilterLevel;
  defaultHideNoise?: boolean;
  defaultCollapseRepeats?: boolean;
  defaultContextAroundLatest?: boolean;
  isVisible?: boolean;
  dockToViewport?: boolean;
  onClose?: () => void;
}

export const BottomLogViewer: React.FC<BottomLogViewerProps> = memo(
  ({
    className = "",
    defaultExpanded = false,
    defaultGroupMode = "flat",
    defaultFilterLevel = "ALL",
    defaultHideNoise = false,
    defaultCollapseRepeats = true,
    defaultContextAroundLatest = false,
    isVisible = true,
    dockToViewport = false,
    onClose,
  }) => {
    const entries = useSyncExternalStore(
      subscribeToLogEntries,
      getLogEntriesSnapshot,
      getLogEntriesSnapshot,
    );
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);
    const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
    const [copiedErrorAction, setCopiedErrorAction] = useState<string | null>(null);
    const [filterLevel, setFilterLevel] = useState<LogFilterLevel>(defaultFilterLevel);
    const [groupMode, setGroupMode] = useState<LogGroupMode>(defaultGroupMode);
    const [lastGroupDimension, setLastGroupDimension] = useState<LogGroupDimension>(
      defaultGroupMode !== "flat" ? defaultGroupMode : "byType",
    );
    const [hideNoise, setHideNoise] = useState<boolean>(defaultHideNoise);
    const [collapseRepeats, setCollapseRepeats] = useState<boolean>(defaultCollapseRepeats);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [unfoldAll, setUnfoldAll] = useState<boolean>(false);
    const [expandedEntryIds, setExpandedEntryIds] = useState<Record<string, boolean>>({});
    const [expandedRepeatIds, setExpandedRepeatIds] = useState<Record<string, boolean>>({});
    const [groupExpandedOverrides, setGroupExpandedOverrides] = useState<Record<string, boolean>>(
      {},
    );
    const [focusedEntryId, setFocusedEntryId] = useState<string | null>(null);
    const [contextTargetId, setContextTargetId] = useState<string | null>(null);
    const [contextBeforeCount, setContextBeforeCount] = useState<number>(8);
    const [contextAfterCount, setContextAfterCount] = useState<number>(4);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const prevVisibleRef = useRef<boolean>(isVisible);
    const appliedDefaultContextRef = useRef<boolean>(false);

    // Auto-expand when toggled visible from hidden
    useEffect(() => {
      if (isVisible && !prevVisibleRef.current) {
        setIsExpanded(true);
      }
      prevVisibleRef.current = isVisible;
    }, [isVisible]);

    // Listen for lead-to-log-record event from floating alert button or modals
    useEffect(() => {
      const handleLeadToLog = (event: Event) => {
        const customEvent = event as CustomEvent<{ entryId?: string }>;
        const targetId = customEvent.detail?.entryId;

        setIsExpanded(true);
        if (targetId) {
          setFocusedEntryId(targetId);
          // Switch to flat ALL unfiltered view so the focused record is guaranteed to be rendered
          setFilterLevel("ALL");
          setGroupMode("flat");
          setHideNoise(false);
          setContextTargetId(null);
          setSearchQuery("");
          setExpandedEntryIds((prev) => ({ ...prev, [targetId]: true }));

          setTimeout(() => {
            const el = document.getElementById(`bottom-log-entry-${targetId}`);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
            } else {
              const viewer = document.getElementById("bottom-log-viewer");
              viewer?.scrollIntoView({ behavior: "smooth", block: "end" });
            }
          }, 120);
        } else {
          setTimeout(() => {
            const viewer = document.getElementById("bottom-log-viewer");
            viewer?.scrollIntoView({ behavior: "smooth", block: "end" });
          }, 80);
        }
      };

      window.addEventListener("lead-to-log-record", handleLeadToLog);
      return () => {
        window.removeEventListener("lead-to-log-record", handleLeadToLog);
      };
    }, []);

    const errorEntries = useMemo(() => {
      return entries.filter((entry) => entry.level === "ERROR");
    }, [entries]);
    const warnEntries = useMemo(() => {
      return entries.filter((entry) => entry.level === "WARN");
    }, [entries]);
    const issueEntries = useMemo(() => {
      return entries.filter((entry) => isIssueLogLevel(entry.level));
    }, [entries]);

    const hasErrors = errorEntries.length > 0;
    const hasIssues = issueEntries.length > 0;
    const latestError = hasErrors ? errorEntries[errorEntries.length - 1] : null;
    const latestIssue = hasIssues ? issueEntries[issueEntries.length - 1] : null;
    const latestEntry = entries.length > 0 ? entries[entries.length - 1] : null;

    useEffect(() => {
      if (defaultContextAroundLatest && !appliedDefaultContextRef.current && latestIssue) {
        appliedDefaultContextRef.current = true;
        setContextTargetId(latestIssue.id);
        setFocusedEntryId(latestIssue.id);
      }
    }, [defaultContextAroundLatest, latestIssue]);

    const unhiddenVisibleCount = useMemo(() => {
      if (!isVisible || !isExpanded || !hideNoise) return 0;
      return filterLogEntriesOptimized(entries, filterLevel, true, false, searchQuery).length;
    }, [entries, filterLevel, isVisible, isExpanded, hideNoise, searchQuery]);

    const visibleEntries = useMemo(() => {
      return filterLogEntriesOptimized(
        entries,
        filterLevel,
        isVisible && isExpanded,
        hideNoise,
        searchQuery,
      );
    }, [entries, filterLevel, isVisible, isExpanded, hideNoise, searchQuery]);

    const hiddenNoiseCount = hideNoise
      ? Math.max(0, unhiddenVisibleCount - visibleEntries.length)
      : 0;

    const flatDisplayItems = useMemo(() => {
      if (!isVisible || !isExpanded || groupMode !== "flat") return [];
      const newestFirst = [...visibleEntries].reverse();
      if (!collapseRepeats) {
        return newestFirst.map((entry): CollapsedLogEntryItem => ({
          entry,
          repeatCount: 1,
          repeatedEntries: [entry],
          firstFormattedTime: entry.formattedTime,
          latestFormattedTime: entry.formattedTime,
        }));
      }
      return collapseConsecutiveRepeatedEntries(newestFirst, focusedEntryId);
    }, [visibleEntries, isVisible, isExpanded, groupMode, collapseRepeats, focusedEntryId]);

    const collapsedSavedCount = useMemo(() => {
      if (!collapseRepeats) return 0;
      return Math.max(0, visibleEntries.length - flatDisplayItems.length);
    }, [collapseRepeats, visibleEntries.length, flatDisplayItems.length]);

    const groupedByType = useMemo(() => {
      if (!isVisible || !isExpanded || groupMode !== "byType") return [];
      return groupLogEntriesByType(visibleEntries);
    }, [visibleEntries, isVisible, isExpanded, groupMode]);

    const groupedByCategory = useMemo(() => {
      if (!isVisible || !isExpanded || groupMode !== "byCategory") return [];
      return groupLogEntriesByCategory(visibleEntries);
    }, [visibleEntries, isVisible, isExpanded, groupMode]);

    const groupedByMessage = useMemo(() => {
      if (!isVisible || !isExpanded || groupMode !== "byMessage") return [];
      return groupLogEntriesByMessage(visibleEntries);
    }, [visibleEntries, isVisible, isExpanded, groupMode]);

    const contextWindow = useMemo(() => {
      if (!contextTargetId) return null;
      return getLogContextWindow(entries, contextTargetId, contextBeforeCount, contextAfterCount);
    }, [entries, contextTargetId, contextBeforeCount, contextAfterCount]);

    const markCopiedErrorAction = (key: string) => {
      setCopiedErrorAction(key);
      setTimeout(() => {
        setCopiedErrorAction((prev) => (prev === key ? null : prev));
      }, 2200);
    };

    const handleCopyErrorOnly = async (errorId?: string) => {
      const actionKey = errorId ? `error-only:${errorId}` : "error-only:header";
      try {
        const ok = await copyErrorOnlyToClipboard(errorId);
        if (!ok) {
          await navigator.clipboard.writeText(logBuffer.formatOnlyErrorLogs(errorId));
        }
        markCopiedErrorAction(actionKey);
      } catch {
        // ignore clipboard denial
      }
    };

    const handleCopyAroundError = async (errorId?: string) => {
      const actionKey = errorId ? `around-error:${errorId}` : "around-error:header";
      try {
        const ok = await copyLogAroundErrorToClipboard(errorId);
        if (!ok) {
          await navigator.clipboard.writeText(logBuffer.formatLogAroundError(errorId));
        }
        markCopiedErrorAction(actionKey);
      } catch {
        // ignore clipboard denial
      }
    };

    const handleCopyAll = async () => {
      try {
        const ok = await copyAllLogToClipboard();
        if (ok) {
          setCopyStatus("copied");
          setTimeout(() => setCopyStatus("idle"), 2500);
        } else {
          await navigator.clipboard.writeText(logBuffer.copyAll());
          setCopyStatus("copied");
          setTimeout(() => setCopyStatus("idle"), 2500);
        }
      } catch {
        setCopyStatus("failed");
        setTimeout(() => setCopyStatus("idle"), 2500);
      }
    };

    const handleClear = () => {
      logBuffer.clear();
      setFocusedEntryId(null);
      setContextTargetId(null);
      setExpandedEntryIds({});
      setExpandedRepeatIds({});
      setGroupExpandedOverrides({});
    };

    const toggleEntryExpanded = (entryId: string) => {
      setExpandedEntryIds((prev) => {
        const current = prev[entryId] ?? unfoldAll;
        return { ...prev, [entryId]: !current };
      });
    };

    const handleToggleFoldAll = () => {
      setUnfoldAll((prev) => !prev);
      setExpandedEntryIds({});
    };

    const handleOpenAroundIssue = (entryId: string) => {
      setIsExpanded(true);
      setContextTargetId(entryId);
      setFocusedEntryId(entryId);
      setContextBeforeCount(8);
      setContextAfterCount(4);
      setExpandedEntryIds((prev) => ({ ...prev, [entryId]: true }));
    };

    const handleSelectGroupDimension = (dimension: LogGroupDimension) => {
      setContextTargetId(null);
      setLastGroupDimension(dimension);
      setGroupMode(dimension);
    };

    const handleStepIssue = (direction: -1 | 1) => {
      if (issueEntries.length === 0) return;
      const currentIdx = focusedEntryId
        ? issueEntries.findIndex((e) => e.id === focusedEntryId)
        : -1;
      const nextIdx =
        currentIdx === -1
          ? issueEntries.length - 1
          : (currentIdx + direction + issueEntries.length) % issueEntries.length;
      const target = issueEntries[nextIdx];
      if (!target) return;
      setFocusedEntryId(target.id);
      if (contextTargetId) {
        setContextTargetId(target.id);
      } else {
        setFilterLevel("ALL");
        setHideNoise(false);
        if (groupMode === "byType") {
          setGroupExpandedOverrides((prev) => ({ ...prev, [`byType:${target.level}`]: true }));
        } else if (groupMode === "byCategory") {
          const cat = (target.category || "General").trim() || "General";
          setGroupExpandedOverrides((prev) => ({ ...prev, [`byCategory:${cat}`]: true }));
        } else if (groupMode === "byMessage") {
          const cat = (target.category || "General").trim() || "General";
          setGroupExpandedOverrides((prev) => ({
            ...prev,
            [`byMessage:${target.level}::${cat}::${target.message}`]: true,
          }));
        }
        setExpandedEntryIds((prev) => ({ ...prev, [target.id]: true }));
        setTimeout(() => {
          document
            .getElementById(`bottom-log-entry-${target.id}`)
            ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 60);
      }
    };

    const renderLogEntryRow = (
      entry: LogEntry,
      options: {
        isContextTarget?: boolean;
        isContextNeighbor?: boolean;
        collapseMeta?: CollapsedLogEntryItem;
      } = {},
    ) => {
      const isError = entry.level === "ERROR";
      const isWarn = entry.level === "WARN";
      const isIssue = isError || isWarn;
      const isFocused = focusedEntryId === entry.id;
      const isContextTarget = Boolean(options.isContextTarget);
      const isContextNeighbor = Boolean(options.isContextNeighbor);
      const precedingActions = isError ? logBuffer.getPrecedingActions(entry.timestamp, 5) : [];
      const hasExpandable = hasExpandableLogPayload(entry, precedingActions.length);

      const collapseMeta = options.collapseMeta;
      const repeatCount = collapseMeta?.repeatCount ?? 1;
      const isRepeatExpanded = Boolean(expandedRepeatIds[entry.id]);

      const isEntryUnfolded =
        expandedEntryIds[entry.id] !== undefined
          ? expandedEntryIds[entry.id]
          : unfoldAll || isFocused || isContextTarget;

      const displayMessage = isEntryUnfolded
        ? entry.message
        : formatLogPreviewLine(entry.message, 130);

      return (
        <li
          key={entry.id}
          id={`bottom-log-entry-${entry.id}`}
          data-testid={
            isContextTarget
              ? "bottom-log-context-target-record"
              : isFocused
                ? "bottom-log-focused-record"
                : `bottom-log-record-${entry.id}`
          }
          data-folded={!isEntryUnfolded ? "true" : "false"}
          data-level={entry.level}
          data-repeat-count={String(repeatCount)}
          className={`py-1.5 px-2.5 rounded transition-colors border ${
            isContextTarget || isFocused
              ? "bg-rose-500/15 border-rose-500 shadow-md ring-2 ring-rose-500/40"
              : isError
                ? "bg-rose-500/5 border-rose-500/35 hover:bg-rose-500/10"
                : isWarn
                  ? "bg-amber-500/5 border-amber-500/35 hover:bg-amber-500/10"
                  : isContextNeighbor
                    ? "bg-background/80 border-border/70 hover:bg-muted/40"
                    : "bg-background/60 border-border/50 hover:bg-muted/40"
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {hasExpandable ? (
              <button
                type="button"
                data-testid={`log-record-toggle-details-${entry.id}`}
                onClick={() => toggleEntryExpanded(entry.id)}
                className="inline-flex items-center justify-center h-4 w-4 rounded hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                aria-expanded={isEntryUnfolded}
                title={isEntryUnfolded ? "Fold message details" : "Unfold message details"}
              >
                {isEntryUnfolded ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
            ) : (
              <span className="inline-block w-4 shrink-0" />
            )}

            <time
              data-testid="log-record-timestamp"
              className="text-[10px] font-mono text-muted-foreground font-semibold shrink-0"
              title={`Timestamp: ${entry.timestamp} ms`}
            >
              {entry.formattedTime}
            </time>

            {repeatCount > 1 && collapseMeta && (
              <button
                type="button"
                data-testid={`log-record-repeat-badge-${entry.id}`}
                onClick={() =>
                  setExpandedRepeatIds((prev) => ({
                    ...prev,
                    [entry.id]: !prev[entry.id],
                  }))
                }
                aria-expanded={isRepeatExpanded}
                className="rounded-full bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.2 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500/30 shrink-0 cursor-pointer"
                title={`Repeated ${repeatCount} consecutive times (${collapseMeta.firstFormattedTime} → ${collapseMeta.latestFormattedTime}). Click to ${isRepeatExpanded ? "collapse" : "inspect all"} occurrences.`}
              >
                ×{repeatCount}
              </button>
            )}

            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase font-mono shrink-0 ${getLevelBadgeClasses(
                entry.level,
              )}`}
            >
              {entry.level}
            </span>

            <span className="text-[11px] font-semibold text-foreground shrink-0">
              [{entry.category}]
            </span>

            <span
              data-testid={isError ? "log-record-error-message" : undefined}
              className={`text-[11px] min-w-0 flex-1 ${
                isEntryUnfolded ? "break-words whitespace-pre-wrap" : "truncate"
              } ${
                isError
                  ? "font-semibold text-destructive"
                  : isWarn
                    ? "font-medium text-amber-700 dark:text-amber-300"
                    : "text-foreground/90"
              }`}
              title={isEntryUnfolded ? undefined : entry.message}
            >
              {displayMessage}
            </span>

            {repeatCount > 1 &&
              collapseMeta &&
              collapseMeta.firstFormattedTime !== collapseMeta.latestFormattedTime && (
                <span className="hidden sm:inline text-[9px] font-mono text-muted-foreground shrink-0">
                  ({collapseMeta.firstFormattedTime} → {collapseMeta.latestFormattedTime})
                </span>
              )}

            {isContextTarget && (
              <span className="text-[9px] font-bold uppercase tracking-wider bg-rose-600 text-white px-1.5 py-0.5 rounded shrink-0">
                Target Issue
              </span>
            )}
            {isFocused && !isContextTarget && (
              <span className="text-[9px] font-bold uppercase tracking-wider bg-rose-500 text-white px-1.5 py-0.5 rounded shrink-0">
                Focused Error
              </span>
            )}

            <div className="ml-auto flex items-center gap-1 shrink-0">
              {hasExpandable && (
                <button
                  type="button"
                  data-testid={`log-record-details-pill-${entry.id}`}
                  onClick={() => toggleEntryExpanded(entry.id)}
                  className="inline-flex items-center gap-0.5 rounded border border-border/70 bg-muted/40 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  <span>{isEntryUnfolded ? "Fold" : "Details"}</span>
                </button>
              )}

              {isIssue && !isContextTarget && (
                <button
                  type="button"
                  data-testid={`log-record-view-around-btn-${entry.id}`}
                  onClick={() => handleOpenAroundIssue(entry.id)}
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                  title="View chronological log records immediately before and after this issue"
                >
                  <Crosshair className="h-2.5 w-2.5" />
                  <span>Around (±8)</span>
                </button>
              )}

              {isError && (
                <>
                  <button
                    type="button"
                    data-testid={`log-record-copy-error-btn-${entry.id}`}
                    data-action="copy-error-only"
                    onClick={() => void handleCopyErrorOnly(entry.id)}
                    className="inline-flex items-center gap-1 rounded border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive hover:bg-destructive/20 cursor-pointer"
                    title="Copy only this error log"
                  >
                    {copiedErrorAction === `error-only:${entry.id}` ? (
                      <>
                        <Check className="h-2.5 w-2.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" />
                        <span>Copy Error</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid={`log-record-copy-around-btn-${entry.id}`}
                    data-action="copy-around-error"
                    onClick={() => void handleCopyAroundError(entry.id)}
                    className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                    title="Copy only the log entries around this error (not all logs)"
                  >
                    {copiedErrorAction === `around-error:${entry.id}` ? (
                      <>
                        <Check className="h-2.5 w-2.5 text-emerald-500" />
                        <span>Copied Window</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-2.5 w-2.5" />
                        <span>Copy Around</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Folded-by-default detailed blocks */}
          {isEntryUnfolded && (
            <div
              data-testid={`log-record-expanded-body-${entry.id}`}
              className="mt-1.5 space-y-1.5 pl-6"
            >
              {entry.url && (
                <div className="text-[10px] text-muted-foreground break-all">
                  <span className="font-semibold text-foreground">URL:</span> {entry.url}
                  {entry.status !== undefined ? ` (status=${entry.status})` : ""}
                  {entry.duration !== undefined ? ` (${entry.duration}ms)` : ""}
                </div>
              )}

              {isError && entry.stack && (
                <div>
                  <div className="text-[10px] font-bold text-destructive flex items-center gap-1">
                    <span>Stack Trace:</span>
                  </div>
                  <pre
                    data-testid="log-record-stack-trace"
                    className="mt-0.5 whitespace-pre-wrap break-words rounded bg-destructive/10 p-2 font-mono text-[10px] text-destructive border border-destructive/30 overflow-x-auto max-h-36"
                  >
                    {entry.stack}
                  </pre>
                </div>
              )}

              {isError && precedingActions.length > 0 && (
                <div
                  data-testid="log-record-reproduction-sequence"
                  className="rounded bg-sky-950/20 border border-sky-500/30 p-2 space-y-1"
                >
                  <div className="text-[10px] font-bold text-sky-600 dark:text-sky-300 flex items-center gap-1.5">
                    <Workflow className="h-3 w-3" />
                    <span>
                      Preceding State Machine Actions for Reproduction ({precedingActions.length}{" "}
                      steps):
                    </span>
                  </div>
                  <ol className="space-y-0.5 pl-3 list-decimal text-[10px] text-muted-foreground">
                    {precedingActions.map((action, actIdx) => (
                      <li key={action.id || actIdx} className="leading-tight">
                        <span className="font-mono text-foreground font-semibold">
                          [{action.formattedTime}]
                        </span>{" "}
                        <span className="text-sky-700 dark:text-sky-300 font-medium">
                          [{action.category}]
                        </span>{" "}
                        <span className="text-foreground/90">{action.message}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {entry.details !== undefined && (
                <pre
                  data-testid="log-record-details-pre"
                  className="whitespace-pre-wrap break-words rounded bg-background/80 p-1.5 text-[10px] text-muted-foreground border border-border/50 max-h-48 overflow-y-auto"
                >
                  {formatDetails(entry.details)}
                </pre>
              )}

              {entry.truncatedResponseBody && (
                <pre className="whitespace-pre-wrap break-words rounded bg-background/80 p-1.5 text-[10px] text-muted-foreground border border-border/50 max-h-36 overflow-y-auto">
                  {entry.truncatedResponseBody}
                </pre>
              )}
            </div>
          )}

          {repeatCount > 1 && collapseMeta && isRepeatExpanded && (
            <div
              data-testid={`log-record-repeat-occurrences-${entry.id}`}
              className="mt-1.5 pl-6 border-t border-border/40 pt-1.5 space-y-1"
            >
              <div className="text-[10px] font-semibold text-muted-foreground">
                Collapsed repeat run ({repeatCount} occurrences, {collapseMeta.firstFormattedTime} →{" "}
                {collapseMeta.latestFormattedTime}):
              </div>
              <ol className="space-y-0.5 text-[10px] font-mono text-muted-foreground">
                {collapseMeta.repeatedEntries.map((item) => (
                  <li key={item.id} className="flex items-start gap-2">
                    <span className="text-foreground/80 shrink-0">{item.formattedTime}</span>
                    <span className="truncate">
                      {item.details !== undefined
                        ? formatLogPreviewLine(formatDetails(item.details), 120)
                        : item.message}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </li>
      );
    };

    return (
      <footer
        id="bottom-log-viewer"
        data-testid="bottom-log-viewer"
        className={`w-full border-t border-border bg-card shadow-2xl transition-all duration-200 text-foreground ${
          dockToViewport ? "fixed bottom-0 left-0 right-0 z-40" : ""
        } ${className}`}
      >
        {/* Collapsed / Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="bottom-log-toggle-btn"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex items-center gap-1.5 font-semibold text-primary hover:underline cursor-pointer"
              aria-expanded={isExpanded}
              aria-controls="bottom-log-content"
            >
              <Activity className="h-4 w-4 shrink-0 text-primary" />
              <span>Activity & State Log</span>
              <span className="rounded-full bg-primary/15 text-primary text-[10px] px-2 py-0.2 font-mono font-bold">
                {entries.length}
              </span>
              {hasErrors && (
                <span
                  data-testid="bottom-log-header-error-badge"
                  className="rounded-full bg-destructive/20 text-destructive text-[10px] px-1.5 py-0.2 font-mono font-bold"
                >
                  {errorEntries.length} err
                </span>
              )}
              {warnEntries.length > 0 && (
                <span
                  data-testid="bottom-log-header-warn-badge"
                  className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] px-1.5 py-0.2 font-mono font-bold"
                >
                  {warnEntries.length} warn
                </span>
              )}
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground ml-0.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 text-muted-foreground ml-0.5" />
              )}
            </button>

            {!isExpanded && latestEntry && (
              <div className="hidden md:flex items-center gap-1.5 min-w-0 text-[11px] text-muted-foreground truncate border-l border-border/60 pl-2">
                <span
                  className={`font-bold font-mono uppercase text-[9px] px-1 py-0.2 rounded ${
                    latestEntry.level === "ERROR"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {latestEntry.level}
                </span>
                <span className="font-semibold text-foreground truncate">
                  {latestEntry.category}:
                </span>
                <span className="truncate">{latestEntry.message}</span>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="flex items-center flex-wrap gap-1.5 min-w-0 max-w-full">
            {hasErrors && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="bottom-log-copy-error-only-btn"
                  onClick={() => void handleCopyErrorOnly(latestError?.id)}
                  className="h-7 px-2 text-[11px] flex items-center gap-1 font-medium border-destructive/40 text-destructive hover:bg-destructive/10"
                  title="Copy only the error log entry without surrounding logs"
                >
                  {copiedErrorAction === "error-only:header" ||
                  copiedErrorAction === `error-only:${latestError?.id}` ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span>Copied Error!</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-3 w-3" />
                      <span>Copy Error Only</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="bottom-log-copy-around-error-btn"
                  onClick={() => void handleCopyAroundError(latestError?.id)}
                  className="h-7 px-2 text-[11px] flex items-center gap-1 font-medium border-amber-500/40 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10"
                  title="Copy only the log window immediately around the latest error (not all logs)"
                >
                  {copiedErrorAction === "around-error:header" ||
                  copiedErrorAction === `around-error:${latestError?.id}` ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" />
                      <span>Copied Window!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy Around Error</span>
                    </>
                  )}
                </Button>
              </>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="bottom-log-copy-all-button"
              onClick={() => void handleCopyAll()}
              className="h-7 px-2.5 text-[11px] flex items-center gap-1.5 font-medium border-rose-500/40 text-foreground hover:bg-rose-500/10"
              title="Copy all activity log, timestamps, state machine actions and reproduction data to clipboard"
            >
              {copyStatus === "copied" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span>Copied All!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-rose-500" />
                  <span>Copy All Log to Clipboard</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="bottom-log-copy-button"
              onClick={() => void handleCopyAll()}
              className="h-7 px-2 text-[11px] hidden sm:flex items-center gap-1"
              title="Copy log to clipboard"
            >
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              data-testid="bottom-log-clear-button"
              onClick={handleClear}
              disabled={entries.length === 0}
              className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1"
              title="Clear all log entries"
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">Clear</span>
            </Button>
            {onClose && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                data-testid="bottom-log-close-btn"
                onClick={onClose}
                className="h-7 px-1.5 text-[11px] text-muted-foreground hover:text-foreground flex items-center"
                title="Hide Activity & State Log"
                aria-label="Hide Activity & State Log"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Expanded Log Entries Container */}
        {isExpanded && (
          <div
            id="bottom-log-content"
            ref={containerRef}
            data-testid="bottom-log-content"
            className="border-t border-border/60 bg-muted/20 max-h-[50vh] sm:max-h-[28rem] overflow-y-auto p-2 pb-14 sm:p-3 sm:pb-14 space-y-2 text-xs font-mono"
          >
            {/* Filter, Grouping, Noise-Hiding, Folding, Issues Spotlight & Search Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border/40">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {/* Filter Tabs: All / Issues / Actions & Errors */}
                <div className="flex items-center border border-border rounded-md overflow-hidden bg-background text-[11px]">
                  <button
                    type="button"
                    data-testid="bottom-log-filter-all"
                    onClick={() => {
                      setFilterLevel("ALL");
                      setContextTargetId(null);
                    }}
                    className={`px-2 py-0.5 transition-colors cursor-pointer ${
                      filterLevel === "ALL" && !contextTargetId
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    data-testid="bottom-log-filter-issues"
                    onClick={() => {
                      setFilterLevel("ISSUES");
                      setContextTargetId(null);
                    }}
                    className={`px-2 py-0.5 transition-colors cursor-pointer ${
                      filterLevel === "ISSUES" && !contextTargetId
                        ? "bg-destructive text-destructive-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Issues ({issueEntries.length})
                  </button>
                  <button
                    type="button"
                    data-testid="bottom-log-filter-actions-errors"
                    onClick={() => {
                      setFilterLevel("ACTIONS_ERRORS");
                      setContextTargetId(null);
                    }}
                    className={`px-2 py-0.5 transition-colors cursor-pointer ${
                      filterLevel === "ACTIONS_ERRORS" && !contextTargetId
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Actions/Errors
                  </button>
                </div>

                {/* Group toggle + Dimension Switcher (Level / Category / Event) */}
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={groupMode !== "flat" ? "default" : "outline"}
                    data-testid="bottom-log-group-by-type-btn"
                    onClick={() => {
                      setContextTargetId(null);
                      setGroupMode((prev) => (prev !== "flat" ? "flat" : lastGroupDimension));
                    }}
                    aria-pressed={groupMode !== "flat"}
                    className="h-7 px-2 text-[11px] flex items-center gap-1"
                    title="Group messages to surface Errors & Warnings first and collapse routine chatter"
                  >
                    <Layers className="h-3 w-3" />
                    <span>Group by Type</span>
                  </Button>

                  <div
                    className="flex items-center border border-border rounded-md overflow-hidden bg-background text-[10px]"
                    role="group"
                    aria-label="Grouping dimension"
                  >
                    {(
                      [
                        { id: "byType", label: "Level" },
                        { id: "byCategory", label: "Category" },
                        { id: "byMessage", label: "Event" },
                      ] as const
                    ).map((dim) => (
                      <button
                        key={dim.id}
                        type="button"
                        data-testid={`bottom-log-group-dim-${dim.id}`}
                        onClick={() => handleSelectGroupDimension(dim.id)}
                        aria-pressed={groupMode === dim.id}
                        className={`px-1.5 py-0.5 transition-colors cursor-pointer ${
                          groupMode === dim.id
                            ? "bg-primary text-primary-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {dim.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hide Noise toggle */}
                <Button
                  type="button"
                  size="sm"
                  variant={hideNoise ? "default" : "outline"}
                  data-testid="bottom-log-hide-noise-btn"
                  onClick={() => {
                    setContextTargetId(null);
                    setHideNoise((prev) => !prev);
                  }}
                  aria-pressed={hideNoise}
                  className="h-7 px-2 text-[11px] flex items-center gap-1"
                  title="Hide routine chatter (INFO, SYNC, TTS, SUBTITLES, 2xx NETWORK, and routine ACTION events) while keeping errors, warnings, and anomalies"
                >
                  <EyeOff className="h-3 w-3" />
                  <span>Hide Noise</span>
                  {hideNoise && hiddenNoiseCount > 0 && (
                    <span className="rounded-full bg-background/20 px-1 text-[9px] font-mono">
                      -{hiddenNoiseCount}
                    </span>
                  )}
                </Button>

                {/* Collapse Repeats (×N) toggle */}
                <Button
                  type="button"
                  size="sm"
                  variant={collapseRepeats ? "default" : "outline"}
                  data-testid="bottom-log-collapse-repeats-btn"
                  onClick={() => {
                    setContextTargetId(null);
                    setCollapseRepeats((prev) => !prev);
                  }}
                  aria-pressed={collapseRepeats}
                  className="h-7 px-2 text-[11px] flex items-center gap-1"
                  title="Collapse consecutive identical messages into a single row with ×N repeat badge"
                >
                  <Repeat className="h-3 w-3" />
                  <span>Collapse Repeats</span>
                  {collapseRepeats && collapsedSavedCount > 0 && groupMode === "flat" && (
                    <span className="rounded-full bg-background/20 px-1 text-[9px] font-mono">
                      -{collapsedSavedCount}
                    </span>
                  )}
                </Button>

                {/* Fold / Unfold All Details toggle */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="bottom-log-toggle-fold-all-btn"
                  onClick={handleToggleFoldAll}
                  className="h-7 px-2 text-[11px] flex items-center gap-1"
                  title={unfoldAll ? "Fold all message details" : "Unfold all message details"}
                >
                  <ChevronsUpDown className="h-3 w-3" />
                  <span>{unfoldAll ? "Fold All" : "Unfold All"}</span>
                </Button>
              </div>

              <div className="relative flex-1 min-w-[160px] max-w-xs">
                <Search className="h-3 w-3 text-muted-foreground absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="bottom-log-search-input"
                  placeholder="Search category, message, or level..."
                  className="w-full h-7 rounded border border-border bg-background pl-6 pr-6 text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="Clear log search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {hasIssues && (
                <div
                  data-testid="bottom-log-issues-bar"
                  className="flex flex-wrap items-center gap-1.5 rounded border border-destructive/30 bg-destructive/5 px-2 py-1 text-[11px]"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  <span className="font-semibold text-foreground">
                    {errorEntries.length} Error{errorEntries.length === 1 ? "" : "s"}
                    {warnEntries.length > 0
                      ? `, ${warnEntries.length} Warning${warnEntries.length === 1 ? "" : "s"}`
                      : ""}
                  </span>
                  <button
                    type="button"
                    data-testid="bottom-log-prev-issue-btn"
                    onClick={() => handleStepIssue(-1)}
                    className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] hover:bg-muted cursor-pointer"
                    title="Jump to previous issue"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    data-testid="bottom-log-next-issue-btn"
                    onClick={() => handleStepIssue(1)}
                    className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] hover:bg-muted cursor-pointer"
                    title="Jump to next issue"
                  >
                    Next
                  </button>
                  {latestIssue && (
                    <button
                      type="button"
                      data-testid="bottom-log-inspect-around-latest-btn"
                      onClick={() => handleOpenAroundIssue(latestIssue.id)}
                      className="inline-flex items-center gap-1 rounded bg-sky-500/15 border border-sky-500/40 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                    >
                      <Crosshair className="h-3 w-3" />
                      <span>View Around Latest Issue</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Context Around Issue Mode */}
            {contextWindow ? (
              <div className="space-y-2" data-testid="bottom-log-context-view">
                <div
                  data-testid="bottom-log-context-banner"
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Crosshair className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300 shrink-0" />
                    <span className="font-semibold text-foreground">
                      Showing records {contextWindow.startIdx + 1}..{contextWindow.endIdx} of{" "}
                      {entries.length} around [{contextWindow.targetEntry.level}]{" "}
                      {contextWindow.targetEntry.category}
                    </span>
                    <span className="text-muted-foreground">(chronological order)</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="bottom-log-context-expand-btn"
                      onClick={() => {
                        setContextBeforeCount((b) => b + 8);
                        setContextAfterCount((a) => a + 4);
                      }}
                      className="rounded border border-border bg-background px-2 py-0.5 text-[10px] hover:bg-muted cursor-pointer"
                    >
                      Widen (±8/+4)
                    </button>
                    <button
                      type="button"
                      data-testid="bottom-log-context-close-btn"
                      onClick={() => setContextTargetId(null)}
                      className="rounded border border-border bg-background px-2 py-0.5 text-[10px] font-semibold hover:bg-muted cursor-pointer"
                    >
                      Back to All Logs
                    </button>
                  </div>
                </div>

                <ol className="space-y-1.5" data-testid="bottom-log-context-list">
                  {contextWindow.entries.map((entry) =>
                    renderLogEntryRow(entry, {
                      isContextTarget: entry.id === contextWindow.targetEntry.id,
                      isContextNeighbor: entry.id !== contextWindow.targetEntry.id,
                    }),
                  )}
                </ol>
              </div>
            ) : visibleEntries.length === 0 ? (
              <p
                className="text-center py-4 text-xs text-muted-foreground"
                data-testid="bottom-log-empty"
              >
                {entries.length === 0
                  ? "No state machine or activity logs recorded yet."
                  : "No log entries match the active filters."}
              </p>
            ) : groupMode === "byType" ? (
              <div className="space-y-2" data-testid="bottom-log-grouped-list">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
                  <span>
                    Grouped by level ({groupedByType.length} types, {visibleEntries.length} records)
                    — issues expanded first, routine noise folded
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="bottom-log-groups-expand-all-btn"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        groupedByType.forEach((g) => {
                          next[`byType:${g.level}`] = true;
                        });
                        setGroupExpandedOverrides((prev) => ({ ...prev, ...next }));
                      }}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Expand All Groups
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      data-testid="bottom-log-groups-collapse-noise-btn"
                      onClick={() => setGroupExpandedOverrides({})}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Collapse Noise
                    </button>
                  </div>
                </div>

                {groupedByType.map((group) => {
                  const overrideKey = `byType:${group.level}`;
                  const isGroupOpen =
                    groupExpandedOverrides[overrideKey] !== undefined
                      ? groupExpandedOverrides[overrideKey]
                      : group.defaultExpanded;
                  const groupItems = collapseRepeats
                    ? collapseConsecutiveRepeatedEntries(group.entries, focusedEntryId)
                    : group.entries.map((entry) => ({
                        entry,
                        repeatCount: 1,
                        repeatedEntries: [entry],
                        firstFormattedTime: entry.formattedTime,
                        latestFormattedTime: entry.formattedTime,
                      }));

                  return (
                    <section
                      key={group.level}
                      data-testid={`bottom-log-group-${group.level}`}
                      className={`rounded border ${
                        group.level === "ERROR"
                          ? "border-destructive/40 bg-destructive/5"
                          : group.level === "WARN"
                            ? "border-amber-500/40 bg-amber-500/5"
                            : "border-border/60 bg-background/40"
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`bottom-log-group-toggle-${group.level}`}
                        onClick={() =>
                          setGroupExpandedOverrides((prev) => ({
                            ...prev,
                            [overrideKey]: !isGroupOpen,
                          }))
                        }
                        aria-expanded={isGroupOpen}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-muted/40 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isGroupOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase font-mono shrink-0 ${getLevelBadgeClasses(
                              group.level,
                            )}`}
                          >
                            {group.level}
                          </span>
                          <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] font-bold text-foreground shrink-0">
                            {group.count}
                          </span>
                          {group.isNoise && !isGroupOpen && (
                            <span className="text-[10px] text-muted-foreground italic shrink-0">
                              (noise collapsed)
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground truncate">
                            {group.latestFormattedTime} — {group.latestMessage}
                          </span>
                        </div>
                      </button>

                      {isGroupOpen && (
                        <ol
                          data-testid={`bottom-log-group-list-${group.level}`}
                          className="space-y-1.5 p-2 pt-1 border-t border-border/40"
                        >
                          {groupItems.map((item) =>
                            renderLogEntryRow(item.entry, { collapseMeta: item }),
                          )}
                        </ol>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : groupMode === "byCategory" ? (
              <div className="space-y-2" data-testid="bottom-log-grouped-list">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
                  <span>
                    Grouped by category ({groupedByCategory.length} categories,{" "}
                    {visibleEntries.length} records) — issue-bearing categories first
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="bottom-log-groups-expand-all-btn"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        groupedByCategory.forEach((g) => {
                          next[`byCategory:${g.key}`] = true;
                        });
                        setGroupExpandedOverrides((prev) => ({ ...prev, ...next }));
                      }}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Expand All Groups
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      data-testid="bottom-log-groups-collapse-noise-btn"
                      onClick={() => setGroupExpandedOverrides({})}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Collapse Noise
                    </button>
                  </div>
                </div>

                {groupedByCategory.map((group) => {
                  const slug = toGroupTestIdSlug(group.category);
                  const overrideKey = `byCategory:${group.key}`;
                  const isGroupOpen =
                    groupExpandedOverrides[overrideKey] !== undefined
                      ? groupExpandedOverrides[overrideKey]
                      : group.defaultExpanded;
                  const groupItems = collapseRepeats
                    ? collapseConsecutiveRepeatedEntries(group.entries, focusedEntryId)
                    : group.entries.map((entry) => ({
                        entry,
                        repeatCount: 1,
                        repeatedEntries: [entry],
                        firstFormattedTime: entry.formattedTime,
                        latestFormattedTime: entry.formattedTime,
                      }));

                  return (
                    <section
                      key={group.key}
                      data-testid={`bottom-log-group-category-${slug}`}
                      data-category={group.category}
                      data-has-issues={group.hasIssues ? "true" : "false"}
                      className={`rounded border ${
                        group.errorCount > 0
                          ? "border-destructive/40 bg-destructive/5"
                          : group.warnCount > 0
                            ? "border-amber-500/40 bg-amber-500/5"
                            : "border-border/60 bg-background/40"
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`bottom-log-group-toggle-category-${slug}`}
                        onClick={() =>
                          setGroupExpandedOverrides((prev) => ({
                            ...prev,
                            [overrideKey]: !isGroupOpen,
                          }))
                        }
                        aria-expanded={isGroupOpen}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-muted/40 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isGroupOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="text-[11px] font-bold text-foreground shrink-0">
                            [{group.category}]
                          </span>
                          <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] font-bold text-foreground shrink-0">
                            {group.count}
                          </span>
                          {group.errorCount > 0 && (
                            <span className="rounded-full bg-destructive/20 text-destructive px-1.5 py-0.2 text-[10px] font-bold shrink-0">
                              {group.errorCount} err
                            </span>
                          )}
                          {group.warnCount > 0 && (
                            <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-1.5 py-0.2 text-[10px] font-bold shrink-0">
                              {group.warnCount} warn
                            </span>
                          )}
                          {group.isNoiseOnly && !isGroupOpen && (
                            <span className="text-[10px] text-muted-foreground italic shrink-0">
                              (noise collapsed)
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground truncate">
                            {group.latestFormattedTime} — {group.latestMessage}
                          </span>
                        </div>
                      </button>

                      {isGroupOpen && (
                        <ol
                          data-testid={`bottom-log-group-list-category-${slug}`}
                          className="space-y-1.5 p-2 pt-1 border-t border-border/40"
                        >
                          {groupItems.map((item) =>
                            renderLogEntryRow(item.entry, { collapseMeta: item }),
                          )}
                        </ol>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : groupMode === "byMessage" ? (
              <div className="space-y-2" data-testid="bottom-log-grouped-list">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground px-1">
                  <span>
                    Grouped by event ({groupedByMessage.length} unique events,{" "}
                    {visibleEntries.length} records) — repeated messages merged across the log
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="bottom-log-groups-expand-all-btn"
                      onClick={() => {
                        const next: Record<string, boolean> = {};
                        groupedByMessage.forEach((g) => {
                          next[`byMessage:${g.key}`] = true;
                        });
                        setGroupExpandedOverrides((prev) => ({ ...prev, ...next }));
                      }}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Expand All Groups
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      data-testid="bottom-log-groups-collapse-noise-btn"
                      onClick={() => setGroupExpandedOverrides({})}
                      className="underline hover:text-foreground cursor-pointer"
                    >
                      Collapse Noise
                    </button>
                  </div>
                </div>

                {groupedByMessage.map((group, idx) => {
                  const overrideKey = `byMessage:${group.key}`;
                  const isGroupOpen =
                    groupExpandedOverrides[overrideKey] !== undefined
                      ? groupExpandedOverrides[overrideKey]
                      : group.defaultExpanded;

                  return (
                    <section
                      key={group.key}
                      data-testid={`bottom-log-group-event-${idx}`}
                      data-level={group.level}
                      data-category={group.category}
                      data-repeat-count={String(group.count)}
                      className={`rounded border ${
                        group.level === "ERROR"
                          ? "border-destructive/40 bg-destructive/5"
                          : group.level === "WARN"
                            ? "border-amber-500/40 bg-amber-500/5"
                            : "border-border/60 bg-background/40"
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`bottom-log-group-toggle-event-${idx}`}
                        onClick={() =>
                          setGroupExpandedOverrides((prev) => ({
                            ...prev,
                            [overrideKey]: !isGroupOpen,
                          }))
                        }
                        aria-expanded={isGroupOpen}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-muted/40 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {isGroupOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase font-mono shrink-0 ${getLevelBadgeClasses(
                              group.level,
                            )}`}
                          >
                            {group.level}
                          </span>
                          <span className="text-[11px] font-semibold text-foreground shrink-0">
                            [{group.category}]
                          </span>
                          <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-1.5 py-0.2 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300 shrink-0">
                            ×{group.count}
                          </span>
                          {group.isNoise && !isGroupOpen && (
                            <span className="text-[10px] text-muted-foreground italic shrink-0">
                              (noise)
                            </span>
                          )}
                          <span className="text-[11px] text-foreground/90 truncate">
                            {formatLogPreviewLine(group.message, 100)}
                          </span>
                        </div>
                        <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground shrink-0">
                          {group.count > 1 && group.firstFormattedTime !== group.latestFormattedTime
                            ? `${group.firstFormattedTime} → ${group.latestFormattedTime}`
                            : group.latestFormattedTime}
                        </span>
                      </button>

                      {isGroupOpen && (
                        <ol
                          data-testid={`bottom-log-group-list-event-${idx}`}
                          className="space-y-1.5 p-2 pt-1 border-t border-border/40"
                        >
                          {group.entries.map((entry) => renderLogEntryRow(entry))}
                        </ol>
                      )}
                    </section>
                  );
                })}
              </div>
            ) : (
              <ol className="space-y-1.5" data-testid="bottom-log-list">
                {flatDisplayItems.map((item) =>
                  renderLogEntryRow(item.entry, { collapseMeta: item }),
                )}
              </ol>
            )}
          </div>
        )}
      </footer>
    );
  },
);
