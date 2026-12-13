import { useSyncExternalStore } from "react";
import { logNetwork } from "./logBuffer";

export interface NetworkRequestRecord {
  id: string;
  url: string;
  method: string;
  type: "fetch" | "timedtext_interception" | "native_bridge" | "server_proxy";
  startTime: number;
  duration?: number;
  status: number;
  responseBodyPreview?: string; // Strictly first X=250 characters
  fullResponseBody?: string; // Complete raw or formatted response body
  error?: string;
  isPending?: boolean;
  attemptMode?: "tlang" | "lang";
  attemptSend?: "session" | "anon";
}

export const MAX_RESPONSE_BODY_PREVIEW_CHARS = 250;

/**
 * Truncate response body strictly to the first X=250 characters
 */
export function truncateResponseBody(
  body: unknown,
  maxChars = MAX_RESPONSE_BODY_PREVIEW_CHARS,
): string {
  if (body === undefined || body === null) return "";
  const str = typeof body === "string" ? body : JSON.stringify(body);
  return str.slice(0, maxChars);
}

// Backward compatibility aliases
export const truncateToFirst15Chars = truncateResponseBody;
export const truncateToFirst50Chars = truncateResponseBody;
export const truncateToFirst200Chars = truncateResponseBody;
export const truncateToFirst250Chars = truncateResponseBody;

let requests: NetworkRequestRecord[] = [];
let timedTextRequests: NetworkRequestRecord[] = [];
const listeners = new Set<() => void>();
const timedTextListeners = new Set<() => void>();

