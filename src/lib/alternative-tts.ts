/**
 * Alternative Text-to-Speech (TTS) Service
 * Supports:
 * 1. Lovable Speak API (OpenAPI 3.1.0: https://tts3.lovable.app/api/public/openapi.json, Docs: https://tts3.lovable.app/docs)
 *    Endpoint: https://tts3.lovable.app/api/public/tts
 *    CORS enabled (access-control-allow-origin: *)
 *    Provides multi-provider synthesis: "auto", "google", "lovable", "openrouter", "gemini", "openai", "elevenlabs", "deepgram"
 * 2. Google Translate TTS (Legacy fallback)
 *    Endpoint: https://translate.google.com/translate_tts?ie=UTF-8&client=gtx&tl={lang}&q={text}
 */

import { useSyncExternalStore } from "react";
import { trackNetworkRequest } from "@/utils/networkTracker";
import { logStateMachineAction, logWarn } from "@/utils/logBuffer";
import { getCachedVoices, matchesLanguageCode, setCachedVoices } from "@/utils/speechVoiceUtils";

export const LOVABLE_TTS_BASE_URL = "https://tts3.lovable.app";
export const LOVABLE_TTS_ENDPOINT = "https://tts3.lovable.app/api/public/tts";
export const LOVABLE_TTS_DOCS_URL = "https://tts3.lovable.app/docs";
export const LOVABLE_TTS_OPENAPI_URL = "https://tts3.lovable.app/api/public/openapi.json";
export const LOVABLE_TTS_INFO_URL = "https://tts3.lovable.app/api/public/info";
export const LOVABLE_TTS_ACCESS_TOKEN_URL = "https://tts3.lovable.app/api/public/access-token";
export const LOVABLE_TTS_USAGE_URL = "https://tts3.lovable.app/api/public/usage";
export const LOVABLE_TTS_REPORT_USAGE_URL = "https://tts3.lovable.app/api/report/usage";
export const LOVABLE_TTS_SHARED_KEYS_URL = "https://tts3.lovable.app/api/public/openrouter-keys";
export const GOOGLE_TRANSLATE_TTS_ENDPOINT = "https://translate.google.com/translate_tts";

export const STORAGE_KEY_USE_ALTERNATIVE_TTS = "yt_use_alternative_tts_v1";
export const STORAGE_KEY_ALTERNATIVE_TTS_MODE = "yt_alternative_tts_mode_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_ENGINE = "yt_alternative_tts_engine_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_PROVIDER = "yt_alternative_tts_lovable_provider_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_VOICE = "yt_alternative_tts_lovable_voice_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_SPEED = "yt_alternative_tts_lovable_speed_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_OPTIONS = "yt_alternative_tts_lovable_options_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_METHOD = "yt_alternative_tts_lovable_method_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_FORMAT = "yt_alternative_tts_lovable_format_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_TARGET_LANG = "yt_alternative_tts_lovable_target_lang_v1";
const STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY = "yt_alternative_tts_lovable_api_key_v1";
export const STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN = "yt_speak_api_token_v1";
export const STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY = "yt_provider_api_key_v1";
export const STORAGE_KEY_ALTERNATIVE_TTS_ANONYMOUS_MODE = "yt_tts_anonymous_mode_v1";
export const STORAGE_KEY_TTS_FALLBACK_ORDER = "yt_tts_fallback_order_v1";
export const STORAGE_KEY_ALTERNATIVE_TTS_CUSTOM_AUTO_PROVIDERS = "yt_custom_auto_providers_v1";
const STORAGE_KEY_REMOTE_TTS_VALIDATION_RESULT = "yt_remote_tts_val_res_v1";

export type AlternativeTtsMode = "fallback_only" | "always";
export type AlternativeTtsEngine = "lovable";
export type LovableTtsProvider =
  "auto" | "google" | "lovable" | "openrouter" | "gemini" | "openai" | "elevenlabs" | "deepgram";
export type LovableTtsMethod = "get" | "post";
export type LovableTtsFormat = "binary" | "json";

export type TtsFallbackOrder = "tts3_native" | "native_tts3" | "native_only";

export const DEFAULT_TTS_FALLBACK_ORDER: TtsFallbackOrder = "native_tts3";

/**
 * Standard list of concrete providers selectable for the "auto" custom provider pool.
 */
export const SELECTABLE_AUTO_PROVIDERS: readonly LovableTtsProvider[] = [
  "google",
  "lovable",
  "openrouter",
  "gemini",
  "openai",
  "elevenlabs",
  "deepgram",
];

export const DEFAULT_CUSTOM_AUTO_PROVIDERS: LovableTtsProvider[] = [
  "google",
  "lovable",
  "gemini",
  "openrouter",
];

export interface ProviderTestResult {
  provider: LovableTtsProvider;
  ok: boolean;
  statusCode?: number;
  latencyMs: number;
  audioUrl?: string;
  error?: string;
  details?: string;
}

const memoryFallbackStore: Record<string, string> = {};

/**
 * Retrieves the configured TTS fallback order (TTS3 service -> Native or Native -> TTS3).
 */
export function getTtsFallbackOrder(): TtsFallbackOrder {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? (localStorage.getItem(STORAGE_KEY_TTS_FALLBACK_ORDER) as TtsFallbackOrder)
        : (memoryFallbackStore[STORAGE_KEY_TTS_FALLBACK_ORDER] as TtsFallbackOrder);
    if (stored === "tts3_native" || stored === "native_tts3" || stored === "native_only") {
      return stored;
    }
  } catch {
    // fallback
  }
  return DEFAULT_TTS_FALLBACK_ORDER;
}

/**
 * Persists the TTS fallback order.
 */
export function setTtsFallbackOrder(order: TtsFallbackOrder): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_TTS_FALLBACK_ORDER, order);
    }
  } catch (err) {
    console.warn("Failed to persist TTS fallback order:", err);
  }
  memoryFallbackStore[STORAGE_KEY_TTS_FALLBACK_ORDER] = order;
}

/**
 * Retrieves the user-configured list of providers to be included for "auto" selection.
 */
export function getCustomAutoProviders(): LovableTtsProvider[] {
  try {
    const raw =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_CUSTOM_AUTO_PROVIDERS)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_CUSTOM_AUTO_PROVIDERS];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter(
          (p: unknown) =>
            typeof p === "string" && (SELECTABLE_AUTO_PROVIDERS as readonly string[]).includes(p),
        ) as LovableTtsProvider[];
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_CUSTOM_AUTO_PROVIDERS];
}

/**
 * Persists the user-configured list of providers for "auto" selection.
 */
export function setCustomAutoProviders(providers: LovableTtsProvider[]): void {
  const filtered = providers.filter((p) =>
    (SELECTABLE_AUTO_PROVIDERS as readonly string[]).includes(p),
  );
  const toSave = filtered.length > 0 ? filtered : [...DEFAULT_CUSTOM_AUTO_PROVIDERS];
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        STORAGE_KEY_ALTERNATIVE_TTS_CUSTOM_AUTO_PROVIDERS,
        JSON.stringify(toSave),
      );
    }
  } catch (err) {
    console.warn("Failed to persist custom auto providers:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_CUSTOM_AUTO_PROVIDERS] = JSON.stringify(toSave);
}

/**
 * Checks if a token is a remote Speak API Personal Access / Bearer Token.
 * Tokens starting with 'spk_' (Personal API token) or 'tts_' (Temporary access token)
 * must be transmitted via the 'Authorization: Bearer <token>' HTTP header to https://tts3.lovable.app.
 * They MUST NEVER be passed as an upstream provider 'api_key' in the request body.
 */
export function isSpeakApiPersonalToken(token?: string | null): boolean {
  if (!token) return false;
  let t = token.trim();
  if (t.toLowerCase().startsWith("bearer ")) {
    t = t.slice(7).trim();
  }
  return t.startsWith("spk_") || t.startsWith("tts_");
}

/**
 * Checks if a key is an upstream provider API key (e.g. Lovable AI 'sk_', OpenRouter 'sk-or-', Gemini 'AIza').
 */
export function isUpstreamProviderApiKey(token?: string | null): boolean {
  if (!token) return false;
  const t = token.trim();
  return Boolean(t && !isSpeakApiPersonalToken(t));
}

export const LOVABLE_TTS_PROVIDERS: readonly LovableTtsProvider[] = [
  "auto",
  "google",
  "lovable",
  "openrouter",
  "gemini",
  "openai",
  "elevenlabs",
  "deepgram",
];

export const LOVABLE_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Aoede"] as const;

export const GEMINI_VOICES = ["Kore", "Puck", "Charon", "Fenrir", "Aoede"] as const;

export const OPENAI_VOICES = [
  "coral",
  "alloy",
  "ash",
  "ballad",
  "echo",
  "fable",
  "nova",
  "onyx",
  "sage",
  "shimmer",
  "verse",
] as const;

export const OPENROUTER_VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"] as const;

export const ELEVENLABS_VOICES = [
  "JBFqnCBsd6RMkjVDRZzb", // George (default)
  "21m00Tcm4TlvDq8ikWAM", // Rachel
  "AZnzlk1XvdvUeBnXmlld", // Domi
  "EXAVITQu4vr4xnSDxMaL", // Bella
  "ErXwobaYiN019PkySvjV", // Antoni
  "MF3mGyEYCl7XYWbV9V6O", // Elli
  "TxGEqnHWrfWFTfGW9XjX", // Josh
  "VR6AewLTigWG4xSOukaG", // Arnold
  "pNInz6obpgDQGcFmaJgB", // Adam
  "yoZ06aMxZJJ28mfd3POQ", // Sam
] as const;

export const DEEPGRAM_VOICES = [
  "aura-asteria-en",
  "aura-luna-en",
  "aura-stella-en",
  "aura-athena-en",
  "aura-hera-en",
  "aura-orion-en",
  "aura-arcas-en",
  "aura-perseus-en",
  "aura-angus-en",
  "aura-orpheus-en",
  "aura-helios-en",
  "aura-zeus-en",
] as const;

/**
 * Returns available prebuilt voice names / IDs for the selected provider.
 */
export function getVoicesForProvider(provider: LovableTtsProvider): readonly string[] {
  switch (provider) {
    case "lovable":
      return LOVABLE_VOICES;
    case "gemini":
      return GEMINI_VOICES;
    case "openai":
      return OPENAI_VOICES;
    case "openrouter":
      return OPENROUTER_VOICES;
    case "elevenlabs":
      return ELEVENLABS_VOICES;
    case "deepgram":
      return DEEPGRAM_VOICES;
    case "google":
    case "auto":
    default:
      return [];
  }
}

/**
 * Returns the default voice name / ID for the selected provider.
 */
export function getDefaultVoiceForProvider(provider: LovableTtsProvider): string {
  switch (provider) {
    case "lovable":
    case "gemini":
      return "Kore";
    case "openai":
      return "coral";
    case "openrouter":
      return "alloy";
    case "elevenlabs":
      return "JBFqnCBsd6RMkjVDRZzb";
    case "deepgram":
      return "aura-asteria-en";
    default:
      return "";
  }
}

export interface ExternalTtsAuditRecord {
  id: string;
  timestamp: number;
  method: "GET" | "POST";
  url: string;
  endpoint: string;
  requestHeaders: Record<string, string>;
  requestBody?: unknown;
  queryParams?: Record<string, string>;
  provider?: string;
  voice?: string;
  lang: string;
  text: string;
  targetLang?: string;
  speed?: number;
  status: number;
  statusText: string;
  latencyMs: number;
  responseHeaders: Record<string, string>;
  responseBody?: unknown;
  responseType: "json" | "binary" | "error" | "media";
  audioMime?: string;
  audioSizeBytes?: number;
  audioUrl?: string;
  error?: string;
  diagnosticAdvice?: string;
  source: "test_button" | "validate_service" | "playback" | "api_call";
  isAnonymous?: boolean;
}

const MAX_AUDIT_RECORDS = 30;
let externalTtsAuditRecords: ExternalTtsAuditRecord[] = [];
const auditListeners = new Set<() => void>();

function notifyAuditListeners() {
  for (const listener of auditListeners) {
    try {
      listener();
    } catch {
      // ignore
    }
  }
}

export function subscribeExternalTtsAuditRecords(listener: () => void): () => void {
  auditListeners.add(listener);
  return () => {
    auditListeners.delete(listener);
  };
}

export function getExternalTtsAuditRecords(): ExternalTtsAuditRecord[] {
  return externalTtsAuditRecords;
}

export function getLatestExternalTtsAuditRecord(): ExternalTtsAuditRecord | null {
  return externalTtsAuditRecords[0] || null;
}

export function addExternalTtsAuditRecord(record: ExternalTtsAuditRecord): void {
  externalTtsAuditRecords = [record, ...externalTtsAuditRecords.slice(0, MAX_AUDIT_RECORDS - 1)];
  notifyAuditListeners();
}

export function clearExternalTtsAuditRecords(): void {
  externalTtsAuditRecords = [];
  notifyAuditListeners();
}

export function useExternalTtsAuditRecords(): ExternalTtsAuditRecord[] {
  return useSyncExternalStore(
    subscribeExternalTtsAuditRecords,
    getExternalTtsAuditRecords,
    getExternalTtsAuditRecords,
  );
}

export function useLatestExternalTtsAuditRecord(): ExternalTtsAuditRecord | null {
  return useSyncExternalStore(
    subscribeExternalTtsAuditRecords,
    getLatestExternalTtsAuditRecord,
    getLatestExternalTtsAuditRecord,
  );
}

export function extractResponseHeaders(res: Response): Record<string, string> {
  const headers: Record<string, string> = {};
  try {
    res.headers.forEach((value, key) => {
      headers[key] = value;
    });
  } catch {
    // fallback
  }
  return headers;
}

export interface LovableTtsVoicesMap {
  openrouter?: string;
  lovable?: string;
  gemini?: string;
  openai?: string;
  elevenlabs?: string;
  deepgram?: string;
  [provider: string]: string | undefined;
}

export interface LovableTtsProviderOptions {
  model?: string;
  instructions?: string;
  voice_id?: string;
  encoding?: string;
  container?: string;
  sample_rate?: number;
  bit_rate?: number;
  mip_opt_out?: boolean;
  [key: string]: unknown;
}

export interface PublicServiceInfo {
  status: string;
  app: string;
  storage?: string;
  available_providers?: Array<{
    service: LovableTtsProvider;
    credentials_required: boolean;
    server_keys_configured?: boolean;
  }>;
  api_capabilities?: Record<string, boolean>;
  temporary_tokens?: {
    active: number;
    expires_after_seconds: number;
    lost_on_server_restart: boolean;
  };
  database_required_for?: string[];
}

export interface TemporaryAccessTokenResponse {
  token?: string;
  expires_at?: string;
  expires_in?: number;
  error?: string;
  message?: string;
}

export interface LovableTtsOptions {
  provider?: LovableTtsProvider;
  voice?: string;
  voices?: LovableTtsVoicesMap;
  speed?: number;
  volume?: number;
  options?: LovableTtsProviderOptions | Record<string, unknown> | string;
  format?: LovableTtsFormat;
  target_lang?: string;
  apiKey?: string;
  speakApiToken?: string;
  method?: LovableTtsMethod;
  isAnonymous?: boolean;
  debug?: boolean;
  interrupt?: boolean;
  skipInternalWebSpeechFallback?: boolean;
  timeoutMs?: number;
  auditSource?: ExternalTtsAuditRecord["source"];
}

export interface LovableTtsRequestBody {
  text: string;
  lang: string;
  target_lang?: string;
  provider?: LovableTtsProvider;
  api_key?: string;
  voice?: string;
  voices?: LovableTtsVoicesMap;
  speed?: number;
  options?: LovableTtsProviderOptions | Record<string, unknown>;
  format?: LovableTtsFormat;
  debug?: boolean;
}

export interface LovableTtsJsonResponse {
  audio: string;
  mime: string;
  text: string;
  lang: string;
  provider?: string;
}

/**
 * Normalizes language tag for TTS endpoints.
 */
export function normalizeLanguageCode(lang: string): string {
  let tl = (lang || "en").trim();
  if (tl.toLowerCase().startsWith("zh-cn") || tl.toLowerCase() === "zh_cn") {
    return "zh-CN";
  }
  if (tl.toLowerCase().startsWith("zh-tw") || tl.toLowerCase() === "zh_tw") {
    return "zh-TW";
  }
  tl = tl.split(/[-_]/)[0].toLowerCase();
  if (tl === "iw") return "he";
  if (tl === "in") return "id";
  if (tl === "ji") return "yi";
  return tl;
}

/**
 * Retrieves the configured Speak API Personal Token (spk_... or tts_...).
 */
export function getSpeakApiToken(): string {
  try {
    const directToken =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN];
    if (directToken && directToken.trim()) {
      let t = directToken.trim();
      if (t.toLowerCase().startsWith("bearer ")) {
        t = t.slice(7).trim();
      }
      return t;
    }
    const legacyKey =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY];
    if (legacyKey && isSpeakApiPersonalToken(legacyKey)) {
      let t = legacyKey.trim();
      if (t.toLowerCase().startsWith("bearer ")) {
        t = t.slice(7).trim();
      }
      return t;
    }
    return memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN] || "";
  } catch {
    return memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN] || "";
  }
}

