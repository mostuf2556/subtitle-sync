import type { LogEntry } from "@/utils/logBuffer";

export type LogFilterLevel = "ALL" | "ISSUES" | "ACTIONS_ERRORS";
export type LogGroupDimension = "byType" | "byCategory" | "byMessage";
export type LogGroupMode = "flat" | LogGroupDimension;

export const LOG_TYPE_PRIORITY_ORDER: readonly LogEntry["level"][] = [
  "ERROR",
  "WARN",
  "NETWORK",
  "ACTION",
  "SUBTITLES",
  "TTS",
  "SYNC",
  "INFO",
  "SUCCESS",
];

export const ANOMALY_ACTION_MESSAGE_PATTERN = /DELAY|UNEXPECTED|FAIL|ERROR|TIMEOUT|STALL|SPURIOUS/i;

export interface LogTypeGroup {
  level: LogEntry["level"];
  entries: LogEntry[];
  count: number;
  isIssue: boolean;
  isNoise: boolean;
  latestFormattedTime: string;
  latestMessage: string;
  defaultExpanded: boolean;
}

export interface LogCategoryGroup {
  key: string;
  category: string;
  entries: LogEntry[];
  count: number;
  errorCount: number;
  warnCount: number;
  hasIssues: boolean;
  isNoiseOnly: boolean;
  latestLevel: LogEntry["level"];
  latestFormattedTime: string;
  latestTimestamp: number;
  latestMessage: string;
  defaultExpanded: boolean;
}

export interface LogMessageGroup {
  key: string;
  level: LogEntry["level"];
  category: string;
  message: string;
  entries: LogEntry[];
  count: number;
  isIssue: boolean;
  isNoise: boolean;
  firstFormattedTime: string;
  latestFormattedTime: string;
  latestTimestamp: number;
  defaultExpanded: boolean;
}

export interface CollapsedLogEntryItem {
  entry: LogEntry;
  repeatCount: number;
  repeatedEntries: LogEntry[];
  firstFormattedTime: string;
  latestFormattedTime: string;
}

export interface LogContextWindow {
  targetEntry: LogEntry;
  targetIndex: number;
  startIdx: number;
  endIdx: number;
  entries: LogEntry[];
}

export function isIssueLogLevel(level: LogEntry["level"]): boolean {
  return level === "ERROR" || level === "WARN";
}

export function isNoiseLogLevel(level: LogEntry["level"]): boolean {
  return (
    level === "INFO" ||
    level === "SYNC" ||
    level === "TTS" ||
    level === "SUBTITLES" ||
    level === "SUCCESS"
  );
}

export function isAnomalyActionEntry(entry: LogEntry): boolean {
  if (entry.level !== "ACTION") return false;
  return ANOMALY_ACTION_MESSAGE_PATTERN.test(entry.message || "");
}

export function isNoisyLogEntry(entry: LogEntry): boolean {
  if (isIssueLogLevel(entry.level)) {
    return false;
  }
  if (entry.level === "ACTION") {
    return !isAnomalyActionEntry(entry);
  }
  if (entry.level === "NETWORK") {
    return entry.status !== undefined && entry.status < 400;
  }
  return isNoiseLogLevel(entry.level);
}