function isTimedTextUrl(url: string): boolean {
  return typeof url === "string" && url.includes("/api/timedtext");
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function notifyTimedText() {
  for (const listener of timedTextListeners) {
    listener();
  }
}

export function trackNetworkRequest(
  url: string,
  method = "GET",
  type: "fetch" | "timedtext_interception" | "native_bridge" | "server_proxy" = "fetch",
  options?: {
    attemptMode?: "tlang" | "lang";
    attemptSend?: "session" | "anon";
  },
) {
  const id = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const startTime = Date.now();
  const isTimedText = isTimedTextUrl(url);

  const record: NetworkRequestRecord = {
    id,
    url,
    method,
    type,
    startTime,
    status: 0,
    isPending: true,
    attemptMode: options?.attemptMode,
    attemptSend: options?.attemptSend,
  };

  requests = [record, ...requests.slice(0, 99)];
  if (isTimedText) {
    timedTextRequests = [record, ...timedTextRequests.slice(0, 99)];
    notifyTimedText();
  }
  notify();

  return {
    id,
    complete: (status: number, responseBody?: unknown) => {
      const duration = Date.now() - startTime;
      const fullStr =
        responseBody === undefined || responseBody === null
          ? ""
          : typeof responseBody === "string"
            ? responseBody
            : JSON.stringify(responseBody, null, 2);
      const preview = truncateResponseBody(fullStr, MAX_RESPONSE_BODY_PREVIEW_CHARS);
      const updateRecord = (req: NetworkRequestRecord) =>
        req.id === id
          ? {
              ...req,
              status,
              duration,
              isPending: false,
              responseBodyPreview: preview,
              fullResponseBody: fullStr,
            }
          : req;
      requests = requests.map(updateRecord);
      if (isTimedText) {
        timedTextRequests = timedTextRequests.map(updateRecord);
      }
      try {
        logNetwork({
          category: type === "timedtext_interception" ? "Interception" : "Network",
          url,
          method,
          status,
          duration,
          responseBody: preview,
          message: `${method} ${url} (${status})`,
        });
      } catch {
        // ignore log error
      }
      if (isTimedText) {
        notifyTimedText();
      }
      notify();
    },
    fail: (error: string, status?: number, responseBody?: unknown) => {
      const duration = Date.now() - startTime;
      const fullStr =
        responseBody === undefined || responseBody === null
          ? undefined
          : typeof responseBody === "string"
            ? responseBody
            : JSON.stringify(responseBody, null, 2);
      const preview =
        fullStr !== undefined
          ? truncateResponseBody(fullStr, MAX_RESPONSE_BODY_PREVIEW_CHARS)
          : undefined;
      const updateRecord = (req: NetworkRequestRecord) =>
        req.id === id
          ? {
              ...req,
              error,
              duration,
              isPending: false,
              status: status !== undefined && status > 0 ? status : req.status || 0,
              ...(fullStr !== undefined
                ? { fullResponseBody: fullStr, responseBodyPreview: preview }
                : {}),
            }
          : req;
      requests = requests.map(updateRecord);
      if (isTimedText) {
        timedTextRequests = timedTextRequests.map(updateRecord);
      }
      try {
        logNetwork({
          category: type === "timedtext_interception" ? "Interception" : "Network",
          url,
          method,
          status: status !== undefined && status > 0 ? status : 500,
          duration,
          responseBody: preview || error,
          message: `${method} ${url} FAILED: ${error}`,
        });
      } catch {
        // ignore log error
      }
      if (isTimedText) {
        notifyTimedText();
      }
      notify();
    },
  };
}

export function clearNetworkRequests() {
  const hadTimedText = timedTextRequests.length > 0;
  requests = [];
  timedTextRequests = [];
  if (hadTimedText) {
    notifyTimedText();
  }
  notify();
}

export function getNetworkRequests(): NetworkRequestRecord[] {
  return requests;
}

export function getTimedTextNetworkRequests(): NetworkRequestRecord[] {
  return timedTextRequests;
}

export function subscribeToNetworkRequests(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeToTimedTextNetworkRequests(listener: () => void) {
  timedTextListeners.add(listener);
  return () => {
    timedTextListeners.delete(listener);
  };
}

const EMPTY_NETWORK_REQUESTS: NetworkRequestRecord[] = [];

export function useNetworkRequests(): NetworkRequestRecord[] {
  return useSyncExternalStore(
    subscribeToNetworkRequests,
    getNetworkRequests,
    () => EMPTY_NETWORK_REQUESTS,
  );
}

export function useTimedTextNetworkRequests(): NetworkRequestRecord[] {
  return useSyncExternalStore(
    subscribeToTimedTextNetworkRequests,
    getTimedTextNetworkRequests,
    () => EMPTY_NETWORK_REQUESTS,
  );
}

/**
 * Check if a network request is genuinely successful with a non-empty response body
 */
export function isSuccessfulFetch(req: NetworkRequestRecord): boolean {
  if (req.isPending) return false;
  if (req.error) return false;
  if (req.status !== 200) return false;
  if (!req.fullResponseBody || req.fullResponseBody.trim() === "") return false;
  return true;
}

/**
 * Extracts target translation language code ('tlang' query param) from a URL if present
 */
export function extractTlang(url: string): string | null {
  try {
    const parsed = new URL(url, "https://www.youtube.com");
    return parsed.searchParams.get("tlang");
  } catch {
    const match = /[?&]tlang=([^&#]+)/i.exec(url);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

/**
 * Extracts base or replaced language code ('lang' query param) from a URL if present
 */
export function extractLang(url: string): string | null {
  try {
    const parsed = new URL(url, "https://www.youtube.com");
    return parsed.searchParams.get("lang");
  } catch {
    const match = /[?&]lang=([^&#]+)/i.exec(url);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

/**
 * Formats a network request into a formatted multi-line string for clipboard copy
 */
export function formatRequestForClipboard(req: NetworkRequestRecord): string {
  const tlang = extractTlang(req.url);
  const lines = [
    `=== Network Request ${req.id} ===`,
    `URL: ${req.url}`,
    `Method: ${req.method}`,
    `Type: ${req.type}`,
    `Status: ${req.isPending ? "PENDING" : req.status === 200 && (!req.fullResponseBody || req.fullResponseBody.trim() === "") ? "200 OK (Empty response body — 0 chars)" : req.status === 429 ? "429 (Too Many Requests / Bot Detection)" : req.status}`,
    req.duration !== undefined ? `Duration: ${req.duration}ms` : null,
    tlang ? `Target Language (tlang): ${tlang}` : null,
    req.attemptMode ? `Attempt Mode: ${req.attemptMode}` : null,
    req.attemptSend ? `Sending Method: ${req.attemptSend}` : null,
    req.error ? `Error: ${req.error}` : null,
    `Response Body Length: ${req.fullResponseBody ? req.fullResponseBody.length : 0} characters`,
    `Response:`,
    req.fullResponseBody ||
      (req.status === 200 ? "[Empty response body — 0 chars]" : "[No response body]"),
  ];
  return lines.filter((l): l is string => Boolean(l)).join("\n");
}