/**
 * Persists the Speak API Personal Token to localStorage.
 */
export function setSpeakApiToken(token: string): void {
  let clean = token.trim();
  if (clean.toLowerCase().startsWith("bearer ")) {
    clean = clean.slice(7).trim();
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN] = clean;
  try {
    if (typeof localStorage !== "undefined") {
      if (clean) {
        localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN, clean);
      } else {
        localStorage.removeItem(STORAGE_KEY_ALTERNATIVE_TTS_SPEAK_API_TOKEN);
      }
    }
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("yt-credentials-updated"));
    }
  } catch (err) {
    console.warn("Failed to persist Speak API token:", err);
  }
}

/**
 * Checks if the user has explicitly configured a custom Speak API personal token.
 */
export function hasCustomSpeakApiToken(): boolean {
  return Boolean(getSpeakApiToken());
}

/**
 * Retrieves the upstream Provider API key (sk_..., sk-or-..., AIza...).
 */
export function getProviderApiKey(): string {
  try {
    const directKey =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY];
    if (directKey && directKey.trim()) {
      return directKey.trim();
    }
    const legacyKey =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY) ||
          localStorage.getItem("yt_openrouter_api_key_v1") ||
          localStorage.getItem("yt_openrouter_api_key")
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY];
    if (legacyKey && isUpstreamProviderApiKey(legacyKey)) {
      return legacyKey.trim();
    }
    return getServerOpenRouterApiKey();
  } catch {
    return "";
  }
}

/**
 * Persists the upstream Provider API key to localStorage.
 */
export function setProviderApiKey(apiKey: string): void {
  const clean = apiKey.trim();
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY] = clean;
  try {
    if (typeof localStorage !== "undefined") {
      if (clean) {
        localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY, clean);
        localStorage.setItem("yt_openrouter_api_key_v1", clean);
        localStorage.setItem("yt_openrouter_api_key", clean);
      } else {
        localStorage.removeItem(STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY);
        localStorage.removeItem("yt_openrouter_api_key_v1");
        localStorage.removeItem("yt_openrouter_api_key");
      }
    }
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("yt-credentials-updated"));
    }
  } catch (err) {
    console.warn("Failed to persist Provider API key:", err);
  }
}

/**
 * Checks if the user has explicitly configured a custom upstream provider API key.
 */
export function hasCustomProviderApiKey(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const directKey = localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY);
    if (directKey && directKey.trim()) return true;
    const legacyKey =
      localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY) ||
      localStorage.getItem("yt_openrouter_api_key_v1") ||
      localStorage.getItem("yt_openrouter_api_key");
    return Boolean(legacyKey && isUpstreamProviderApiKey(legacyKey));
  } catch {
    return false;
  }
}

/**
 * Resolves effective credentials into Speak API Personal Token (spk_...) and Upstream Provider Key.
 * If a token is provided in apiKey but starts with 'spk_', it is automatically promoted to speakApiToken
 * and prevented from being passed as an upstream provider key.
 */
export function resolveTtsCredentials(options?: LovableTtsOptions): {
  speakApiToken: string;
  providerApiKey: string;
} {
  const isAnon = options?.isAnonymous ?? getAlternativeTtsAnonymousMode();
  if (isAnon) {
    return { speakApiToken: "", providerApiKey: "" };
  }

  let speakApiToken = (options?.speakApiToken || "").trim();
  let providerApiKey = (options?.apiKey || "").trim();

  // If apiKey looks like an spk_ token, promote it to speakApiToken and never leak as provider key
  if (providerApiKey && isSpeakApiPersonalToken(providerApiKey)) {
    if (!speakApiToken) {
      speakApiToken = providerApiKey;
    }
    providerApiKey = "";
  }

  if (!speakApiToken) {
    speakApiToken = getSpeakApiToken();
  }

  if (!providerApiKey) {
    providerApiKey = getProviderApiKey();
    if (isSpeakApiPersonalToken(providerApiKey)) {
      if (!speakApiToken) speakApiToken = providerApiKey;
      providerApiKey = "";
    }
  }

  return { speakApiToken, providerApiKey };
}

/**
 * Generates clear diagnostic advice explaining TTS error responses and how to resolve them.
 */
export function generateTtsDiagnosticAdvice(
  statusCode: number,
  errorText: string,
  provider: string,
  hasSpeakToken: boolean,
  hasProviderKey: boolean,
): string | undefined {
  const norm = errorText.toLowerCase();
  if (norm.includes("invalid api key format") && norm.includes("sk_")) {
    return "An 'spk_' personal token was mistakenly sent as an upstream provider key. 'spk_' tokens authenticate the Speak API service and must be sent in the 'Authorization: Bearer' header, not in body.api_key.";
  }
  if (norm.includes("lovable ai requires an api key")) {
    return "Your Speak API Personal Token (spk_...) authenticated successfully! However, Lovable AI voice synthesis requires an upstream key saved in your account on tts3.lovable.app or an 'sk_' provider key. Tip: Switch to Google TTS which is free and works immediately with your token!";
  }
  if (norm.includes("auto and google do not accept api_key")) {
    return "Google and Auto providers are public and reject the 'api_key' payload field. Speak API personal tokens (spk_...) should be sent in the 'Authorization: Bearer' header.";
  }
  if (norm.includes("invalid personal api token")) {
    return "The personal API token was rejected by tts3.lovable.app. Ensure the token is copied completely, starts with 'spk_', and is not expired.";
  }
  if (statusCode === 401) {
    return "Authentication failed (HTTP 401). If using Speak API, verify your token starts with 'spk_' and is valid on https://tts3.lovable.app. If using a custom provider, check the provider key.";
  }
  return undefined;
}

/**
 * Builds the Lovable Speak API URL according to the OpenAPI specification.
 * Endpoint: https://tts3.lovable.app/api/public/tts
 * Query parameters:
 * - text (required, string <= 5000 chars)
 * - lang (required, string e.g. "en")
 * - provider (optional, enum: "google", "lovable", "openrouter")
 * - voice (optional, string)
 * - format (optional, "binary" | "json", defaults to "binary")
 * - target_lang (optional, string)
 * - api_key (optional, string, only for keyed providers like openrouter/lovable)
 * - token (optional, string, Speak API personal token for authenticated GET requests)
 */
export function buildLovableTtsUrl(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
): string {
  if (!text) return "";
  const normalizedText = text.slice(0, 5000);
  const normalizedLang = normalizeLanguageCode(lang);

  const url = new URL(LOVABLE_TTS_ENDPOINT);
  url.searchParams.set("text", normalizedText);
  url.searchParams.set("lang", normalizedLang);

  const provider = options?.provider || getLovableTtsProvider();
  if (provider) {
    url.searchParams.set("provider", provider);
  }

  // Voice parameter is explicitly suppressed from being passed to the remote TTS service
  url.searchParams.delete("voice");

  if (options?.voices && Object.keys(options.voices).length > 0) {
    url.searchParams.set("voices", JSON.stringify(options.voices));
  }

  // Speed is never passed to the remote audio generation TTS service
  // (it is only applied client-side as audio playback speed via playbackRate).
  url.searchParams.delete("speed");

  const rawOptions = options?.options ?? getLovableTtsOptions();
  if (rawOptions) {
    if (typeof rawOptions === "string" && rawOptions.trim()) {
      url.searchParams.set("options", rawOptions.trim());
    } else if (typeof rawOptions === "object" && Object.keys(rawOptions).length > 0) {
      url.searchParams.set("options", JSON.stringify(rawOptions));
    }
  }

  // Only set target_lang when explicitly requested for this specific utterance
  // and when it differs from the text's own native language.
  // Never default to a global localStorage target_lang which pollutes other languages with mismatched phonetics.
  const targetLang = options?.target_lang;
  if (
    targetLang &&
    targetLang.trim() &&
    targetLang.trim().toLowerCase() !== normalizedLang.toLowerCase()
  ) {
    url.searchParams.set("target_lang", targetLang.trim());
  }

  // Never pass authentication tokens (token / api_key) in GET query parameters.
  // Authenticated requests must use POST with Authorization: Bearer header.
  const format = options?.format || getLovableTtsFormat();
  url.searchParams.set("format", format);

  return url.toString();
}

function extractEmployedProviderFromHeaders(resHeaders: Record<string, string>): string | null {
  for (const [key, value] of Object.entries(resHeaders)) {
    const k = key.toLowerCase();
    if (
      (k === "x-tts-provider" ||
        k === "x-provider" ||
        k === "x-employed-provider" ||
        k === "x-audio-provider") &&
      value &&
      value.trim()
    ) {
      return value.trim();
    }
  }
  return null;
}

/**
 * Builds the request body for Lovable Speak API POST requests (application/json).
 */
export function buildLovableTtsRequestBody(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
): LovableTtsRequestBody {
  const normalizedText = (text || "").slice(0, 5000);
  const normalizedLang = normalizeLanguageCode(lang);
  const provider = options?.provider || getLovableTtsProvider();
  const rawOptions = options?.options ?? getLovableTtsOptions();
  // Only set target_lang when explicitly requested and different from text language
  const targetLang = options?.target_lang;
  const { providerApiKey } = resolveTtsCredentials(options);
  const format = options?.format || getLovableTtsFormat();

  const body: LovableTtsRequestBody = {
    text: normalizedText,
    lang: normalizedLang,
    format,
  };
  if (provider) {
    body.provider = provider;
  }

  if (
    targetLang &&
    targetLang.trim() &&
    targetLang.trim().toLowerCase() !== normalizedLang.toLowerCase()
  ) {
    body.target_lang = targetLang.trim();
  }

  // Voice parameter is explicitly suppressed from being passed to the remote TTS service

  if (options?.voices && Object.keys(options.voices).length > 0) {
    body.voices = options.voices;
  }

  // Speed is never passed to the remote audio generation TTS service
  // (it is only applied client-side as audio playback speed via playbackRate).
  if (rawOptions) {
    if (typeof rawOptions === "string" && rawOptions.trim()) {
      try {
        body.options = JSON.parse(rawOptions.trim());
      } catch {
        // ignore malformed options json in request body
      }
    } else if (typeof rawOptions === "object" && Object.keys(rawOptions).length > 0) {
      body.options = rawOptions as Record<string, unknown>;
    }
  }

  // If provider is "auto", pass configured custom auto providers in options.providers
  if (provider === "auto") {
    const customAuto = getCustomAutoProviders();
    if (!body.options) {
      body.options = {};
    }
    if (!(body.options as Record<string, unknown>).providers) {
      (body.options as Record<string, unknown>).providers = customAuto;
    }
  }

  if (targetLang && targetLang.trim()) {
    body.target_lang = targetLang.trim();
  }
  // CRITICAL: Only set body.api_key for keyed providers and NEVER with spk_ tokens
  if (providerApiKey && provider !== "google" && provider !== "auto") {
    body.api_key = providerApiKey;
  }
  return body;
}

