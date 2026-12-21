export type SubtitleFetchMethod =
  "server" | "anon" | "session" | "cache" | "direct" | "interception" | "fixture" | "manual";

export type SubtitleFetchChannel = "server" | "client" | "cache" | "fixture" | "manual";

export interface SubtitleFetchAnnouncementParams {
  languageName: string;
  langCode?: string;
  method?: SubtitleFetchMethod;
  cuesCount?: number;
}

const METHOD_LABELS: Record<SubtitleFetchMethod, string> = {
  server: "via server",
  anon: "via client anonymously",
  session: "via client with session",
  cache: "from cache",
  direct: "via client directly",
  interception: "via client from video captions",
  fixture: "from fixture",
  manual: "manually",
};

const METHOD_CHANNELS: Record<SubtitleFetchMethod, SubtitleFetchChannel> = {
  server: "server",
  anon: "client",
  session: "client",
  direct: "client",
  interception: "client",
  cache: "cache",
  fixture: "fixture",
  manual: "manual",
};

export function getSubtitleFetchChannel(method?: SubtitleFetchMethod): SubtitleFetchChannel | null {
  if (!method) return null;
  return METHOD_CHANNELS[method] ?? null;
}

export function describeSubtitleFetchMethod(method?: SubtitleFetchMethod): string {
  if (!method) return "";
  return METHOD_LABELS[method] ?? "";
}

export function buildSubtitleFetchAnnouncement({
  languageName,
  langCode,
  method,
}: SubtitleFetchAnnouncementParams): string {
  const cleanName = (languageName || langCode || "Subtitles").split("(")[0].trim();
  const methodPhrase = describeSubtitleFetchMethod(method);
  if (methodPhrase) {
    return `${cleanName} subtitles fetched ${methodPhrase}`;
  }
  return `${cleanName} subtitles fetched`;
}