export function formatLogPreviewLine(message: string, maxLength: number = 140): string {
  const normalized = (message || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1)}…`;
}

export function hasExpandableLogPayload(entry: LogEntry, precedingActionsCount: number): boolean {
  if (entry.details !== undefined) return true;
  if (entry.stack) return true;
  if (entry.truncatedResponseBody) return true;
  if (entry.url) return true;
  if (precedingActionsCount > 0) return true;
  return entry.message.length > 140 || entry.message.includes("\n");
}

export function filterLogViewerEntries(
  entries: readonly LogEntry[],
  options: {
    filterLevel: LogFilterLevel;
    hideNoise: boolean;
    searchQuery?: string;
  },
): LogEntry[] {
  const { filterLevel, hideNoise, searchQuery = "" } = options;
  const trimmedQuery = searchQuery.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filterLevel === "ISSUES" && !isIssueLogLevel(entry.level)) {
      return false;
    }
    if (filterLevel === "ACTIONS_ERRORS" && entry.level !== "ACTION" && entry.level !== "ERROR") {
      return false;
    }
    if (hideNoise && isNoisyLogEntry(entry)) {
      return false;
    }
    if (trimmedQuery) {
      const haystack = [
        entry.level,
        entry.category,
        entry.message,
        entry.url || "",
        entry.status !== undefined ? String(entry.status) : "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(trimmedQuery)) {
        return false;
      }
    }
    return true;
  });
}

export function collapseConsecutiveRepeatedEntries(
  orderedEntries: readonly LogEntry[],
  focusedEntryId?: string | null,
): CollapsedLogEntryItem[] {
  if (orderedEntries.length === 0) return [];

  const result: CollapsedLogEntryItem[] = [];
  let currentRun: LogEntry[] = [];

  const flushRun = () => {
    if (currentRun.length === 0) return;
    const focusedMatch = focusedEntryId
      ? currentRun.find((item) => item.id === focusedEntryId)
      : undefined;
    const representative = focusedMatch || currentRun[0];

    let earliest = currentRun[0];
    let latest = currentRun[0];
    for (const item of currentRun) {
      if (item.timestamp < earliest.timestamp) earliest = item;
      if (item.timestamp > latest.timestamp) latest = item;
    }

    result.push({
      entry: representative,
      repeatCount: currentRun.length,
      repeatedEntries: currentRun,
      firstFormattedTime: earliest.formattedTime,
      latestFormattedTime: latest.formattedTime,
    });
    currentRun = [];
  };

  for (const entry of orderedEntries) {
    const prev = currentRun[currentRun.length - 1];
    if (
      prev &&
      prev.level === entry.level &&
      prev.category === entry.category &&
      prev.message === entry.message
    ) {
      currentRun.push(entry);
    } else {
      flushRun();
      currentRun = [entry];
    }
  }
  flushRun();

  return result;
}

export function groupLogEntriesByType(entries: readonly LogEntry[]): LogTypeGroup[] {
  const buckets = new Map<LogEntry["level"], LogEntry[]>();

  for (const entry of entries) {
    const existing = buckets.get(entry.level);
    if (existing) {
      existing.push(entry);
    } else {
      buckets.set(entry.level, [entry]);
    }
  }

  const orderedLevels: LogEntry["level"][] = [
    ...LOG_TYPE_PRIORITY_ORDER.filter((lvl) => buckets.has(lvl)),
    ...Array.from(buckets.keys()).filter((lvl) => !LOG_TYPE_PRIORITY_ORDER.includes(lvl)),
  ];

  return orderedLevels.map((level) => {
    const rawEntries = buckets.get(level) || [];
    const newestFirst = [...rawEntries].reverse();
    const latest = newestFirst[0];
    const isIssue = isIssueLogLevel(level);
    const isNoise = !isIssue && newestFirst.every((entry) => isNoisyLogEntry(entry));
    return {
      level,
      entries: newestFirst,
      count: newestFirst.length,
      isIssue,
      isNoise,
      latestFormattedTime: latest?.formattedTime || "",
      latestMessage: formatLogPreviewLine(latest?.message || "", 90),
      defaultExpanded: isIssue,
    };
  });
}

export function groupLogEntriesByCategory(entries: readonly LogEntry[]): LogCategoryGroup[] {
  const buckets = new Map<string, LogEntry[]>();

  for (const entry of entries) {
    const category = (entry.category || "General").trim() || "General";
    const existing = buckets.get(category);
    if (existing) {
      existing.push(entry);
    } else {
      buckets.set(category, [entry]);
    }
  }

  const groups: LogCategoryGroup[] = Array.from(buckets.entries()).map(([category, rawEntries]) => {
    const newestFirst = [...rawEntries].reverse();
    const latest = newestFirst[0];
    let errorCount = 0;
    let warnCount = 0;
    for (const entry of newestFirst) {
      if (entry.level === "ERROR") errorCount += 1;
      else if (entry.level === "WARN") warnCount += 1;
    }
    const hasIssues = errorCount > 0 || warnCount > 0;
    const isNoiseOnly = !hasIssues && newestFirst.every((entry) => isNoisyLogEntry(entry));

    return {
      key: category,
      category,
      entries: newestFirst,
      count: newestFirst.length,
      errorCount,
      warnCount,
      hasIssues,
      isNoiseOnly,
      latestLevel: latest.level,
      latestFormattedTime: latest.formattedTime,
      latestTimestamp: latest.timestamp,
      latestMessage: formatLogPreviewLine(latest.message, 90),
      defaultExpanded: hasIssues,
    };
  });

  return groups.sort((a, b) => {
    if (a.errorCount > 0 !== b.errorCount > 0) return a.errorCount > 0 ? -1 : 1;
    if (a.warnCount > 0 !== b.warnCount > 0) return a.warnCount > 0 ? -1 : 1;
    if (a.isNoiseOnly !== b.isNoiseOnly) return a.isNoiseOnly ? 1 : -1;
    if (a.errorCount !== b.errorCount) return b.errorCount - a.errorCount;
    if (a.warnCount !== b.warnCount) return b.warnCount - a.warnCount;
    return b.latestTimestamp - a.latestTimestamp;
  });
}

export function groupLogEntriesByMessage(entries: readonly LogEntry[]): LogMessageGroup[] {
  const buckets = new Map<string, LogEntry[]>();

  for (const entry of entries) {
    const category = (entry.category || "General").trim() || "General";
    const key = `${entry.level}::${category}::${entry.message}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.push(entry);
    } else {
      buckets.set(key, [entry]);
    }
  }

  const groups: LogMessageGroup[] = Array.from(buckets.entries()).map(([key, rawEntries]) => {
    const newestFirst = [...rawEntries].reverse();
    const latest = newestFirst[0];
    const earliest = newestFirst[newestFirst.length - 1];
    const isIssue = isIssueLogLevel(latest.level);
    const isNoise = !isIssue && newestFirst.every((entry) => isNoisyLogEntry(entry));

    return {
      key,
      level: latest.level,
      category: (latest.category || "General").trim() || "General",
      message: latest.message,
      entries: newestFirst,
      count: newestFirst.length,
      isIssue,
      isNoise,
      firstFormattedTime: earliest.formattedTime,
      latestFormattedTime: latest.formattedTime,
      latestTimestamp: latest.timestamp,
      defaultExpanded: isIssue,
    };
  });

  return groups.sort((a, b) => {
    const aError = a.level === "ERROR";
    const bError = b.level === "ERROR";
    if (aError !== bError) return aError ? -1 : 1;

    const aWarn = a.level === "WARN";
    const bWarn = b.level === "WARN";
    if (aWarn !== bWarn) return aWarn ? -1 : 1;

    if (a.isNoise !== b.isNoise) return a.isNoise ? 1 : -1;
    return b.latestTimestamp - a.latestTimestamp;
  });
}

export function getLogContextWindow(
  entries: readonly LogEntry[],
  targetId?: string | null,
  beforeCount: number = 8,
  afterCount: number = 4,
): LogContextWindow | null {
  if (entries.length === 0) return null;

  let targetIndex = targetId ? entries.findIndex((e) => e.id === targetId) : -1;
  if (targetIndex === -1) {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (isIssueLogLevel(entries[i].level)) {
        targetIndex = i;
        break;
      }
    }
  }
  if (targetIndex === -1) return null;

  const startIdx = Math.max(0, targetIndex - Math.max(0, beforeCount));
  const endIdx = Math.min(entries.length, targetIndex + Math.max(0, afterCount) + 1);
  return {
    targetEntry: entries[targetIndex],
    targetIndex,
    startIdx,
    endIdx,
    entries: entries.slice(startIdx, endIdx),
  };
}