/**
 * Synthesizes speech using the Lovable Speak API POST endpoint (application/json).
 * Supports both binary audio streams (creates blob URL) and JSON base64 payloads.
 */
/**
 * Synthesizes speech using the Lovable Speak API POST endpoint (application/json).
 * Supports both binary audio streams (creates blob URL) and JSON base64 payloads.
 */
const DEFAULT_TTS_FETCH_TIMEOUT_MS = 4500;
const MAX_TTS_AUDIO_CACHE_ENTRIES = 60;
const FAILED_PREFETCH_TTL_MS = 15000;
const ENDPOINT_PREFETCH_COOLDOWN_MS = 15000;
const MAX_CONCURRENT_PREFETCHES = 2;
export const TTS_SERVICE_ON_DEMAND_AHEAD_COUNT = 7;
export const TTS_UNJUSTIFIED_DELAY_THRESHOLD_MS = 1500;

export interface TtsServiceOnDemandRequestItem {
  text: string;
  lang: string;
  options?: LovableTtsOptions;
}

export interface TtsServiceOnDemandBatchResult {
  requestedCount: number;
  succeededCount: number;
  skippedCount: number;
}

export interface AlternativeTtsAttemptMeta {
  lang: string;
  provider: string;
  engine: string;
  cacheHit: boolean;
  synthMs: number;
  audioStartDelayMs: number;
  totalPreSpeechDelayMs: number;
  failed: boolean;
  timedOut: boolean;
  reason?: string;
  timestamp: number;
}

type CachedTtsAudioEntry = { kind: "dataUrl"; dataUrl: string } | { kind: "blob"; blob: Blob };

const ttsAudioCache = new Map<string, CachedTtsAudioEntry>();
const inFlightTtsSynthesisMap = new Map<string, Promise<CachedTtsAudioEntry | null>>();
const queuedOnDemandKeys = new Set<string>();
const activeSynthesisAbortControllers = new Set<AbortController>();
const failedPrefetchCache = new Map<string, number>();
let consecutiveRemoteTtsFailures = 0;
let remoteTtsPrefetchCooldownUntil = 0;
let lastRemoteTtsCooldownWarnAt = 0;
let activePrefetchCount = 0;
let ttsServiceSessionActive = false;
let lastAlternativeTtsAttemptMeta: AlternativeTtsAttemptMeta | null = null;

export function markTtsServiceSessionActive(active: boolean = true): void {
  ttsServiceSessionActive = active;
}

export function isTtsServiceActivelyUsed(): boolean {
  const order = getTtsFallbackOrder();
  if (order === "native_only") return false;
  const useAlt = getUseAlternativeTts();
  const altMode = getAlternativeTtsMode();
  if (order === "tts3_native" || (useAlt && altMode === "always")) {
    return true;
  }
  return ttsServiceSessionActive;
}

export function getLastAlternativeTtsAttemptMeta(): AlternativeTtsAttemptMeta | null {
  return lastAlternativeTtsAttemptMeta;
}

export function isRemoteTtsPrefetchCooldownActive(): boolean {
  return remoteTtsPrefetchCooldownUntil > Date.now();
}

function recordRemoteTtsOutcome(
  succeeded: boolean,
  failureReason?: string,
  cacheKey?: string,
): void {
  const now = Date.now();
  if (succeeded) {
    consecutiveRemoteTtsFailures = 0;
    remoteTtsPrefetchCooldownUntil = 0;
    if (cacheKey) {
      failedPrefetchCache.delete(cacheKey);
    }
    return;
  }
  if (cacheKey) {
    failedPrefetchCache.set(cacheKey, now + FAILED_PREFETCH_TTL_MS);
  }
  consecutiveRemoteTtsFailures += 1;
  if (consecutiveRemoteTtsFailures >= 2) {
    const wasInCooldown = remoteTtsPrefetchCooldownUntil > now;
    remoteTtsPrefetchCooldownUntil = now + ENDPOINT_PREFETCH_COOLDOWN_MS;
    if (!wasInCooldown || now - lastRemoteTtsCooldownWarnAt >= ENDPOINT_PREFETCH_COOLDOWN_MS) {
      lastRemoteTtsCooldownWarnAt = now;
      logWarn("TTS-Play", "TTS3 prefetch cooldown activated after consecutive failures", {
        consecutiveFailures: consecutiveRemoteTtsFailures,
        cooldownMs: ENDPOINT_PREFETCH_COOLDOWN_MS,
        reason: failureReason || "request-failed",
      });
    }
  }
}

function buildTtsAudioCacheKey(text: string, lang: string, options?: LovableTtsOptions): string {
  const normalizedText = (text || "").slice(0, 5000);
  const normalizedLang = normalizeLanguageCode(lang);
  const provider = options?.provider || getLovableTtsProvider();
  const format = options?.format || getLovableTtsFormat();
  const targetLang = (options?.target_lang || "").trim().toLowerCase();
  const isAnonymous = Boolean(options?.isAnonymous ?? getAlternativeTtsAnonymousMode());
  const rawOptions = options?.options ?? getLovableTtsOptions();
  const optionsStr =
    typeof rawOptions === "string" ? rawOptions.trim() : JSON.stringify(rawOptions || "");
  return JSON.stringify([
    normalizedText,
    normalizedLang,
    provider,
    format,
    targetLang === normalizedLang.toLowerCase() ? "" : targetLang,
    isAnonymous ? 1 : 0,
    optionsStr,
  ]);
}

function getCachedTtsAudioEntry(cacheKey: string): CachedTtsAudioEntry | null {
  const entry = ttsAudioCache.get(cacheKey);
  if (!entry) return null;
  // Refresh LRU order
  ttsAudioCache.delete(cacheKey);
  ttsAudioCache.set(cacheKey, entry);
  return entry;
}

function setCachedTtsAudioEntry(cacheKey: string, entry: CachedTtsAudioEntry): void {
  if (ttsAudioCache.has(cacheKey)) {
    ttsAudioCache.delete(cacheKey);
  } else if (ttsAudioCache.size >= MAX_TTS_AUDIO_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsAudioCache.delete(oldestKey);
    }
  }
  ttsAudioCache.set(cacheKey, entry);
}

function cachedEntryToPlayableResult(
  entry: CachedTtsAudioEntry,
): { url: string; revokeOnDone: boolean } | null {
  if (entry.kind === "dataUrl") {
    return { url: entry.dataUrl, revokeOnDone: false };
  }
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    return { url: URL.createObjectURL(entry.blob), revokeOnDone: true };
  }
  return null;
}

export function clearAlternativeTtsAudioCache(): void {
  ttsAudioCache.clear();
  inFlightTtsSynthesisMap.clear();
  queuedOnDemandKeys.clear();
  failedPrefetchCache.clear();
  consecutiveRemoteTtsFailures = 0;
  remoteTtsPrefetchCooldownUntil = 0;
  lastRemoteTtsCooldownWarnAt = 0;
  activePrefetchCount = 0;
  ttsServiceSessionActive = false;
  lastAlternativeTtsAttemptMeta = null;
}

export async function prefetchAlternativeTtsAudio(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
): Promise<boolean> {
  if (!text || !text.trim() || typeof window === "undefined") {
    return false;
  }
  const now = Date.now();
  if (remoteTtsPrefetchCooldownUntil > now) {
    return false;
  }
  const cacheKey = buildTtsAudioCacheKey(text, lang, options);
  if (getCachedTtsAudioEntry(cacheKey)) {
    return true;
  }
  const failedUntil = failedPrefetchCache.get(cacheKey);
  if (failedUntil && failedUntil > now) {
    return false;
  }
  if (failedUntil) {
    failedPrefetchCache.delete(cacheKey);
  }
  if (activePrefetchCount >= MAX_CONCURRENT_PREFETCHES) {
    return false;
  }
  activePrefetchCount += 1;
  try {
    const res = await synthesizeLovableTtsAudio(text, lang, options, "playback", true);
    if (res?.url && res.revokeOnDone) {
      try {
        URL.revokeObjectURL(res.url);
      } catch {
        // ignore
      }
    }
    const ok = Boolean(res?.url);
    if (!ok) {
      failedPrefetchCache.set(cacheKey, Date.now() + FAILED_PREFETCH_TTL_MS);
    }
    return ok;
  } catch {
    failedPrefetchCache.set(cacheKey, Date.now() + FAILED_PREFETCH_TTL_MS);
    return false;
  } finally {
    activePrefetchCount = Math.max(0, activePrefetchCount - 1);
  }
}

/**
 * Queues up to `maxCount` (default X=7) on-demand TTS-service synthesis requests
 * across a bounded worker pool (`MAX_CONCURRENT_PREFETCHES`), preventing items 3..7
 * from being dropped while honoring cache hits, in-flight deduplication, and cooldowns.
 */
export async function requestTtsServiceOnDemandBatch(
  items: TtsServiceOnDemandRequestItem[],
  maxCount: number = TTS_SERVICE_ON_DEMAND_AHEAD_COUNT,
): Promise<TtsServiceOnDemandBatchResult> {
  const limit = Math.max(1, Math.floor(maxCount));
  if (typeof window === "undefined" || !Array.isArray(items) || items.length === 0) {
    return { requestedCount: 0, succeededCount: 0, skippedCount: 0 };
  }
  const now = Date.now();
  if (remoteTtsPrefetchCooldownUntil > now) {
    return { requestedCount: 0, succeededCount: 0, skippedCount: items.length };
  }

  const seenKeys = new Set<string>();
  const pending: Array<{ item: TtsServiceOnDemandRequestItem; cacheKey: string }> = [];
  let skippedCount = 0;

  for (const item of items) {
    if (pending.length + skippedCount >= limit && pending.length >= limit) break;
    if (pending.length >= limit) break;
    const cleanText = item?.text?.trim();
    if (!cleanText || !item.lang) {
      skippedCount += 1;
      continue;
    }
    const cacheKey = buildTtsAudioCacheKey(cleanText, item.lang, item.options);
    if (seenKeys.has(cacheKey)) {
      skippedCount += 1;
      continue;
    }
    seenKeys.add(cacheKey);
    if (
      getCachedTtsAudioEntry(cacheKey) ||
      inFlightTtsSynthesisMap.has(cacheKey) ||
      queuedOnDemandKeys.has(cacheKey)
    ) {
      skippedCount += 1;
      continue;
    }
    const failedUntil = failedPrefetchCache.get(cacheKey);
    if (failedUntil && failedUntil > Date.now()) {
      skippedCount += 1;
      continue;
    }
    if (failedUntil) {
      failedPrefetchCache.delete(cacheKey);
    }
    queuedOnDemandKeys.add(cacheKey);
    pending.push({ item: { ...item, text: cleanText }, cacheKey });
  }

  if (pending.length === 0) {
    return { requestedCount: 0, succeededCount: 0, skippedCount };
  }

  let requestedCount = 0;
  let succeededCount = 0;
  let cursor = 0;

  const workerCount = Math.min(MAX_CONCURRENT_PREFETCHES, pending.length);
  const runWorker = async () => {
    while (cursor < pending.length) {
      const current = pending[cursor++];
      if (!current) break;
      try {
        if (remoteTtsPrefetchCooldownUntil > Date.now()) {
          skippedCount += 1;
          continue;
        }
        if (getCachedTtsAudioEntry(current.cacheKey)) {
          succeededCount += 1;
          continue;
        }
        const failedUntil = failedPrefetchCache.get(current.cacheKey);
        if (failedUntil && failedUntil > Date.now()) {
          skippedCount += 1;
          continue;
        }
        while (activePrefetchCount >= MAX_CONCURRENT_PREFETCHES) {
          if (remoteTtsPrefetchCooldownUntil > Date.now()) break;
          await new Promise<void>((r) => setTimeout(r, 20));
        }
        if (remoteTtsPrefetchCooldownUntil > Date.now()) {
          skippedCount += 1;
          continue;
        }
        requestedCount += 1;
        activePrefetchCount += 1;
        try {
          const res = await synthesizeLovableTtsAudio(
            current.item.text,
            current.item.lang,
            current.item.options,
            "playback",
            true,
          );
          if (res?.url && res.revokeOnDone) {
            try {
              URL.revokeObjectURL(res.url);
            } catch {
              // ignore
            }
          }
          if (res?.url) {
            succeededCount += 1;
          } else {
            failedPrefetchCache.set(current.cacheKey, Date.now() + FAILED_PREFETCH_TTL_MS);
          }
        } catch {
          failedPrefetchCache.set(current.cacheKey, Date.now() + FAILED_PREFETCH_TTL_MS);
        } finally {
          activePrefetchCount = Math.max(0, activePrefetchCount - 1);
        }
      } finally {
        queuedOnDemandKeys.delete(current.cacheKey);
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return { requestedCount, succeededCount, skippedCount };
}

export async function synthesizeLovableTtsPost(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
  source: ExternalTtsAuditRecord["source"] = "playback",
  isPrefetch: boolean = false,
): Promise<{ url: string; revokeOnDone?: boolean } | null> {
  if (!text) return null;
  const startTime = Date.now();
  const body = buildLovableTtsRequestBody(text, lang, options);
  const { speakApiToken, providerApiKey } = resolveTtsCredentials(options);
  const provider = body.provider || "google";
  logStateMachineAction(`TTS3 provider request: ${provider}`, {
    requestedProvider: provider,
    autoProviderWhitelist: provider === "auto" ? getCustomAutoProviders() : undefined,
    actualProvider: null,
    resolution: "pending",
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (speakApiToken) {
    headers["Authorization"] = `Bearer ${speakApiToken}`;
  }
  if (providerApiKey && provider !== "google" && provider !== "auto") {
    headers["X-Provider-API-Key"] = providerApiKey;
  }

  const auditId = `tts-post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tracker = trackNetworkRequest(LOVABLE_TTS_ENDPOINT, "POST", "fetch");
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TTS_FETCH_TIMEOUT_MS;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  if (controller && !isPrefetch) {
    activeSynthesisAbortControllers.add(controller);
  }
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(LOVABLE_TTS_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    if (controller) activeSynthesisAbortControllers.delete(controller);

    const latencyMs = Date.now() - startTime;
    const resHeaders = extractResponseHeaders(res);
    const contentType = res.headers.get("content-type") || "";

    if (!res.ok) {
      let errorBody = "";
      try {
        errorBody = await res.text();
      } catch {
        // ignore
      }
      const diagnosticAdvice = generateTtsDiagnosticAdvice(
        res.status,
        errorBody,
        provider,
        Boolean(speakApiToken),
        Boolean(providerApiKey),
      );
      const record: ExternalTtsAuditRecord = {
        id: auditId,
        timestamp: Date.now(),
        method: "POST",
        url: LOVABLE_TTS_ENDPOINT,
        endpoint: LOVABLE_TTS_ENDPOINT,
        requestHeaders: headers,
        requestBody: body,
        provider,
        voice: body.voice,
        lang: body.lang,
        text: body.text,
        targetLang: body.target_lang,
        speed: body.speed,
        status: res.status,
        statusText:
          res.statusText ||
          (res.status === 400
            ? "Bad Request"
            : res.status === 401
              ? "Unauthorized"
              : res.status === 502
                ? "Bad Gateway"
                : res.status === 503
                  ? "Service Unavailable"
                  : "Error"),
        latencyMs,
        responseHeaders: resHeaders,
        responseBody: errorBody,
        responseType: "error",
        error: `HTTP ${res.status}: ${errorBody || res.statusText || "POST synthesis failed"}`,
        diagnosticAdvice,
        source,
      };
      addExternalTtsAuditRecord(record);
      tracker.fail(record.error || "POST synthesis failed", res.status, errorBody);
      recordRemoteTtsOutcome(
        false,
        `HTTP ${res.status}`,
        buildTtsAudioCacheKey(text, lang, options),
      );
      console.warn("[LovableTTS] POST synthesis failed with status:", res.status, errorBody);
      return null;
    }

    const headerProvider = extractEmployedProviderFromHeaders(resHeaders);
    const format = body.format || "binary";
    if (format === "json") {
      const data = (await res.json()) as LovableTtsJsonResponse;
      const mime = data?.mime || "audio/mpeg";
      const audioBytes = data?.audio ? Math.round((data.audio.length * 3) / 4) : 0;
      const employedProvider =
        (typeof data?.provider === "string" && data.provider.trim()) ||
        headerProvider ||
        body.provider ||
        "google";
      recordEmployedTtsProvider(
        employedProvider,
        typeof data?.provider === "string" && data.provider.trim()
          ? "response"
          : headerProvider
            ? "header"
            : "requested",
        body.provider || "google",
      );
      const record: ExternalTtsAuditRecord = {
        id: auditId,
        timestamp: Date.now(),
        method: "POST",
        url: LOVABLE_TTS_ENDPOINT,
        endpoint: LOVABLE_TTS_ENDPOINT,
        requestHeaders: headers,
        requestBody: body,
        provider: employedProvider,
        voice: body.voice,
        lang: body.lang,
        text: body.text,
        targetLang: body.target_lang,
        speed: body.speed,
        status: res.status,
        statusText: res.statusText || "OK",
        latencyMs,
        responseHeaders: resHeaders,
        responseBody: data,
        responseType: "json",
        audioMime: mime,
        audioSizeBytes: audioBytes,
        source,
      };
      addExternalTtsAuditRecord(record);
      tracker.complete(res.status, data);

      if (!data?.audio) {
        recordRemoteTtsOutcome(
          false,
          "empty-audio-payload",
          buildTtsAudioCacheKey(text, lang, options),
        );
        return null;
      }
      const cacheKey = buildTtsAudioCacheKey(text, lang, options);
      recordRemoteTtsOutcome(true, undefined, cacheKey);
      const dataUrl = `data:${mime};base64,${data.audio}`;
      if (source === "playback") {
        setCachedTtsAudioEntry(cacheKey, {
          kind: "dataUrl",
          dataUrl,
        });
      }
      return { url: dataUrl, revokeOnDone: false };
    } else {
      const blob = await res.blob();
      if (source === "playback") {
        setCachedTtsAudioEntry(buildTtsAudioCacheKey(text, lang, options), {
          kind: "blob",
          blob,
        });
      }
      const objectUrl = URL.createObjectURL(blob);
      const employedProvider = headerProvider || body.provider || "google";
      recordEmployedTtsProvider(
        employedProvider,
        headerProvider ? "header" : "requested",
        body.provider || "google",
      );
      const record: ExternalTtsAuditRecord = {
        id: auditId,
        timestamp: Date.now(),
        method: "POST",
        url: LOVABLE_TTS_ENDPOINT,
        endpoint: LOVABLE_TTS_ENDPOINT,
        requestHeaders: headers,
        requestBody: body,
        provider: employedProvider,
        voice: body.voice,
        lang: body.lang,
        text: body.text,
        targetLang: body.target_lang,
        speed: body.speed,
        status: res.status,
        statusText: res.statusText || "OK",
        latencyMs,
        responseHeaders: resHeaders,
        responseBody: `[Binary audio blob, ${blob.size} bytes, type: ${blob.type || contentType}]`,
        responseType: "binary",
        audioMime: blob.type || contentType || "audio/mpeg",
        audioSizeBytes: blob.size,
        audioUrl: objectUrl,
        source,
      };
      addExternalTtsAuditRecord(record);
      tracker.complete(res.status, `Binary audio stream (${blob.size} bytes)`);
      recordRemoteTtsOutcome(true, undefined, buildTtsAudioCacheKey(text, lang, options));
      return { url: objectUrl, revokeOnDone: true };
    }
  } catch (err) {
    if (timeoutId) clearTimeout(timeoutId);
    if (controller) activeSynthesisAbortControllers.delete(controller);
    const errorMsg = (err as Error)?.message || String(err);
    const latencyMs = Date.now() - startTime;
    const record: ExternalTtsAuditRecord = {
      id: auditId,
      timestamp: Date.now(),
      method: "POST",
      url: LOVABLE_TTS_ENDPOINT,
      endpoint: LOVABLE_TTS_ENDPOINT,
      requestHeaders: headers,
      requestBody: body,
      provider: body.provider || "google",
      voice: body.voice,
      lang: body.lang,
      text: body.text,
      targetLang: body.target_lang,
      speed: body.speed,
      status: 0,
      statusText: "Network Error",
      latencyMs,
      responseHeaders: {},
      responseBody: null,
      responseType: "error",
      error: errorMsg,
      source,
    };
    addExternalTtsAuditRecord(record);
    tracker.fail(errorMsg, 0);
    recordRemoteTtsOutcome(false, errorMsg, buildTtsAudioCacheKey(text, lang, options));
    console.warn("[LovableTTS] Network error during POST speech synthesis:", err);
    return null;
  }
}

/**
 * Fetches JSON response from Lovable Speak API (contains base64 audio and metadata).
 */
export async function fetchLovableTtsJson(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
  source: ExternalTtsAuditRecord["source"] = "api_call",
): Promise<LovableTtsJsonResponse | null> {
  const url = buildLovableTtsUrl(text, lang, { ...options, format: "json" });
  if (!url) return null;
  const startTime = Date.now();
  const auditId = `tts-get-json-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tracker = trackNetworkRequest(url, "GET", "fetch");
  const { speakApiToken, providerApiKey } = resolveTtsCredentials(options);
  const provider = options?.provider || getLovableTtsProvider();
  logStateMachineAction(`TTS3 provider request: ${provider}`, {
    requestedProvider: provider,
    autoProviderWhitelist: provider === "auto" ? getCustomAutoProviders() : undefined,
    actualProvider: null,
    resolution: "pending",
  });
  const headers: Record<string, string> = {};
  if (speakApiToken) {
    headers["Authorization"] = `Bearer ${speakApiToken}`;
  }
  if (providerApiKey && provider !== "google" && provider !== "auto") {
    headers["X-Provider-API-Key"] = providerApiKey;
  }
  const parsedUrl = new URL(url);
  const queryParams = Object.fromEntries(parsedUrl.searchParams.entries());
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TTS_FETCH_TIMEOUT_MS;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, { headers, signal: controller?.signal });
    if (timeoutId) clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;
    const resHeaders = extractResponseHeaders(res);

    if (!res.ok) {
      let errorBody = "";
      try {
        errorBody = await res.text();
      } catch {
        // ignore
      }
      const diagnosticAdvice = generateTtsDiagnosticAdvice(
        res.status,
        errorBody,
        provider,
        Boolean(speakApiToken),
        Boolean(providerApiKey),
      );
      const record: ExternalTtsAuditRecord = {
        id: auditId,
        timestamp: Date.now(),
        method: "GET",
        url,
        endpoint: LOVABLE_TTS_ENDPOINT,
        requestHeaders: headers,
        queryParams,
        provider,
        voice: undefined,
        lang,
        text,
        status: res.status,
        statusText: res.statusText || (res.status === 401 ? "Unauthorized" : "Error"),
        latencyMs,
        responseHeaders: resHeaders,
        responseBody: errorBody,
        responseType: "error",
        error: `HTTP ${res.status}: ${errorBody || res.statusText || "Request failed"}`,
        diagnosticAdvice,
        source,
      };
      addExternalTtsAuditRecord(record);
      tracker.fail(record.error || "GET json failed", res.status, errorBody);
      console.warn("[LovableTTS] Request returned non-200 status:", res.status);
      return null;
    }
    const data = (await res.json()) as LovableTtsJsonResponse;
    const headerProvider = extractEmployedProviderFromHeaders(resHeaders);
    const employedProvider =
      (typeof data?.provider === "string" && data.provider.trim()) || headerProvider || provider;
    recordEmployedTtsProvider(
      employedProvider,
      typeof data?.provider === "string" && data.provider.trim()
        ? "response"
        : headerProvider
          ? "header"
          : "requested",
      provider,
    );
    const audioBytes = data?.audio ? Math.round((data.audio.length * 3) / 4) : 0;
    const record: ExternalTtsAuditRecord = {
      id: auditId,
      timestamp: Date.now(),
      method: "GET",
      url,
      endpoint: LOVABLE_TTS_ENDPOINT,
      requestHeaders: headers,
      queryParams,
      provider: employedProvider,
      voice: undefined,
      lang,
      text,
      status: res.status,
      statusText: "OK",
      latencyMs,
      responseHeaders: resHeaders,
      responseBody: data,
      responseType: "json",
      audioMime: data?.mime || "audio/mpeg",
      audioSizeBytes: audioBytes,
      source,
    };
    addExternalTtsAuditRecord(record);
    tracker.complete(res.status, data);
    return data;
  } catch (err) {
    if (timeoutId) clearTimeout(timeoutId);
    const errorMsg = (err as Error)?.message || String(err);
    const latencyMs = Date.now() - startTime;
    const record: ExternalTtsAuditRecord = {
      id: auditId,
      timestamp: Date.now(),
      method: "GET",
      url,
      endpoint: LOVABLE_TTS_ENDPOINT,
      requestHeaders: headers,
      queryParams,
      provider,
      voice: options?.voice,
      lang,
      text,
      status: 0,
      statusText: "Network Error",
      latencyMs,
      responseHeaders: {},
      responseBody: null,
      responseType: "error",
      error: errorMsg,
      source,
    };
    addExternalTtsAuditRecord(record);
    tracker.fail(errorMsg, 0);
    console.warn("[LovableTTS] Network error fetching speech JSON:", err);
    return null;
  }
}

/**
 * Fetches binary audio stream via GET and returns a Blob URL with full request/response auditing.
 */
export async function fetchLovableTtsBinaryBlob(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
  source: ExternalTtsAuditRecord["source"] = "playback",
): Promise<{ url: string; revokeOnDone: boolean } | null> {
  const url = buildLovableTtsUrl(text, lang, { ...options, format: "binary" });
  if (!url) return null;
  const startTime = Date.now();
  const auditId = `tts-get-bin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tracker = trackNetworkRequest(url, "GET", "fetch");
  const { speakApiToken, providerApiKey } = resolveTtsCredentials(options);
  const provider = options?.provider || getLovableTtsProvider();
  logStateMachineAction(`TTS3 provider request: ${provider}`, {
    requestedProvider: provider,
    autoProviderWhitelist: provider === "auto" ? getCustomAutoProviders() : undefined,
    actualProvider: null,
    resolution: "pending",
  });
  const headers: Record<string, string> = {
    Accept: "audio/mpeg, audio/wav, audio/*",
  };
  if (speakApiToken) {
    headers["Authorization"] = `Bearer ${speakApiToken}`;
  }
  if (providerApiKey && provider !== "google" && provider !== "auto") {
    headers["X-Provider-API-Key"] = providerApiKey;
  }
  const parsedUrl = new URL(url);
  const queryParams = Object.fromEntries(parsedUrl.searchParams.entries());
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TTS_FETCH_TIMEOUT_MS;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetch(url, { headers, signal: controller?.signal });
    if (timeoutId) clearTimeout(timeoutId);
    const latencyMs = Date.now() - startTime;
    const resHeaders = extractResponseHeaders(res);
    const contentType = res.headers.get("content-type") || "audio/mpeg";

    if (!res.ok) {
      let errorBody = "";
      try {
        errorBody = await res.text();
      } catch {
        // ignore
      }
      const diagnosticAdvice = generateTtsDiagnosticAdvice(
        res.status,
        errorBody,
        provider,
        Boolean(speakApiToken),
        Boolean(providerApiKey),
      );
      const record: ExternalTtsAuditRecord = {
        id: auditId,
        timestamp: Date.now(),
        method: "GET",
        url,
        endpoint: LOVABLE_TTS_ENDPOINT,
        requestHeaders: headers,
        queryParams,
        provider,
        voice: options?.voice,
        lang,
        text,
        status: res.status,
        statusText: res.statusText || (res.status === 401 ? "Unauthorized" : "Error"),
        latencyMs,
        responseHeaders: resHeaders,
        responseBody: errorBody,
        responseType: "error",
        error: `HTTP ${res.status}: ${errorBody || res.statusText || "Binary synthesis failed"}`,
        diagnosticAdvice,
        source,
      };
      addExternalTtsAuditRecord(record);
      tracker.fail(record.error || "GET binary audio failed", res.status, errorBody);
      console.warn("[LovableTTS] GET binary synthesis failed with status:", res.status);
      return null;
    }

    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const headerProvider = extractEmployedProviderFromHeaders(resHeaders);
    const employedProvider = headerProvider || options?.provider || getLovableTtsProvider();
    recordEmployedTtsProvider(employedProvider, headerProvider ? "header" : "requested", provider);
    const record: ExternalTtsAuditRecord = {
      id: auditId,
      timestamp: Date.now(),
      method: "GET",
      url,
      endpoint: LOVABLE_TTS_ENDPOINT,
      requestHeaders: headers,
      queryParams,
      provider: employedProvider,
      voice: options?.voice,
      lang,
      text,
      status: res.status,
      statusText: "OK",
      latencyMs,
      responseHeaders: resHeaders,
      responseBody: `[Binary audio stream, ${blob.size} bytes, type: ${blob.type || contentType}]`,
      responseType: "binary",
      audioMime: blob.type || contentType,
      audioSizeBytes: blob.size,
      audioUrl: objectUrl,
      source,
    };
    addExternalTtsAuditRecord(record);
    tracker.complete(res.status, `Binary audio stream (${blob.size} bytes)`);
    return { url: objectUrl, revokeOnDone: true };
  } catch (err) {
    if (timeoutId) clearTimeout(timeoutId);
    const errorMsg = (err as Error)?.message || String(err);
    const latencyMs = Date.now() - startTime;
    const record: ExternalTtsAuditRecord = {
      id: auditId,
      timestamp: Date.now(),
      method: "GET",
      url,
      endpoint: LOVABLE_TTS_ENDPOINT,
      requestHeaders: headers,
      queryParams,
      provider: options?.provider || getLovableTtsProvider(),
      voice: options?.voice,
      lang,
      text,
      status: 0,
      statusText: "Network Error",
      latencyMs,
      responseHeaders: {},
      responseBody: null,
      responseType: "error",
      error: errorMsg,
      source,
    };
    addExternalTtsAuditRecord(record);
    tracker.fail(errorMsg, 0);
    console.warn("[LovableTTS] Network error during GET speech synthesis:", err);
    return null;
  }
}

/**
 * Synthesizes audio using Lovable Speak API according to configured method (GET or POST)
 * and response format (binary audio stream or base64 JSON payload).
 */
export async function synthesizeLovableTtsAudio(
  text: string,
  lang: string,
  options?: LovableTtsOptions,
  source: ExternalTtsAuditRecord["source"] = "playback",
  isPrefetch: boolean = false,
): Promise<{ url: string; revokeOnDone?: boolean } | null> {
  if (!text) return null;
  const method = options?.method || getLovableTtsMethod();
  const format = options?.format || getLovableTtsFormat();
  const { speakApiToken, providerApiKey } = resolveTtsCredentials(options);
  const canUseCache = source === "playback";
  const cacheKey = canUseCache ? buildTtsAudioCacheKey(text, lang, options) : "";

  if (canUseCache) {
    const cached = getCachedTtsAudioEntry(cacheKey);
    if (cached) {
      return cachedEntryToPlayableResult(cached);
    }
    const existingInFlight = inFlightTtsSynthesisMap.get(cacheKey);
    if (existingInFlight) {
      const resolvedEntry = await existingInFlight;
      return resolvedEntry ? cachedEntryToPlayableResult(resolvedEntry) : null;
    }
  }

  const runSynthesis = async (): Promise<{ url: string; revokeOnDone?: boolean } | null> => {
    // Always prefer POST, and strictly enforce POST whenever any authentication credential is present
    if (method !== "get" || speakApiToken || providerApiKey) {
      return synthesizeLovableTtsPost(text, lang, { ...options, format }, source, isPrefetch);
    }

    // Unauthenticated GET fallback only when explicitly requested
    if (format === "json") {
      const jsonRes = await fetchLovableTtsJson(text, lang, options, source);
      if (!jsonRes?.audio) return null;
      const mime = jsonRes.mime || "audio/mpeg";
      const dataUrl = `data:${mime};base64,${jsonRes.audio}`;
      if (canUseCache) {
        setCachedTtsAudioEntry(cacheKey, { kind: "dataUrl", dataUrl });
      }
      return { url: dataUrl, revokeOnDone: false };
    }

    // GET binary
    const binRes = await fetchLovableTtsBinaryBlob(text, lang, options, source);
    return binRes;
  };

  if (!canUseCache) {
    return runSynthesis();
  }

  const synthesisPromise: Promise<CachedTtsAudioEntry | null> = runSynthesis()
    .then((result) => {
      if (!result?.url) return null;
      const cached = getCachedTtsAudioEntry(cacheKey);
      if (cached) return cached;
      if (result.url.startsWith("data:")) {
        const entry: CachedTtsAudioEntry = { kind: "dataUrl", dataUrl: result.url };
        setCachedTtsAudioEntry(cacheKey, entry);
        return entry;
      }
      return null;
    })
    .finally(() => {
      inFlightTtsSynthesisMap.delete(cacheKey);
    });

  inFlightTtsSynthesisMap.set(cacheKey, synthesisPromise);
  const entry = await synthesisPromise;
  if (entry) {
    return cachedEntryToPlayableResult(entry);
  }
  // Fallback if result was non-dataUrl and wasn't stored in cache (e.g. GET binary)
  return getCachedTtsAudioEntry(cacheKey)
    ? cachedEntryToPlayableResult(getCachedTtsAudioEntry(cacheKey)!)
    : null;
}

/**
 * Builds the Google Translate TTS audio URL.
/**
 * @deprecated Direct requests to Google TTS from the client are not supported.
 */
export function buildGoogleTranslateTtsUrl(_text: string, _lang: string): string {
  return "";
}

/**
 * Builds the active alternative TTS URL based on the selected engine (Lovable Speak API).
 */
export function buildAlternativeTtsUrl(
  text: string,
  lang: string,
  _engine?: AlternativeTtsEngine,
): string {
  return buildLovableTtsUrl(text, lang);
}

export type RemoteTtsServiceType = "lovable" | "tts3" | "tts3-service";

export interface RemoteTtsValidationResult {
  ok: boolean;
  service: "lovable";
  serviceName: string;
  endpoint: string;
  statusCode?: number;
  latencyMs: number;
  audioVerified: boolean;
  format?: string;
  error?: string;
  details?: string;
  timestamp: number;
}

export interface RemoteTtsValidationOptions {
  lang?: string;
  text?: string;
  provider?: LovableTtsProvider;
  timeoutMs?: number;
  isAnonymous?: boolean;
  speakApiToken?: string;
}

const lastValidationResults: Partial<Record<"lovable", RemoteTtsValidationResult>> = {};

export function getLastValidationResult(_service?: string): RemoteTtsValidationResult | null {
  if (lastValidationResults["lovable"]) {
    return lastValidationResults["lovable"]!;
  }
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(`${STORAGE_KEY_REMOTE_TTS_VALIDATION_RESULT}_lovable`);
      if (raw) {
        const parsed = JSON.parse(raw);
        lastValidationResults["lovable"] = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function setLastValidationResult(_service: string, result: RemoteTtsValidationResult): void {
  lastValidationResults["lovable"] = result;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(
        `${STORAGE_KEY_REMOTE_TTS_VALIDATION_RESULT}_lovable`,
        JSON.stringify(result),
      );
    }
  } catch {
    // ignore
  }
}

/**
 * Validates availability, response time, and audio streams for the remote TTS service:
 * Lovable Speak API (https://tts3.lovable.app/api/public/tts & openapi.json)
 */
export async function validateRemoteTtsService(
  _serviceInput?: RemoteTtsServiceType | AlternativeTtsEngine | string,
  options?: RemoteTtsValidationOptions,
): Promise<RemoteTtsValidationResult> {
  const timeoutMs = options?.timeoutMs ?? 7000;
  const testText = options?.text || "Test";
  const testLang = options?.lang || "en";
  const startTime = Date.now();

  // Lovable TTS3 Service (tts3.lovable.app)
  const serviceName = "Lovable TTS3 Service (tts3.lovable.app)";
  const provider = options?.provider || getLovableTtsProvider();
  const endpoint = LOVABLE_TTS_ENDPOINT;
  const { speakApiToken, providerApiKey } = resolveTtsCredentials({
    speakApiToken: options?.speakApiToken,
    isAnonymous: options?.isAnonymous,
  });

  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const body = buildLovableTtsRequestBody(testText, testLang, { provider, format: "json" });
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (speakApiToken) {
        headers["Authorization"] = `Bearer ${speakApiToken}`;
      }
      if (providerApiKey && provider !== "google" && provider !== "auto") {
        headers["X-Provider-API-Key"] = providerApiKey;
      }
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller?.signal,
      });

      if (timeoutId) clearTimeout(timeoutId);
      const latency = Date.now() - startTime;

      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        let audioVerified = false;
        let details = `TTS3 synthesis responded (HTTP ${res.status})`;

        if (contentType.includes("json")) {
          try {
            const json = await res.json();
            if (json?.audio) {
              audioVerified = true;
              details = `TTS3 returned audio payload (${json.mime || "audio/mpeg"}, length: ${json.audio.length})`;
            }
          } catch {
            audioVerified = true;
          }
        } else {
          audioVerified = true;
        }

        const resHeaders = extractResponseHeaders(res);
        let responseBodyData: unknown = null;
        if (contentType.includes("json")) {
          try {
            responseBodyData = await res.clone().json();
          } catch {
            // ignore
          }
        }
        const valRecord: ExternalTtsAuditRecord = {
          id: `val-tts3-${Date.now()}`,
          timestamp: Date.now(),
          method: "POST",
          url: endpoint,
          endpoint,
          requestHeaders: headers,
          requestBody: body,
          provider: body.provider || "google",
          voice: body.voice,
          lang: body.lang,
          text: body.text,
          status: res.status,
          statusText: res.statusText || (res.ok ? "OK" : "Error"),
          latencyMs: latency,
          responseHeaders: resHeaders,
          responseBody: responseBodyData,
          responseType: "json",
          source: "validate_service",
        };
        addExternalTtsAuditRecord(valRecord);

        const result: RemoteTtsValidationResult = {
          ok: true,
          service: "lovable",
          serviceName,
          endpoint,
          statusCode: res.status,
          latencyMs: latency,
          audioVerified,
          format: contentType || "application/json",
          details,
          timestamp: Date.now(),
        };
        setLastValidationResult("lovable", result);
        setUseAlternativeTts(true);
        setAlternativeTtsMode("always");
        return result;
      }

      let errorBody = "";
      try {
        errorBody = await res.text();
      } catch {
        // ignore
      }
      const resHeaders = extractResponseHeaders(res);
      const diagnosticAdvice = generateTtsDiagnosticAdvice(
        res.status,
        errorBody,
        provider,
        Boolean(speakApiToken),
        Boolean(providerApiKey),
      );
      const errRecord: ExternalTtsAuditRecord = {
        id: `val-tts3-${Date.now()}`,
        timestamp: Date.now(),
        method: "POST",
        url: endpoint,
        endpoint,
        requestHeaders: headers,
        requestBody: body,
        provider: body.provider || "google",
        voice: body.voice,
        lang: body.lang,
        text: body.text,
        status: res.status,
        statusText: res.statusText || (res.status === 401 ? "Unauthorized" : "Error"),
        latencyMs: latency,
        responseHeaders: resHeaders,
        responseBody: errorBody,
        responseType: "error",
        error: `HTTP ${res.status}: ${errorBody || res.statusText || "Validation failed"}`,
        diagnosticAdvice,
        source: "validate_service",
      };
      addExternalTtsAuditRecord(errRecord);

      let openApiReachable = false;
      try {
        const specRes = await fetch(LOVABLE_TTS_OPENAPI_URL, { method: "GET" });
        if (specRes.ok) openApiReachable = true;
      } catch {
        // spec check failed
      }

      const result: RemoteTtsValidationResult = {
        ok: false,
        service: "lovable",
        serviceName,
        endpoint,
        statusCode: res.status,
        latencyMs: latency,
        audioVerified: false,
        error:
          `HTTP ${res.status}: ${errorBody || res.statusText || "Service error"}` +
          (openApiReachable ? " (OpenAPI spec is reachable)" : ""),
        details: diagnosticAdvice || `TTS3 endpoint returned status ${res.status}`,
        timestamp: Date.now(),
      };
      setLastValidationResult("lovable", result);
      return result;
    } catch (fetchErr: unknown) {
      if (timeoutId) clearTimeout(timeoutId);
      const isAbort = (fetchErr as Error)?.name === "AbortError";
      const latency = Date.now() - startTime;

      let openApiReachable = false;
      try {
        const specRes = await fetch(LOVABLE_TTS_OPENAPI_URL, { method: "GET" });
        if (specRes.ok) openApiReachable = true;
      } catch {
        // spec check failed
      }

      const result: RemoteTtsValidationResult = {
        ok: false,
        service: "lovable",
        serviceName,
        endpoint,
        latencyMs: latency,
        audioVerified: false,
        error: isAbort
          ? `Request timed out after ${timeoutMs}ms`
          : (fetchErr as Error)?.message || "Network request failed",
        details: openApiReachable
          ? "OpenAPI spec is online, but TTS endpoint call failed"
          : "Service could not be reached",
        timestamp: Date.now(),
      };
      setLastValidationResult("lovable", result);
      return result;
    }
  } catch (err: unknown) {
    const result: RemoteTtsValidationResult = {
      ok: false,
      service: "lovable",
      serviceName,
      endpoint,
      latencyMs: Date.now() - startTime,
      audioVerified: false,
      error: (err as Error)?.message || String(err),
      timestamp: Date.now(),
    };
    setLastValidationResult("lovable", result);
    return result;
  }
}

/**
 * Tests audio generation for each provider defined in the OpenAPI specification.
 * Synthesizes a short test audio clip for each provider, returns results with latency and audio URL,
 * allowing live UI playback.
 */
export async function testAllOpenApiProviders(
  text: string = "Hello, testing OpenAPI multi-provider speech synthesis.",
  lang: string = "en",
  providersToTest: readonly LovableTtsProvider[] = SELECTABLE_AUTO_PROVIDERS,
  onProgress?: (completed: number, total: number, current: ProviderTestResult) => void,
): Promise<ProviderTestResult[]> {
  const results: ProviderTestResult[] = [];
  const total = providersToTest.length;

  for (let i = 0; i < total; i++) {
    const provider = providersToTest[i];
    const startTime = Date.now();
    try {
      const synthesized = await synthesizeLovableTtsAudio(
        text,
        lang,
        {
          provider,
          speed: 1.0,
          format: "json",
        },
        "test_button",
      );

      const latencyMs = Date.now() - startTime;
      if (synthesized?.url) {
        const item: ProviderTestResult = {
          provider,
          ok: true,
          statusCode: 200,
          latencyMs,
          audioUrl: synthesized.url,
          details: `Synthesized successfully (${latencyMs}ms)`,
        };
        results.push(item);
        onProgress?.(i + 1, total, item);
      } else {
        const item: ProviderTestResult = {
          provider,
          ok: false,
          statusCode: 500,
          latencyMs,
          error: "No audio stream returned",
          details: "Audio synthesis returned null URL",
        };
        results.push(item);
        onProgress?.(i + 1, total, item);
      }
    } catch (err) {
      const latencyMs = Date.now() - startTime;
      const errorMsg = (err as Error)?.message || String(err);
      const item: ProviderTestResult = {
        provider,
        ok: false,
        statusCode: 500,
        latencyMs,
        error: errorMsg,
        details: `Synthesis failed: ${errorMsg}`,
      };
      results.push(item);
      onProgress?.(i + 1, total, item);
    }
  }

  return results;
}

/**
 * Fetches non-secret public service capabilities and provider availability from /api/public/info
 * according to the OpenAPI 3.1.0 specification.
 */
export async function fetchSpeakApiInfo(
  timeoutMs: number = 5000,
): Promise<PublicServiceInfo | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(LOVABLE_TTS_INFO_URL, {
      method: "GET",
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    if (res.ok) {
      return (await res.json()) as PublicServiceInfo;
    }
    return null;
  } catch {
    if (timeoutId) clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Creates a temporary access token without an account at /api/public/access-token
 * according to the OpenAPI 3.1.0 specification.
 */
export async function createTemporaryAccessToken(
  providerKeys: Record<string, string[]>,
  timeoutMs: number = 5000,
): Promise<TemporaryAccessTokenResponse | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(LOVABLE_TTS_ACCESS_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider_keys: providerKeys }),
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    if (res.ok) {
      return (await res.json()) as TemporaryAccessTokenResponse;
    }
    return null;
  } catch {
    if (timeoutId) clearTimeout(timeoutId);
    return null;
  }
}

/**
 * Revokes the current temporary access token at /api/public/access-token
 * according to the OpenAPI 3.1.0 specification.
 */
export async function revokeTemporaryAccessToken(
  token: string,
  timeoutMs: number = 5000,
): Promise<boolean> {
  if (!token) return false;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(LOVABLE_TTS_ACCESS_TOKEN_URL, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    return res.ok;
  } catch {
    if (timeoutId) clearTimeout(timeoutId);
    return false;
  }
}

/**
 * Retrieves whether the alternative TTS service is enabled (off by default).
 */
export function getUseAlternativeTts(): boolean {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_USE_ALTERNATIVE_TTS)
        : memoryFallbackStore[STORAGE_KEY_USE_ALTERNATIVE_TTS];
    if (stored !== null && stored !== undefined) {
      return stored === "true";
    }
  } catch {
    // ignore
  }
  // By default use external TTS service if it is already set and validated
  const hasToken = Boolean(getSpeakApiToken() || getProviderApiKey());
  const lastVal = getLastValidationResult("lovable");
  if (hasToken && lastVal?.ok) {
    return true;
  }
  return false;
}

/**
 * Stores whether the alternative TTS service is enabled.
 */
export function setUseAlternativeTts(enabled: boolean): void {
  const val = enabled ? "true" : "false";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_USE_ALTERNATIVE_TTS, val);
    }
  } catch (err) {
    console.warn("Failed to persist alternative TTS setting:", err);
  }
  memoryFallbackStore[STORAGE_KEY_USE_ALTERNATIVE_TTS] = val;
}

/**
 * Retrieves the alternative TTS mode: "fallback_only" (default) or "always".
 */
export function getAlternativeTtsMode(): AlternativeTtsMode {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_MODE)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_MODE];
    if (stored === "always" || stored === "fallback_only") {
      return stored;
    }
  } catch {
    // ignore
  }
  // By default use external TTS service if it is already set and validated
  const hasToken = Boolean(getSpeakApiToken() || getProviderApiKey());
  const lastVal = getLastValidationResult("lovable");
  if (hasToken && lastVal?.ok) {
    return "always";
  }
  return "fallback_only";
}

/**
 * Persists the alternative TTS mode.
 */
export function setAlternativeTtsMode(mode: AlternativeTtsMode): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_MODE, mode);
    }
  } catch (err) {
    console.warn("Failed to persist alternative TTS mode:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_MODE] = mode;
}

/**
 * Retrieves whether Alternative TTS runs in Anonymous Mode (no cookies/tokens/identifiers).
 */
export function getAlternativeTtsAnonymousMode(): boolean {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_ANONYMOUS_MODE)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_ANONYMOUS_MODE];
    return stored === "true";
  } catch {
    return false;
  }
}

/**
 * Persists whether Alternative TTS runs in Anonymous Mode.
 */
export function setAlternativeTtsAnonymousMode(enabled: boolean): void {
  const val = enabled ? "true" : "false";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_ANONYMOUS_MODE, val);
    }
  } catch (err) {
    console.warn("Failed to persist anonymous TTS mode:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_ANONYMOUS_MODE] = val;
}

/**
 * Retrieves the configured Alternative TTS Engine: "lovable" (TTS3 service).
 */
export function getAlternativeTtsEngine(): AlternativeTtsEngine {
  return "lovable";
}

/**
 * Persists the Alternative TTS Engine choice.
 */
export function setAlternativeTtsEngine(_engine?: AlternativeTtsEngine): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_ENGINE, "lovable");
    }
  } catch (err) {
    console.warn("Failed to persist alternative TTS engine:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_ENGINE] = "lovable";
}

/**
 * Retrieves the configured Lovable TTS Provider (defaults to "auto").
 */
export function getLovableTtsProvider(): LovableTtsProvider {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? (localStorage.getItem(
            STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_PROVIDER,
          ) as LovableTtsProvider | null)
        : (memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_PROVIDER] as
            LovableTtsProvider | undefined);
    if (stored && (LOVABLE_TTS_PROVIDERS as readonly string[]).includes(stored)) {
      return stored;
    }
  } catch {
    // ignore
  }
  return "auto";
}

/**
 * Persists the Lovable TTS Provider choice.
 */
export function setLovableTtsProvider(provider: LovableTtsProvider): void {
  const p = (LOVABLE_TTS_PROVIDERS as readonly string[]).includes(provider) ? provider : "auto";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_PROVIDER, p);
    }
  } catch (err) {
    console.warn("Failed to persist Lovable TTS provider:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_PROVIDER] = p;
}

/**
 * Retrieves the configured Lovable voice name (defaults to "Kore").
 */
export function getLovableTtsVoice(): string {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_VOICE)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_VOICE];
    if (stored && stored.trim()) {
      return stored.trim();
    }
  } catch {
    // ignore
  }
  return "Kore";
}

/**
 * Persists the Lovable voice name.
 */
export function setLovableTtsVoice(voice: string): void {
  const v = (voice || "Kore").trim();
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_VOICE, v);
    }
  } catch (err) {
    console.warn("Failed to persist Lovable TTS voice:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_VOICE] = v;
}

/**
 * Retrieves the configured Lovable TTS speed multiplier (0.25 to 4.0, defaults to 1.0).
 */
export function getLovableTtsSpeed(): number {
  try {
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_SPEED)
        : memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_SPEED];
    if (stored !== null && stored !== undefined) {
      const parsed = parseFloat(stored);
      if (!isNaN(parsed) && parsed >= 0.25 && parsed <= 4.0) {
        return Math.round(parsed * 100) / 100;
      }
    }
  } catch {
    // ignore
  }
  return 1.0;
}

/**
 * Persists the Lovable TTS speed multiplier (clamped to 0.25 - 4.0).
 */
export function setLovableTtsSpeed(speed: number): void {
  const clamped = Math.max(0.25, Math.min(4.0, Math.round(speed * 100) / 100));
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_SPEED, String(clamped));
    }
  } catch (err) {
    console.warn("Failed to persist Lovable TTS speed:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_SPEED] = String(clamped);
}

/**
 * Retrieves the configured Lovable TTS options JSON string (e.g. '{"temperature": 0.7}' or "").
 */
export function getLovableTtsOptions(): string {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_OPTIONS) || "";
    }
  } catch {
    // ignore
  }
  return memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_OPTIONS] || "";
}

/**
 * Persists the Lovable TTS options JSON string.
 */
export function setLovableTtsOptions(options: string): void {
  const val = (options || "").trim();
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_OPTIONS, val);
    }
  } catch (err) {
    console.warn("Failed to persist Lovable TTS options:", err);
  }
  memoryFallbackStore[STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_OPTIONS] = val;
}

/**
 * Retrieves the configured Lovable TTS HTTP Method: "post" (default) or "get".
 */
export function getLovableTtsMethod(): LovableTtsMethod {
  if (typeof window === "undefined") return "post";
  try {
    const stored = localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_METHOD);
    if (stored === "post" || stored === "get") {
      return stored;
    }
  } catch {
    // ignore
  }
  return "post";
}

/**
 * Persists the Lovable TTS HTTP Method choice.
 */
export function setLovableTtsMethod(method: LovableTtsMethod): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_METHOD, method);
  } catch (err) {
    console.warn("Failed to persist Lovable TTS method:", err);
  }
}

/**
 * Retrieves the configured Lovable TTS response format: "binary" (default) or "json".
 */
export function getLovableTtsFormat(): LovableTtsFormat {
  if (typeof window === "undefined") return "binary";
  try {
    const stored = localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_FORMAT);
    if (stored === "binary" || stored === "json") {
      return stored;
    }
  } catch {
    // ignore
  }
  return "binary";
}

/**
 * Persists the Lovable TTS response format choice.
 */
export function setLovableTtsFormat(format: LovableTtsFormat): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_FORMAT, format);
  } catch (err) {
    console.warn("Failed to persist Lovable TTS format:", err);
  }
}

/**
 * Retrieves the configured Lovable TTS target language code (e.g. "es", "he", or "" if none).
 */
export function getLovableTtsTargetLang(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_TARGET_LANG) || "";
  } catch {
    return "";
  }
}

/**
 * Persists the Lovable TTS target language code.
 */
export function setLovableTtsTargetLang(targetLang: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_TARGET_LANG, targetLang.trim());
  } catch (err) {
    console.warn("Failed to persist Lovable TTS target language:", err);
  }
}

/**
 * Retrieves the server-configured OpenRouter API key from .env.
 */
export function getServerOpenRouterApiKey(): string {
  try {
    return typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_OPENROUTER_API_KEY as string) || ""
      : "";
  } catch {
    return "";
  }
}

/**
 * Checks if the user has explicitly configured a custom OpenRouter API key in localStorage.
 */
export function hasCustomOpenRouterApiKey(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const userKey =
      localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY) ||
      localStorage.getItem("yt_openrouter_api_key_v1") ||
      localStorage.getItem("yt_openrouter_api_key") ||
      "";
    return Boolean(userKey && userKey.trim());
  } catch {
    return false;
  }
}

/**
 * Retrieves the effective Speak API token or provider API key (custom user key, or server .env key fallback).
 */
export function getLovableTtsApiKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const speakToken = getSpeakApiToken();
    if (speakToken) return speakToken;
    const providerKey = getProviderApiKey();
    if (providerKey) return providerKey;
    const legacyKey =
      localStorage.getItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY) ||
      localStorage.getItem("yt_openrouter_api_key_v1") ||
      localStorage.getItem("yt_openrouter_api_key") ||
      "";
    if (legacyKey && legacyKey.trim()) {
      return legacyKey.trim();
    }
    return getServerOpenRouterApiKey();
  } catch {
    return "";
  }
}

/**
 * Persists the Speak API token or upstream Provider API key to appropriate localStorage slots.
 * Tokens starting with 'spk_' or 'tts_' are safely routed to Speak API Bearer token storage.
 */
export function setLovableTtsApiKey(apiKey: string): void {
  if (typeof window === "undefined") return;
  let clean = apiKey.trim();
  if (clean.toLowerCase().startsWith("bearer ")) {
    clean = clean.slice(7).trim();
  }
  try {
    if (clean) {
      if (isSpeakApiPersonalToken(clean)) {
        setSpeakApiToken(clean);
        // Clean out provider key slots so spk_ token is never mistakenly sent as provider key
        localStorage.removeItem(STORAGE_KEY_ALTERNATIVE_TTS_PROVIDER_API_KEY);
        localStorage.removeItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY);
        localStorage.removeItem("yt_openrouter_api_key_v1");
        localStorage.removeItem("yt_openrouter_api_key");
      } else {
        setProviderApiKey(clean);
        localStorage.setItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY, clean);
        localStorage.setItem("yt_openrouter_api_key_v1", clean);
        localStorage.setItem("yt_openrouter_api_key", clean);
      }
    } else {
      setSpeakApiToken("");
      setProviderApiKey("");
      localStorage.removeItem(STORAGE_KEY_ALTERNATIVE_TTS_LOVABLE_API_KEY);
      localStorage.removeItem("yt_openrouter_api_key_v1");
      localStorage.removeItem("yt_openrouter_api_key");
    }
  } catch (err) {
    console.warn("Failed to persist Lovable TTS API key:", err);
  }
}

let activeAlternativeAudio: HTMLAudioElement | null = null;
let activeAudioCancel: (() => void) | null = null;
let activePlaybackQueue: Promise<boolean> = Promise.resolve(false);
let isAudioPlaying = false;
let audioQueueGeneration = 0;
let unlockedAudioContext: AudioContext | null = null;

/**
 * Unlocks Web Audio / AudioContext and resumes paused SpeechSynthesis synchronously inside a user click gesture
 * so subsequent async TTS audio playback (after network synthesis fetch) is allowed by browser autoplay policies.
 */
export function unlockTtsAudioPlayback(): void {
  if (typeof window === "undefined") return;
  try {
    if ("speechSynthesis" in window && window.speechSynthesis?.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // ignore speechSynthesis resume errors
  }
  try {
    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtxClass) {
      if (!unlockedAudioContext || unlockedAudioContext.state === "closed") {
        unlockedAudioContext = new AudioCtxClass();
      }
      if (unlockedAudioContext.state === "suspended") {
        void unlockedAudioContext.resume().catch(() => {});
      }
    }
  } catch {
    // ignore AudioContext unlock errors
  }
}

/**
 * Returns true if an alternative TTS audio stream is actively synthesizing, queued, or playing.
 */
export function isAlternativeTtsPlaying(): boolean {
  return isAudioPlaying || Boolean(activeAlternativeAudio);
}

/**
 * Awaits completion of all currently queued alternative TTS audio streams.
 */
export function waitForAllAlternativeTtsAudio(): Promise<void> {
  return activePlaybackQueue.then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Cancels any currently playing alternative TTS audio and clears the queued playback pipeline.
 */
export function cancelAlternativeTtsAudio(): void {
  audioQueueGeneration++;
  isAudioPlaying = false;
  for (const controller of activeSynthesisAbortControllers) {
    try {
      controller.abort();
    } catch {
      // ignore abort errors
    }
  }
  activeSynthesisAbortControllers.clear();
  if (activeAudioCancel) {
    const cancelFn = activeAudioCancel;
    activeAudioCancel = null;
    try {
      cancelFn();
    } catch {
      // ignore cancel callback errors
    }
  }
  if (activeAlternativeAudio) {
    try {
      activeAlternativeAudio.pause();
      activeAlternativeAudio.currentTime = 0;
      activeAlternativeAudio.src = "";
    } catch {
      // ignore pause errors
    }
    activeAlternativeAudio = null;
  }
  activePlaybackQueue = Promise.resolve(false);
}

/**
 * Plays an audio stream from the configured alternative TTS service (Lovable Speak API or Google Translate).
 * Respects playing duration: subsequent calls wait for active audio to complete before beginning playback,
 * preventing overlapping speech or premature cutoffs unless interrupt: true is explicitly requested.
 * Always resolves (never rejects): returns true when audio or fallback played successfully, false otherwise.
 */
export async function playAlternativeTtsAudio(
  text: string,
  lang: string,
  rate: number = 0.5,
  onProgress?: (percent: number) => void,
  engineOverride?: AlternativeTtsEngine,
  optionsOverride?: LovableTtsOptions,
): Promise<boolean> {
  if (!text || typeof window === "undefined") {
    return false;
  }

  if (optionsOverride?.interrupt) {
    cancelAlternativeTtsAudio();
  }

  const myGeneration = audioQueueGeneration;

  // Queue this playback so that preceding audio finishes its full playing duration
  const queuedPlayback = activePlaybackQueue
    .catch(() => false)
    .then(async () => {
      if (myGeneration !== audioQueueGeneration) {
        return false; // Cancelled while waiting in queue
      }
      return playSingleAlternativeTtsAudio(
        text,
        lang,
        rate,
        onProgress,
        engineOverride,
        optionsOverride,
        myGeneration,
      );
    });

  activePlaybackQueue = queuedPlayback.catch(() => false);
  return queuedPlayback;
}

/**
 * Internal single audio playback execution. Synthesizes and plays a single audio element
 * to its complete finish (ended event). Resolves true if played, false if failed or cancelled.
 */
async function playSingleAlternativeTtsAudio(
  text: string,
  lang: string,
  rate: number = 0.5,
  onProgress?: (percent: number) => void,
  engineOverride?: AlternativeTtsEngine,
  optionsOverride?: LovableTtsOptions,
  generation?: number,
): Promise<boolean> {
  if (generation !== undefined && generation !== audioQueueGeneration) {
    return false;
  }

  const engine = engineOverride || getAlternativeTtsEngine();
  const requestedProvider = optionsOverride?.provider || getLovableTtsProvider() || "auto";
  const synthStartedAt = Date.now();
  let cacheHit = false;
  let synthMs = 0;

  let audioUrl = "";
  let shouldRevoke = false;

  try {
    const requestedSpeed =
      optionsOverride?.speed ?? (typeof rate === "number" && rate > 0 ? rate : 1.0);
    const mergedOptions: LovableTtsOptions = {
      speed: requestedSpeed,
      ...optionsOverride,
    };
    const cacheKey = buildTtsAudioCacheKey(text, lang, mergedOptions);
    cacheHit = Boolean(getCachedTtsAudioEntry(cacheKey));
    const synthesized = await synthesizeLovableTtsAudio(
      text,
      lang,
      mergedOptions,
      optionsOverride?.auditSource ?? (optionsOverride ? "test_button" : "playback"),
    );
    synthMs = Date.now() - synthStartedAt;
    if (generation !== undefined && generation !== audioQueueGeneration) {
      if (synthesized?.url && synthesized.revokeOnDone) {
        try {
          URL.revokeObjectURL(synthesized.url);
        } catch {
          // ignore
        }
      }
      return false;
    }
    if (synthesized?.url) {
      audioUrl = synthesized.url;
      shouldRevoke = Boolean(synthesized.revokeOnDone);
    }
  } catch (err) {
    synthMs = Date.now() - synthStartedAt;
    console.warn("[LovableTTS] Synthesis error, will attempt fallback:", err);
  }

  if (!audioUrl || (generation !== undefined && generation !== audioQueueGeneration)) {
    const failedMeta: AlternativeTtsAttemptMeta = {
      lang,
      provider: requestedProvider,
      engine,
      cacheHit,
      synthMs,
      audioStartDelayMs: 0,
      totalPreSpeechDelayMs: synthMs,
      failed: true,
      timedOut: false,
      reason: "synthesis-unavailable",
      timestamp: Date.now(),
    };
    lastAlternativeTtsAttemptMeta = failedMeta;
    if (synthMs > TTS_UNJUSTIFIED_DELAY_THRESHOLD_MS) {
      logWarn("TTS-Play", "TTS_UNJUSTIFIED_DELAY: TTS3 synthesis failed after long wait", {
        ...failedMeta,
        textLength: text.length,
        textPreview: text.slice(0, 60),
      });
      logStateMachineAction("TTS_UNJUSTIFIED_DELAY", {
        phase: "tts3-synthesis-failed",
        ...failedMeta,
        textLength: text.length,
        textPreview: text.slice(0, 60),
      });
    }
    return false;
  }

  const isAnonymous = optionsOverride?.isAnonymous ?? getAlternativeTtsAnonymousMode();

  return new Promise<boolean>((resolve) => {
    isAudioPlaying = true;
    const audio = new Audio();
    if (isAnonymous) {
      audio.crossOrigin = "anonymous";
    }
    const effectiveVolume =
      typeof optionsOverride?.volume === "number" && Number.isFinite(optionsOverride.volume)
        ? Math.max(0, Math.min(1, optionsOverride.volume))
        : 1.0;
    try {
      audio.volume = effectiveVolume;
    } catch {
      // ignore volume set error
    }
    activeAlternativeAudio = audio;

    let hasEnded = false;
    let audioPlayingAt = 0;
    const playCalledAt = Date.now();
    let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
    const cleanup = (succeeded: boolean, timedOut = false, reason?: string) => {
      if (hasEnded) return;
      hasEnded = true;
      isAudioPlaying = false;
      const audioStartDelayMs =
        audioPlayingAt > 0 ? audioPlayingAt - playCalledAt : Date.now() - playCalledAt;
      const totalPreSpeechDelayMs = synthMs + audioStartDelayMs;
      const attemptMeta: AlternativeTtsAttemptMeta = {
        lang,
        provider: requestedProvider,
        engine,
        cacheHit,
        synthMs,
        audioStartDelayMs,
        totalPreSpeechDelayMs,
        failed: !succeeded,
        timedOut,
        reason,
        timestamp: Date.now(),
      };
      lastAlternativeTtsAttemptMeta = attemptMeta;
      if (timedOut || totalPreSpeechDelayMs > TTS_UNJUSTIFIED_DELAY_THRESHOLD_MS) {
        logWarn("TTS-Play", "TTS_UNJUSTIFIED_DELAY (alternative audio)", {
          ...attemptMeta,
          textLength: text.length,
          textPreview: text.slice(0, 60),
        });
        logStateMachineAction("TTS_UNJUSTIFIED_DELAY", {
          phase: "alternative-tts",
          ...attemptMeta,
          textLength: text.length,
          textPreview: text.slice(0, 60),
        });
      }
      if (watchdogTimer) {
        clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", applyPlaybackRate);
      audio.removeEventListener("canplay", applyPlaybackRate);
      if (activeAlternativeAudio === audio) {
        activeAlternativeAudio = null;
        activeAudioCancel = null;
      }
      try {
        audio.pause();
        audio.removeAttribute("src");
      } catch {
        // ignore audio cleanup error
      }
      if (shouldRevoke && audioUrl.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(audioUrl);
        } catch {
          // ignore revoke error
        }
      }
      resolve(succeeded);
    };

    activeAudioCancel = () => cleanup(false, false, "cancelled");

    const effectiveRate = Math.max(0.25, typeof rate === "number" && rate > 0 ? rate : 1.0);
    const maxTimeoutMs = Math.max(16000, (text.length / 3) * (1000 / effectiveRate) + 8000);
    watchdogTimer = setTimeout(() => {
      console.warn(
        `[AlternativeTTS] Audio playback watchdog timer expired after ${maxTimeoutMs}ms`,
      );
      cleanup(false, true, `audio-watchdog-timeout-${maxTimeoutMs}ms`);
    }, maxTimeoutMs);

    const onPlaying = () => {
      if (!audioPlayingAt) {
        audioPlayingAt = Date.now();
      }
    };

    const onEnd = () => {
      onProgress?.(100);
      cleanup(true);
    };

    function fallbackToWebSpeech() {
      if (
        optionsOverride?.skipInternalWebSpeechFallback ||
        (generation !== undefined && generation !== audioQueueGeneration)
      ) {
        cleanup(false, false, "audio-error-or-skipped");
        return;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const synth = window.speechSynthesis;
          const hadActive = Boolean(synth?.speaking || synth?.pending);
          if (hadActive) {
            synth.cancel();
          }
          const speakFallback = () => {
            if (generation !== undefined && generation !== audioQueueGeneration) {
              cleanup(false, false, "cancelled");
              return;
            }
            try {
              const u = new SpeechSynthesisUtterance(text);
              u.lang = normalizeLanguageCode(lang);
              u.rate = Math.max(0.3, Math.min(1.5, rate || 0.5));
              u.volume = effectiveVolume;
              u.onstart = () => {
                if (!audioPlayingAt) audioPlayingAt = Date.now();
              };
              u.onend = () => cleanup(true);
              u.onerror = () => cleanup(false, false, "webspeech-fallback-error");
              synth.speak(u);
            } catch {
              cleanup(false, false, "webspeech-fallback-exception");
            }
          };
          if (hadActive) {
            setTimeout(speakFallback, 150);
          } else {
            speakFallback();
          }
          return;
        } catch {
          // ignore
        }
      }
      cleanup(false, false, "no-webspeech-fallback");
    }

    // Determine effective playback rate based on tts rate settings (clamped between 0.25 and 4.0)
    const effectivePlaybackRate = Math.max(
      0.25,
      Math.min(4.0, typeof rate === "number" && rate > 0 ? rate : 1.0),
    );

    const applyPlaybackRate = () => {
      try {
        audio.playbackRate = effectivePlaybackRate;
      } catch {
        // ignore
      }
    };

    const onError = (e: unknown) => {
      if (generation !== undefined && generation !== audioQueueGeneration) {
        cleanup(false, false, "cancelled");
        return;
      }
      console.warn(
        `Alternative TTS (${engine}) audio error, attempting fallback to device speech:`,
        e,
      );
      fallbackToWebSpeech();
    };

    const onTimeUpdate = () => {
      if (!audioPlayingAt) {
        audioPlayingAt = Date.now();
      }
      if (audio.duration > 0 && onProgress) {
        const pct = Math.min(100, Math.round((audio.currentTime / audio.duration) * 100));
        onProgress(pct);
      }
    };

    audio.addEventListener("ended", onEnd);
    audio.addEventListener("error", onError);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", applyPlaybackRate);
    audio.addEventListener("canplay", applyPlaybackRate);

    applyPlaybackRate();

    audio.src = audioUrl;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err) => {
        if (generation !== undefined && generation !== audioQueueGeneration) {
          cleanup(false, false, "cancelled");
          return;
        }
        console.warn(
          "Alternative TTS playback rejected, attempting fallback to device speech:",
          err,
        );
        fallbackToWebSpeech();
      });
    }
  });
}

/**
 * Executes subtitle speech synthesis following the configured fallback order:
 * e.g., tts3_native:
 *  1. Lovable TTS3 Speak API (tts3.lovable.app, defaults to provider: "auto")
 *  2. Local device voice (Web Speech API or Android Native Shell)
 */
export async function executeTtsFallbackSequence(
  text: string,
  lang: string,
  rate = 1.0,
  orderOverride?: TtsFallbackOrder,
  onProgress?: (progressPercent: number) => void,
  options?: {
    tts3Provider?: LovableTtsProvider;
    tts3Voice?: string;
    isAnonymous?: boolean;
    onNativeSpeak?: () => Promise<boolean>;
    onNativeStart?: () => void;
    onNativeBoundary?: (charIndex: number, charLength?: number) => void;
    volume?: number;
  },
): Promise<"tts3" | "native" | "none"> {
  const order = orderOverride || getTtsFallbackOrder();
  const isAnonymous = options?.isAnonymous ?? getAlternativeTtsAnonymousMode();
  const provider = options?.tts3Provider || "auto";
  const voice = options?.tts3Voice;
  const volume =
    typeof options?.volume === "number" && Number.isFinite(options.volume)
      ? Math.max(0, Math.min(1, options.volume))
      : 1.0;

  // Derive steps array from order
  const steps: Array<"tts3" | "native"> = [];
  if (order === "native_tts3") {
    steps.push("native", "tts3");
  } else if (order === "native_only") {
    steps.push("native");
  } else {
    // default tts3_native
    steps.push("tts3", "native");
  }

  for (const step of steps) {
    if (step === "tts3") {
      const tts3StepStartAt = Date.now();
      try {
        const played = await playAlternativeTtsAudio(text, lang, rate, onProgress, "lovable", {
          provider,
          voice,
          speed: rate,
          isAnonymous,
          volume,
          skipInternalWebSpeechFallback: true,
          auditSource: "playback",
        });
        if (played) {
          return "tts3";
        }
        const elapsedMs = Date.now() - tts3StepStartAt;
        if (elapsedMs > 1200) {
          logWarn("TTS-Play", "TTS_UNJUSTIFIED_DELAY: TTS3 step failed slowly before fallback", {
            lang,
            provider,
            order,
            elapsedMs,
            textLength: text.length,
            textPreview: text.slice(0, 60),
          });
        }
      } catch (err) {
        console.warn("[TtsFallbackSequence] TTS3 Speak API step failed, continuing:", err);
      }
    } else if (step === "native") {
      if (options?.onNativeSpeak) {
        try {
          const ok = await options.onNativeSpeak();
          if (ok) return "native";
        } catch (err) {
          console.warn("[TtsFallbackSequence] Native speak step failed:", err);
        }
      } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const synth = window.speechSynthesis;
          let voices = synth.getVoices?.() || [];
          if (voices.length === 0) {
            const cachedVoices = getCachedVoices<SpeechSynthesisVoice>();
            if (cachedVoices.length > 0) {
              voices = cachedVoices;
            } else if (typeof synth.addEventListener === "function") {
              voices = await new Promise<SpeechSynthesisVoice[]>((resolveVoices) => {
                let done = false;
                const finishVoices = () => {
                  if (done) return;
                  done = true;
                  clearTimeout(vTimer);
                  try {
                    synth.removeEventListener("voiceschanged", handleVChanged);
                  } catch {
                    // ignore
                  }
                  const loaded = synth.getVoices?.() || [];
                  if (loaded.length > 0) setCachedVoices(loaded);
                  resolveVoices(loaded);
                };
                const handleVChanged = () => {
                  const next = synth.getVoices?.() || [];
                  if (next.length > 0) finishVoices();
                };
                const vTimer = setTimeout(finishVoices, 450);
                try {
                  synth.addEventListener("voiceschanged", handleVChanged);
                } catch {
                  finishVoices();
                }
              });
            }
          } else {
            setCachedVoices(voices);
          }

          const matchedVoice = voices.find((v) => matchesLanguageCode(v.lang, lang));
          // Under tts3_native only: if browser has voices loaded and none match the target language, skip native directly to tts3
          if (
            order === "tts3_native" &&
            voices.length > 0 &&
            !matchedVoice &&
            steps.includes("tts3")
          ) {
            continue;
          }
          const nativeOk = await new Promise<boolean>((resolve) => {
            let settled = false;
            let hasStarted = false;
            let pendingGraceUsed = false;
            let startWatchdog: ReturnType<typeof setTimeout> | null = null;
            const speakQueuedAt = Date.now();
            const finish = (ok: boolean) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              if (startWatchdog) {
                clearTimeout(startWatchdog);
                startWatchdog = null;
              }
              resolve(ok);
            };
            const effectiveRate = Math.max(0.3, Math.min(1.5, rate || 0.5));
            const timer = setTimeout(
              () => finish(false),
              Math.max(12000, (text.length / 3) * (1000 / effectiveRate) + 6000),
            );
            try {
              const hadActive = Boolean(synth?.speaking || synth?.pending);
              if (hadActive) {
                synth.cancel();
              }
              const speakNative = () => {
                if (settled) return;
                try {
                  if (synth.paused) {
                    synth.resume?.();
                  }
                  const u = new SpeechSynthesisUtterance(text);
                  if (matchedVoice) {
                    u.voice = matchedVoice;
                    u.lang = matchedVoice.lang || normalizeLanguageCode(lang);
                  } else {
                    u.lang = normalizeLanguageCode(lang);
                  }
                  u.rate = effectiveRate;
                  u.volume = volume;
                  u.onstart = () => {
                    hasStarted = true;
                    if (startWatchdog) {
                      clearTimeout(startWatchdog);
                      startWatchdog = null;
                    }
                    options?.onNativeStart?.();
                  };
                  u.onboundary = (event) => {
                    hasStarted = true;
                    if (startWatchdog) {
                      clearTimeout(startWatchdog);
                      startWatchdog = null;
                    }
                    if (!event.name || event.name === "word") {
                      options?.onNativeBoundary?.(event.charIndex, event.charLength);
                    }
                  };
                  u.onend = () => {
                    const spokeDurationMs = Date.now() - speakQueuedAt;
                    finish(
                      hasStarted ||
                        !steps.includes("tts3") ||
                        Boolean(matchedVoice && spokeDurationMs >= 250) ||
                        spokeDurationMs >= 250,
                    );
                  };
                  u.onerror = () => finish(false);
                  if (steps.includes("tts3")) {
                    const baseWatchdogMs = order === "tts3_native" ? 1200 : 1800;
                    const scheduleWatchdog = (waitMs: number) => {
                      startWatchdog = setTimeout(() => {
                        if (hasStarted || settled) return;
                        if (synth?.speaking) {
                          hasStarted = true;
                          options?.onNativeStart?.();
                          return;
                        }
                        if (synth?.pending && !pendingGraceUsed && order !== "tts3_native") {
                          pendingGraceUsed = true;
                          scheduleWatchdog(1400);
                          return;
                        }
                        logWarn(
                          "TTS-Play",
                          "TTS_UNJUSTIFIED_DELAY: Native WebSpeech start watchdog",
                          {
                            lang,
                            order,
                            watchdogMs: waitMs,
                            textLength: text.length,
                            textPreview: text.slice(0, 60),
                          },
                        );
                        logStateMachineAction("TTS_UNJUSTIFIED_DELAY", {
                          phase: "native-webspeech-start-timeout",
                          lang,
                          order,
                          startDelayMs: waitMs,
                          textLength: text.length,
                          textPreview: text.slice(0, 60),
                        });
                        try {
                          synth.cancel();
                        } catch {
                          // ignore
                        }
                        finish(false);
                      }, waitMs);
                    };
                    scheduleWatchdog(baseWatchdogMs);
                  }
                  synth.speak(u);
                } catch {
                  finish(false);
                }
              };
              if (hadActive) {
                setTimeout(speakNative, 150);
              } else {
                speakNative();
              }
            } catch {
              finish(false);
            }
          });
          if (nativeOk) return "native";
        } catch {
          // ignore
        }
      }
    }
  }

  return "none";
}

export interface EmployedTtsProviderInfo {
  provider: string;
  timestamp: number;
  source: "requested" | "header" | "response";
  requestedProvider?: string;
}

let lastEmployedTtsProvider: EmployedTtsProviderInfo | null = null;
const employedTtsProviderListeners = new Set<(info: EmployedTtsProviderInfo | null) => void>();

export function recordEmployedTtsProvider(
  provider: string,
  source: EmployedTtsProviderInfo["source"] = "requested",
  requestedProvider?: string,
): void {
  if (!provider) return;
  const requested = requestedProvider ?? (source === "requested" ? provider : undefined);
  lastEmployedTtsProvider = {
    provider,
    timestamp: Date.now(),
    source,
    requestedProvider: requested,
  };
  const autoProviderWhitelist = requested === "auto" ? getCustomAutoProviders() : undefined;
  const actualProvider = source === "requested" ? null : provider;
  const message =
    actualProvider === null
      ? `TTS3 actual provider not reported (requested ${requested ?? "unknown"})`
      : `TTS3 provider resolved: ${actualProvider}`;
  logStateMachineAction(message, {
    requestedProvider: requested,
    actualProvider,
    providerSource: source,
    autoProviderWhitelist,
    nextStep:
      actualProvider && requested === "auto"
        ? `Disable ${actualProvider} in the TTS Service Auto provider whitelist if you do not want it selected.`
        : undefined,
  });
  employedTtsProviderListeners.forEach((cb) => cb(lastEmployedTtsProvider));
}

export function getLastEmployedTtsProvider(): EmployedTtsProviderInfo | null {
  return lastEmployedTtsProvider;
}

export function subscribeEmployedTtsProvider(
  listener: (info: EmployedTtsProviderInfo | null) => void,
): () => void {
  employedTtsProviderListeners.add(listener);
  return () => {
    employedTtsProviderListeners.delete(listener);
  };
}

/**
 * Extracts provider enum names from an OpenAPI 3.x specification JSON object.
 */
export function parseOpenApiProviders(spec: unknown): LovableTtsProvider[] {
  const found = new Set<string>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.enum)) {
      for (const item of obj.enum) {
        if (
          typeof item === "string" &&
          (SELECTABLE_AUTO_PROVIDERS as readonly string[]).includes(item)
        ) {
          found.add(item);
        }
      }
    }
    for (const val of Object.values(obj)) {
      if (val && typeof val === "object") walk(val);
    }
  };
  walk(spec);
  return found.size > 0
    ? (Array.from(found) as LovableTtsProvider[])
    : [...SELECTABLE_AUTO_PROVIDERS];
}

/**
 * Fetches the live openapi.json from the TTS service to discover available providers.
 */
export async function fetchOpenApiProviders(
  timeoutMs: number = 5000,
): Promise<{ providers: LovableTtsProvider[]; fromLiveSpec: boolean }> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(LOVABLE_TTS_OPENAPI_URL, {
      method: "GET",
      signal: controller?.signal,
    });
    if (timeoutId) clearTimeout(timeoutId);
    if (res.ok) {
      const spec = (await res.json()) as unknown;
      return { providers: parseOpenApiProviders(spec), fromLiveSpec: true };
    }
  } catch {
    if (timeoutId) clearTimeout(timeoutId);
  }
  return { providers: [...SELECTABLE_AUTO_PROVIDERS], fromLiveSpec: false };
}

/**
 * Disables (excludes) a specific provider from the custom auto-synthesis pool.
 * Returns the updated list of enabled providers.
 */
export function disableAutoProvider(provider: string): LovableTtsProvider[] {
  const current = getCustomAutoProviders();
  const next = current.filter((p) => p !== provider);
  const finalized = next.length > 0 ? next : current;
  setCustomAutoProviders(finalized);
  return finalized;
}
