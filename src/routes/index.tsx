import { createFileRoute } from "@tanstack/react-router";
import React, {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Activity,
  AlertCircle,
  BookOpen,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Key,
  LayoutList,
  Link2,
  Loader2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Subtitles,
  Sun,
  Tv,
  Share2,
  Info,
  Eye,
  EyeOff,
  HelpCircle,
  History,
  Volume2,
  VolumeX,
  Hourglass,
  Bug,
  Settings,
  Settings2,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  Zap,
  Split,
  BookmarkCheck,
  Plus,
  Minus,
  Film,
  Filter,
  Languages,
  Type,
  ListOrdered,
  Gauge,
  PlusCircle,
  X,
  Globe,
  Shuffle,
  Download,
  Upload,
  Gamepad2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { getPlaybackSectionId } from "@/lib/playback-section-identity";
import {
  hasSpokenLanguageEntry,
  isSectionExhaustedAtRevision,
  reconcileSpokenForBaseLanguage,
  recoverSpeakableTargetCode,
  toggleSpokenLanguageList,
  validateAllLanguagesForTtsPlay,
} from "@/lib/tts-spoken-sync";
import {
  detectManualProgressBarSeek,
  findRowIndexAtTimeMs,
  getEffectivePlayerTimeSec,
  isAwaitingPendingSeek,
  shouldAbortQueuedSectionResume,
  type PendingSeekTarget,
} from "@/lib/playback-seek-coordinator";
import {
  hasSpeakableTtsText,
  isRowLanguageSpeakableForTts,
  prepareRowSpeechPlan,
  type PreparedRowSpeechPlan,
} from "@/utils/ttsEligibilityPrecheck";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  fmt,
  LANGS,
  RTL,
  STRATEGIES,
  PARSER_CRITERIA,
  DEFAULT_PARSER_CRITERIA,
  PARSER_PRESETS,
  DEFAULT_CRITERIA_SETTINGS,
  type CriteriaGroupSettings,
  type CriteriaId,
  type Json3,
  type Row,
  type Strategy,
  subtitleTextForColumn,
} from "@/lib/subtitles";
import {
  buildLangReplacedCaptionUrl,
  buildTranslatedCaptionUrl,
  decodeInterceptedCaption,
  nativeShell,
  parseJson3,
  parseVideoId,
  timedTextVideoId,
  registerLiveCaptionInterceptor,
  setupEarlyCaptionInterceptor,
  isCaptionInterceptorReady,
} from "@/lib/native-captions";
import { removeAngleBrackets } from "@/utils/captionParser";
import {
  SUPPORTED_LANGUAGES_CATALOG,
  getUserLearningLanguages,
  setUserLearningLanguages,
  getAutoScrollSetting,
  setAutoScrollSetting,
  getDisableScrollingSetting,
  setDisableScrollingSetting,
  getDisableAutoFocusSetting,
  setDisableAutoFocusSetting,
  recordUserInteraction,
  isAutoScrollAllowed,
  getLastUserInteractionTimestamp,
  resetUserInteractionTimestamp,
  AUTO_SCROLL_COOLDOWN_MS,
  getDebugModeSetting,
  setDebugModeSetting,
  getQuickLoaderSetting,
  setQuickLoaderSetting,
  getVersionDetailsSetting,
  loadVideoSettings,
  saveVideoSettings,
  getAutoSpeakOnFetchSetting,
  setAutoSpeakOnFetchSetting,
  getSpeakLanguageNameOnFetchSetting,
  setSpeakLanguageNameOnFetchSetting,
  getSubtitleFetchWindowSeconds,
  setSubtitleFetchWindowSeconds,
  getFavoriteLanguages,
  setFavoriteLanguages,
  getOnDemandTranslationSetting,
  setOnDemandTranslationSetting,
  getOnDemandTranslationSentencesAhead,
  setOnDemandTranslationSentencesAhead,
  getOpenRouterApiKeySetting,
  setOpenRouterApiKeySetting,
  getOpenRouterModelSetting,
  setOpenRouterModelSetting,
  getStripSpeakerBracketsSetting,
  setStripSpeakerBracketsSetting,
  getRemoveCharsSetting,
  setRemoveCharsSetting,
  getVideoLibraryTimeoutSetting,
  setVideoLibraryTimeoutSetting,
  loadAppSettings,
  saveAppSettings,
} from "@/utils/appSettings";
import { SpecialCharactersRemovalPanel } from "@/components/SpecialCharactersRemovalPanel";
import { BeginnerCharsRemovalAccordion } from "@/components/beginner/BeginnerCharsRemovalAccordion";
import { AlternativeVideoPlayerView } from "@/components/AlternativeVideoPlayerView";
import { WordBalloonLearningView } from "@/components/WordBalloonLearningView";
import type {
  ListeningGamePlaybackControls,
  ListeningGamePlaybackState,
} from "@/components/ListeningGamePanel";
import { CanvasBalloonGame } from "@/components/CanvasBalloonGame";
import {
  getAppStateFromUrl,
  syncAppStateToUrl,
  extractVideoIdFromSubtitlesUrl,
  extractLanguageFromSubtitlesUrl,
  extractTargetLanguagesFromParams,
} from "@/utils/urlStateManager";
import {
  recordSharedLanguageForVideo,
  isSharedLanguageForVideo,
} from "@/utils/favoriteLanguagesRules";
import { ShareStateModal } from "@/components/ShareStateModal";
import { VideoMetadataModal } from "@/components/VideoMetadataModal";
import { SettingsBackupModal } from "@/components/SettingsBackupModal";
import { TtsLanguageValidationModal } from "@/components/TtsLanguageValidationModal";
import {
  scanSelectedLanguagesTts,
  type TtsLanguageScanReport,
} from "@/utils/selectedLanguageTtsValidator";
import { TtsStartupStatusAlert } from "@/components/TtsStartupStatusAlert";
import { warmUpDeviceTts } from "@/utils/ttsStartupDiagnostics";
import {
  translateSentencesAhead,
  getStoredOnDemandTranslation,
  getAllStoredOnDemandTranslations,
  clearOnDemandTranslations,
} from "@/utils/onDemandTranslationManager";
import { LanguageBoxesSelector } from "@/components/LanguageBoxesSelector";
import { GlobalFavoriteLanguagesPanel } from "@/components/GlobalFavoriteLanguagesPanel";
import { LanguageSubtitleUrlModal } from "@/components/LanguageSubtitleUrlModal";
import {
  VideoPlaybackPrecedenceBar,
  getVideoBarIndex,
  updatePrecedenceFromVideoBarIndex,
} from "@/components/VideoPlaybackPrecedenceBar";
import { FetchedSubtitlesStagePanel } from "@/components/FetchedSubtitlesStagePanel";
import { TtsPlayHistoryPanel } from "@/components/TtsPlayHistoryPanel";
import { recordTtsPlayHistory, type TtsPlayHistoryEntry } from "@/utils/ttsPlayHistory";

import {
  addUniqueSubtitleColumn,
  findFetchedSubtitleLanguage,
  mergeOnDemandSubtitleRows,
  subtitleLanguageIdentity,
} from "@/utils/subtitleLanguageColumns";
import {
  getAudioTrackMode,
  setAudioTrackMode,
  repeatSegmentWithAudioTrack,
} from "@/utils/audioTrackManager";
import {
  deduplicateVoices,
  getLanguageVoices,
  getUniqueVoiceKey,
  matchesLanguageCode,
  setCachedVoices,
  getCachedVoices,
  findVoiceByUriOrName,
  getSampleTextForLanguage,
} from "@/utils/speechVoiceUtils";
import {
  createSpeechWordSyncController,
  doesSpeechProgressMatchLang,
  resolveSpeechProgressLang,
} from "@/utils/ttsSpeechProgress";
import {
  getUseAlternativeTts,
  setUseAlternativeTts,
  getAlternativeTtsMode,
  setAlternativeTtsMode,
  getAlternativeTtsEngine,
  setAlternativeTtsEngine,
  getLovableTtsProvider,
  setLovableTtsProvider,
  getLovableTtsVoice,
  setLovableTtsVoice,
  getLovableTtsSpeed,
  setLovableTtsSpeed,
  getLovableTtsApiKey,
  setLovableTtsApiKey,
  getSpeakApiToken,
  setSpeakApiToken,
  isSpeakApiPersonalToken,
  getServerOpenRouterApiKey,
  hasCustomOpenRouterApiKey,
  playAlternativeTtsAudio,
  prefetchAlternativeTtsAudio,
  cancelAlternativeTtsAudio,
  unlockTtsAudioPlayback,
  LOVABLE_TTS_DOCS_URL,
  LOVABLE_TTS_OPENAPI_URL,
  LOVABLE_TTS_PROVIDERS,
  LOVABLE_VOICES,
  OPENROUTER_VOICES,
  getVoicesForProvider,
  getDefaultVoiceForProvider,
  validateRemoteTtsService,
  getLastValidationResult,
  getAlternativeTtsAnonymousMode,
  setAlternativeTtsAnonymousMode,
  DEFAULT_TTS_FALLBACK_ORDER,
  getTtsFallbackOrder,
  setTtsFallbackOrder,
  executeTtsFallbackSequence,
  TTS_SERVICE_ON_DEMAND_AHEAD_COUNT,
  isTtsServiceActivelyUsed,
  markTtsServiceSessionActive,
  requestTtsServiceOnDemandBatch,
  TTS_UNJUSTIFIED_DELAY_THRESHOLD_MS,
  getLastAlternativeTtsAttemptMeta,
  type TtsServiceOnDemandRequestItem,
  type RemoteTtsValidationResult,
  type AlternativeTtsMode,
  type AlternativeTtsEngine,
  type LovableTtsProvider,
  type TtsFallbackOrder,
} from "@/lib/alternative-tts";
import { ExternalTtsDebuggerPanel } from "@/components/ExternalTtsDebuggerPanel";
import { TtsServiceSettingsPanel } from "@/components/TtsServiceSettingsPanel";
import { TtsFallbackOrderSwitch } from "@/components/TtsFallbackOrderSwitch";
import {
  computeVideoInstances,
  multiVideoPlayerRegistry,
  executeMultiVideoSegmentSync,
  removeVideoInstanceConfig,
  type VideoInstanceConfig,
  type YTPlayerLike,
} from "@/utils/multiVideoPlayerManager";
import { VideoInstancesSwiper } from "@/components/VideoInstancesSwiper";
import { VideoPlaybackControls } from "@/components/VideoPlaybackControls";
import { ExperimentalAutomateSubtitlesBar } from "@/components/ExperimentalAutomateSubtitlesBar";
import {
  applyAccentPalette,
  applyAccentBgOpacity,
  getSavedAccentPalette,
  getSavedAccentBgOpacity,
  type AccentPaletteId,
} from "@/components/AccentPaletteSelector";
import { FloatingDraggablePauseButton } from "@/components/FloatingDraggablePauseButton";
import { FloatingErrorButton } from "@/components/FloatingErrorButton";
import {
  trackNetworkRequest,
  useNetworkRequests,
  useTimedTextNetworkRequests,
} from "@/utils/networkTracker";
import { NetworkRequestsInspector } from "@/components/NetworkRequestsInspector";
import {
  logError,
  logWarn,
  logTTS,
  logStateMachineAction,
  logInterception,
  logSubtitlePopulation,
  logForeignTrack,
  copyBugReportToClipboard,
  registerAppStateProvider,
} from "@/utils/logBuffer";
import { AccordionSection } from "@/components/AccordionSection";
import { LearningGoalAccordion } from "@/components/LearningGoalAccordion";
import { StateMachineActionLogsInspector } from "@/components/StateMachineActionLogsInspector";
import { BottomLogViewer } from "@/components/BottomLogViewer";
import { CriticalCaptionsAlert } from "@/components/CriticalCaptionsAlert";
import { SubtitlesTablePanel } from "@/components/SubtitlesTablePanel";
import { emitSubtitleFetchLog } from "@/utils/subtitleFetchLogger";
import { HighlightedSubtitle } from "@/components/HighlightedSubtitle";
import { ApkReleasesFooter } from "@/components/ApkReleasesFooter";
import { VideoPlayground, type DetectedSubtitleTrack } from "@/components/VideoPlayground";
import { AiSubtitlePunctuationTab } from "@/components/AiSubtitlePunctuationTab";
import { WebDemoUrlsInput } from "@/components/WebDemoUrlsInput";
import { ParserTimingLab } from "@/components/ParserTimingLab";
import { FloatingSubtitleRetryIndicator } from "@/components/FloatingSubtitleRetryIndicator";
import { ModeSwitcherHeader } from "@/components/ModeSwitcherHeader";
import { SurfaceModeToggle } from "@/components/user-mode/SurfaceModeToggle";
import { UserModeView } from "@/components/user-mode/UserModeView";
import {
  simpleAlign,
  countWords,
  isSentenceWithinWordLimit,
  isCompleteSentence,
  type SimpleParserConfig,
  DEFAULT_SIMPLE_PARSER_CONFIG,
} from "@/utils/newSubtitlesParser";
import { PerformanceModeSettingsPanel } from "@/components/shared/PerformanceModeSettingsPanel";
import { FloatingButtonEnlargeSettingCard } from "@/components/shared/FloatingButtonEnlargeSettingCard";
import { WordTranslationLanguageSelector } from "@/components/shared/WordTranslationLanguageSelector";
import { WordOrSentenceLangSelect } from "@/components/shared/WordOrSentenceLangSelect";
import { PerformanceLevelGraphWidget } from "@/components/PerformanceLevelGraphWidget";
import { applySavedVisualPerfFlags } from "@/utils/performanceTelemetry";
import { OpenRouterSettingsPanel } from "@/components/OpenRouterSettingsPanel";
import { subscribeToCredentialUpdates } from "@/utils/credentialStatus";
import { useIsElementEnabled } from "@/utils/performanceModeManager";
import { BeginnerFlowContainer } from "@/components/beginner/BeginnerFlowContainer";
import { type BeginnerTabId } from "@/components/beginner/BeginnerTabNav";
import { PerLanguageTtsPreferences } from "@/components/beginner/PerLanguageTtsPreferences";
import {
  BeginnerTtsServiceControl,
  type BeginnerTtsService,
} from "@/components/beginner/BeginnerTtsServiceControl";
import {
  getDefaultLanguage,
  setDefaultLanguage,
  subscribeDefaultLanguage,
  generateMotherTongueFromKingOfComma,
  setMotherTongueLanguage,
} from "@/utils/defaultLanguageManager";
import { setBaseLanguagePreference } from "@/lib/playback-preferences";
import { subtitleRequestQueue } from "@/utils/subtitleRequestQueue";
import {
  getSectionOrder,
  setSectionOrder as saveSectionOrder,
  getFavoriteLanguagesPreference,
  getTargetLanguagesPreference,
  setTargetLanguagesPreference,
  getBaseLanguagePreference,
  getTtsVoicesPreference,
  getTtsLanguageOrdersPreference,
  getSubtitleRequestMode,
  getTtsRatiosPreference,
  getTtsRatesPreference,
  getDefaultLanguageTtsRate,
  getLanguageTtsRatio,
  partitionTtsLanguagesByOrder,
  isLanguageSpoken,
  hasSpeakableTtsSelection,
  isTtsSpeakableLanguage,
  isSubtitleInstanceEligibleForTTS,
  shouldHighlightSentenceForTTS,
  getPrimaryTtsLang,
  setPrimaryTtsLang,
  setTtsLanguageOrderPreference,
  resolveEffectivePrimaryTtsLang,
  isLanguageEligibleForTtsWithRole,
  shouldHighlightSentenceForTtsWithRole,
  setSubtitleRequestMode as saveSubtitleRequestMode,
  setTtsRatioPreference as saveTtsRatioPreference,
  setTtsRatePreference as saveTtsRatePreference,
  subtitleRequestModeOrder,
  getAutoRetrySubtitles,
  setAutoRetrySubtitles as saveAutoRetrySubtitles,
  getRetryPacingMinSec,
  setRetryPacingMinSec as saveRetryPacingMinSec,
  getRetryPacingMaxSec,
  setRetryPacingMaxSec as saveRetryPacingMaxSec,
  getBackgroundAudioEnabled,
  setBackgroundAudioEnabled as saveBackgroundAudioEnabled,
  getLearningGoalsMaxWords,
  setLearningGoalsMaxWords as saveLearningGoalsMaxWords,
  getLearningGoalsSkipIncomplete,
  setLearningGoalsSkipIncomplete as saveLearningGoalsSkipIncomplete,
  getLearningGoalsLanguageMaxWords,
  setLearningGoalsLanguageMaxWords as saveLearningGoalsLanguageMaxWords,
  saveAllLearningGoalsLanguageMaxWords,
  getLearningGoalsLanguageSkipIncomplete,
  setLearningGoalsLanguageSkipIncomplete as saveLearningGoalsLanguageSkipIncomplete,
  saveAllLearningGoalsLanguageSkipIncomplete,
  getEffectiveLanguageMaxWords,
  getEffectiveLanguageSkipIncomplete,
  getTtsBlacklist,
  setTtsBlacklist,
  isLanguageTtsBlacklisted,
  extractLanguageCodeString,
  getTtsVolumesPreference,
  setTtsVolumePreference as saveTtsVolumePreference,
  saveAllTtsRatiosPreference,
  saveAllTtsRatesPreference,
  saveAllTtsVolumesPreference,
  getLanguageTtsVolume,
  getZeroKnowledgeInLang,
  setZeroKnowledgeInLang,
  toggleZeroKnowledgeInLang,
  getAllZeroKnowledgeInLang,
  setAllZeroKnowledgeInLang,
  getPickWordStrategy,
  setPickWordStrategy,
  getAllPerLanguagePickWordStrategies,
  setAllPerLanguagePickWordStrategies,
  getWordTranslationLanguagePreference,
  setWordTranslationLanguagePreference,
  resolveEffectiveWordTranslationLanguage,
  ZERO_KNOWLEDGE_EVENT,
  PICK_WORD_STRATEGY_EVENT,
  WORD_TRANSLATION_LANGUAGE_EVENT,
  getSectionOrderPreference,
  saveSectionOrderPreference,
  saveTtsLanguageOrdersPreference,
  getLanguageOrderPreference,
  saveLanguageOrderPreference,
  getShownLanguagesPreference,
  saveShownLanguagesPreference,
  getSpokenLanguagesPreference,
  saveSpokenLanguagesPreference,
  getTableDisplayModePreference,
  setTableDisplayModePreference,
  getCriteriaMatchActionPreference,
  setCriteriaMatchActionPreference,
  type TableDisplayMode,
  type CriteriaMatchAction,
  type SectionOrder,
  type TtsLanguageOrders,
  type SubtitleRequestMode,
  type PickWordStrategy,
} from "@/lib/playback-preferences";
import {
  pickWordFromSentence,
  getWordTranslation,
  resolveZeroKnowledgeWordTranslation,
  buildWordTranslationUtterances,
  formatWordTranslationHistoryText,
} from "@/utils/zeroKnowledgeWordManager";
import {
  initBackgroundMediaManager,
  syncMediaMetadata,
  setNativeBackgroundAudio,
  getLastMediaCommandMeta,
} from "@/utils/backgroundMediaManager";
import { ApkReleaseModal } from "@/components/ApkReleaseModal";
import { SubtitleFetchToast } from "@/components/SubtitleFetchToast";
import { VideoLibraryPanel } from "@/components/VideoLibraryPanel";
import { AttemptOrderSettings } from "@/components/AttemptOrderSettings";
import {
  type FetchAttempt,
  type SendMode,
  type ExactFetchResult,
  type SubtitleFetchStrategyConfig,
  getAttemptOrder,
  setAttemptOrder,
  getPromoteSuccessfulAttempt,
  setPromoteSuccessfulAttempt,
  getUseFetchServer,
  setUseFetchServer,
  getFetchServerUrl,
  setFetchServerUrl,
  fetchViaServer,
  promoteAttempt,
  runFetchAttemptsAsync,
  nativeExactFetchAsync,
  yieldToMainThread,
  getFetchStrategyConfig,
  DEFAULT_FETCH_STRATEGY_CONFIG,
  buildActiveAttemptOrder,
  isYouTubeTranslatedSubtitle,
} from "@/lib/subtitle-fetch-plan";
import type { VideoMetadata } from "@/types";
import {
  recordVideoWatch,
  updateVideoLibraryTitle,
  loadVideoLibrary,
} from "@/utils/videoLibraryManager";
import {
  fetchVideoMetadata,
  fetchAvailableCaptionTracks,
  cacheVideoMetadata,
  getCachedVideoMetadata,
  enrichMetadataWithPlayer,
} from "@/utils/videoMetadataManager";
import { notifySubtitleFetch } from "@/utils/subtitleNotificationManager";
import {
  buildSubtitleFetchAnnouncement,
  describeSubtitleFetchMethod,
  type SubtitleFetchMethod,
} from "@/utils/subtitleFetchAnnouncement";
import { extractSharedStartSeconds } from "@/utils/youtube";
import { getApkReleaseLinks } from "@/utils/apkUpdater";
import {
  isValidJsonSubtitleResponse,
  saveCachedRawJson3,
  getCachedRawJson3,
  removeCachedTargetSubtitles,
  clearVideoSubtitleCache,
  getCachedAiSubtitles,
  hasCachedAiSubtitles,
  getDefaultSubtitleLanguages,
  addDefaultSubtitleLanguage,
  saveDefaultSubtitleLanguages,
} from "@/utils/subtitleCache";
import { SwitchableDefaultSubtitlesBar } from "@/components/SwitchableDefaultSubtitlesBar";
import type { YouTubeApiSubtitleEntry } from "@/utils/youtubeApiSubtitleTracks";
import { resolveKingOfComma } from "@/utils/subtitlePunctuationStats";
import { LanguageRatioCompositionSelector } from "@/components/LanguageRatioCompositionSelector";
import {
  type LanguageRatioComposition,
  getStoredRatioCompositions,
  saveRatioComposition,
  updateRatioComposition,
  duplicateRatioComposition,
  deleteRatioComposition,
  getActiveRatioCompositionId,
  setActiveRatioCompositionId,
  resolveCompositionRatios,
} from "@/utils/ratioCompositionsManager";
import { recordWinnerPromotion } from "@/utils/winnerPromotionTracker";
import { isDeveloperModeEnabled, setDeveloperModeEnabled } from "@/utils/developerMode";
import {
  type AppSurfaceMode,
  resolveInitialSurfaceMode,
  saveSurfaceMode,
} from "@/utils/surfaceMode";
import {
  type DeveloperMenuMode,
  resolveInitialDeveloperMenuMode,
  saveDeveloperMenuMode,
} from "@/utils/developerMenuMode";
import { DeveloperMenuModeToggle } from "@/components/developer/DeveloperMenuModeToggle";
import { FilteredUnfoldButton } from "@/components/developer/UnfoldFilteredOptions";
import {
  STORAGE_KEYS,
  APP_VERSION,
  APP_COMMIT_ID,
  APP_VERSION_DESCRIPTION,
  ALL_RELEASES_URL,
  DEFAULT_VIDEO_ID,
  JSON3_DEMO_VIDEO_ID,
} from "@/config/appConfig";
import serverConfig from "@/config/server.json";
import { JSON3_RAW_MAP } from "../../test/fixtures/L2Ryrr6txwA/jsonStrings";

const DEMO_VIDEO = "L2Ryrr6txwA";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Parallel Subtitles" },
      {
        name: "description",
        content:
          "Align json3 subtitles into parallel sentences and hear each language spoken between video sections.",
      },
      { property: "og:title", content: "Parallel Subtitles" },
      {
        property: "og:description",
        content:
          "Align json3 subtitles into parallel sentences and hear each language spoken between video sections.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, a: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  destroy?(): void;
  stopVideo?(): void;
  getVideoData?(): { video_id?: string; title?: string };
  getDuration?(): number;
  getAvailableAudioTracks?(): unknown[];
  setAudioTrack?(trackId: string): void;
  getAudioTrack?(): unknown;
  setPlaybackRate?(rate: number): void;
  getPlaybackRate?(): number;
  loadVideoById?(videoId: string | { videoId: string; startSeconds?: number }): void;
  cueVideoById?(videoId: string | { videoId: string; startSeconds?: number }): void;
  setOption?(module: string, option: string, value: unknown): void;
  getOption?(module: string, option: string): unknown;
  getIframe?(): HTMLIFrameElement;
};
declare global {
  interface Window {
    YT?: any; // eslint-disable-line @typescript-eslint/no-explicit-any
    onYouTubeIframeAPIReady?: () => void;
    onNativeCaptionsInterceptedBase64?: (payload: string) => void;
    onNativeSharedLinkReceived?: (url: string) => void;
    __pendingSharedLink?: string;
  }
}

type SpeechProgress = { lang: string; row: number; start: number; end: number } | null;
type Theme = "light" | "dark" | "dark-blue";
import {
  type PanelId,
  PANELS,
  ACCORDION_THEMES,
  SETTINGS_ACCORDION_THEMES,
} from "@/config/accordionThemes";

let activeSpeechJobId = 0;
let speechQueueGeneration = 0;
let activeSpeechQueue: Promise<void> = Promise.resolve();
let lastSpeechSynthesisCancelAt = 0;

function cancelSpeech() {
  speechQueueGeneration++;
  cancelAlternativeTtsAudio();
  activeSpeechQueue = Promise.resolve();
  const win =
    typeof window !== "undefined"
      ? (window as Window & { _activeUtterance?: SpeechSynthesisUtterance | null })
      : undefined;
  const hadActiveUtterance = Boolean(win?._activeUtterance);
  if (win) {
    win._activeUtterance = null;
  }
  if (typeof window !== "undefined" && window.AndroidNativeShell?.stopSpeaking) {
    try {
      window.AndroidNativeShell.stopSpeaking();
    } catch (_e) {
      // Ignore Android TTS cancellation error
    }
  }
  if (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    window.speechSynthesis?.cancel &&
    (hadActiveUtterance || window.speechSynthesis.speaking || window.speechSynthesis.pending)
  ) {
    try {
      lastSpeechSynthesisCancelAt = Date.now();
      window.speechSynthesis.cancel();
    } catch (_e) {
      // Ignore speech cancellation error
    }
  }
  try {
    multiVideoPlayerRegistry.pauseAllExcept("primary");
    multiVideoPlayerRegistry.unmuteOnly("primary");
  } catch {
    // Ignore multi-player cleanup error
  }
}

const getFixturesUrl = (video: string, lang: string) => {
  if (typeof window !== "undefined") {
    try {
      const base = document.baseURI || window.location.href;
      return new URL(`fixtures/${video}/${lang}.json`, base).href;
    } catch {
      // fallback
    }
  }
  return `./fixtures/${video}/${lang}.json`;
};

async function waitForAndroidTtsReady(
  fallbackOrder: TtsFallbackOrder,
  isCancelled: () => boolean,
): Promise<boolean> {
  if (typeof window === "undefined" || !window.AndroidNativeShell?.speak) {
    return false;
  }
  const checkReady = window.AndroidNativeShell.isTtsReady;
  if (typeof checkReady !== "function") {
    return true;
  }
  try {
    if (checkReady.call(window.AndroidNativeShell)) {
      return true;
    }
  } catch {
    return true;
  }
  const maxWaitMs = fallbackOrder === "tts3_native" ? 600 : 2200;
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    if (isCancelled()) return false;
    await new Promise<void>((resolve) => setTimeout(resolve, 80));
    if (isCancelled()) return false;
    try {
      if (window.AndroidNativeShell?.isTtsReady?.()) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

async function waitForSpeechSynthesisVoices(
  maxWaitMs: number = 450,
  isCancelled?: () => boolean,
): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !window.speechSynthesis) {
    return [];
  }
  const synth = window.speechSynthesis;
  const cached = getCachedVoices<SpeechSynthesisVoice>();
  const initialVoices = synth.getVoices?.() || [];
  if (initialVoices.length > 0) {
    setCachedVoices(initialVoices);
    return initialVoices;
  }
  if (cached.length > 0) {
    return cached;
  }
  if (isCancelled?.()) return [];

  return new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
      try {
        synth.removeEventListener?.("voiceschanged", handleVoicesChanged);
      } catch {
        // ignore listener cleanup errors
      }
    };

    const finish = (list: SpeechSynthesisVoice[]) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (list.length > 0) {
        setCachedVoices(list);
      }
      resolve(list);
    };

    const checkNow = () => {
      if (isCancelled?.()) {
        finish([]);
        return;
      }
      const next = synth.getVoices?.() || [];
      if (next.length > 0) {
        finish(next);
      }
    };

    const handleVoicesChanged = () => {
      checkNow();
    };

    try {
      synth.addEventListener?.("voiceschanged", handleVoicesChanged);
    } catch {
      // ignore if addEventListener unsupported
    }
    pollTimer = setInterval(checkNow, 90);
    timeoutTimer = setTimeout(() => {
      const finalVoices = synth.getVoices?.() || [];
      finish(finalVoices.length > 0 ? finalVoices : getCachedVoices<SpeechSynthesisVoice>());
    }, maxWaitMs);
  });
}

export interface SpeakOptions {
  progressLang?: string;
  sentenceText?: string;
}

function speak(
  text: string,
  lang: string,
  rate: number,
  voiceURI: string,
  row: number,
  onProgress: (value: SpeechProgress) => void,
  volume?: number,
  options?: SpeakOptions,
): Promise<void> {
  const currentJobId = ++activeSpeechJobId;
  const currentGeneration = speechQueueGeneration;
  const enqueuedAt = Date.now();

  // Queue speech execution onto activeSpeechQueue to preserve the full duration of currently playing audio
  const queuedSpeech = activeSpeechQueue
    .catch(() => {})
    .then(async () => {
      if (currentGeneration !== speechQueueGeneration) {
        return; // Cancelled while waiting in queue
      }
      return executeSingleSpeech(
        text,
        lang,
        rate,
        voiceURI,
        row,
        onProgress,
        volume,
        currentJobId,
        currentGeneration,
        enqueuedAt,
        options,
      );
    });

  activeSpeechQueue = queuedSpeech.catch(() => {});
  return queuedSpeech;
}

function executeSingleSpeech(
  text: string,
  lang: string,
  rate: number,
  voiceURI: string,
  row: number,
  onProgress: (value: SpeechProgress) => void,
  volume?: number,
  currentJobId?: number,
  currentGeneration?: number,
  enqueuedAt: number = Date.now(),
  options?: SpeakOptions,
): Promise<void> {
  return new Promise<void>((res) => {
    void (async () => {
      if (!text) return res();
      if (currentGeneration !== undefined && currentGeneration !== speechQueueGeneration) {
        return res();
      }

      const execStartAt = Date.now();
      const queueWaitMs = Math.max(0, execStartAt - enqueuedAt);
      let speechStartAt = 0;
      let engineUsed = "unknown";
      let stallReason = "";
      let didLogStepFinish = false;

      const safeProgress = (val: SpeechProgress) => {
        if (
          (currentJobId === undefined || currentJobId === activeSpeechJobId) &&
          (currentGeneration === undefined || currentGeneration === speechQueueGeneration)
        ) {
          onProgress(val);
        }
      };

      const safeRes = () => {
        if (
          (currentJobId === undefined || currentJobId === activeSpeechJobId) &&
          (currentGeneration === undefined || currentGeneration === speechQueueGeneration)
        ) {
          res();
        }
      };

      const normalizedRate = Math.max(0.25, Math.min(2.5, rate || 1.0));
      const normalizedVolume =
        typeof volume === "number" && Number.isFinite(volume)
          ? Math.max(0, Math.min(1, volume))
          : 1.0;
      const useAltTts = typeof window !== "undefined" && getUseAlternativeTts();
      const altTtsMode = typeof window !== "undefined" ? getAlternativeTtsMode() : "fallback_only";
      const fallbackOrder =
        typeof window !== "undefined" ? getTtsFallbackOrder() : DEFAULT_TTS_FALLBACK_ORDER;
      const canFallbackToTts3 = useAltTts || fallbackOrder !== "native_only";
      const altEngine = typeof window !== "undefined" ? getAlternativeTtsEngine() : "lovable";
      // Use the native speech rate setting directly (no separate extra speed rate)
      const altSpeed = normalizedRate;
      const altProvider = typeof window !== "undefined" ? getLovableTtsProvider() : "auto";
      const isCancelled = () =>
        currentGeneration !== undefined && currentGeneration !== speechQueueGeneration;
      const resolvedProgressLang = resolveSpeechProgressLang(lang, options?.progressLang);
      const createStepSync = () =>
        createSpeechWordSyncController({
          text,
          lang,
          progressLang: resolvedProgressLang,
          sentenceText: options?.sentenceText,
          rate: normalizedRate,
          row,
          onProgress: safeProgress,
          shouldContinue: () =>
            !isCancelled() && (currentJobId === undefined || currentJobId === activeSpeechJobId),
        });

      const activeVid =
        (typeof window !== "undefined" &&
          (window as Window & { __ACTIVE_VIDEO_ID__?: string }).__ACTIVE_VIDEO_ID__) ||
        undefined;

      const markSpeechStarted = (engine: string) => {
        if (!speechStartAt) {
          speechStartAt = Date.now();
        }
        engineUsed = engine;
      };

      const finalizeStepTelemetry = (outcome: string, reason?: string) => {
        if (didLogStepFinish) return;
        didLogStepFinish = true;
        const finishedAt = Date.now();
        const totalMs = Math.max(0, finishedAt - enqueuedAt);
        const execMs = Math.max(0, finishedAt - execStartAt);
        const altMeta = getLastAlternativeTtsAttemptMeta();
        const altSynthOrAudioDelayMs =
          altMeta && altMeta.timestamp >= execStartAt ? altMeta.totalPreSpeechDelayMs : 0;
        const startDelayMs =
          speechStartAt > 0
            ? Math.max(0, speechStartAt - enqueuedAt)
            : queueWaitMs + altSynthOrAudioDelayMs;
        const expectedSpeakMs = Math.max(1200, (text.length / 4) * (1000 / normalizedRate) + 1200);
        const overheadMs = totalMs - Math.round(expectedSpeakMs);
        const effectiveReason = reason || stallReason || undefined;

        const details = {
          videoId: activeVid,
          rowIndex: row,
          lang,
          engineUsed,
          outcome,
          queueWaitMs,
          startDelayMs,
          execMs,
          totalMs,
          expectedSpeakMs: Math.round(expectedSpeakMs),
          overheadMs,
          stallReason: effectiveReason,
          fallbackOrder,
          useAltTts,
          altTtsMode,
          provider: altProvider,
          rate: normalizedRate,
          textLength: text.length,
          textPreview: text.slice(0, 60),
        };
        logTTS("TTS_STEP_FINISHED", details);

        const hasUnjustifiedDelay =
          !isCancelled() &&
          (startDelayMs > TTS_UNJUSTIFIED_DELAY_THRESHOLD_MS ||
            overheadMs > 2500 ||
            Boolean(effectiveReason));
        if (hasUnjustifiedDelay) {
          logWarn("TTS-Play", "TTS_UNJUSTIFIED_DELAY", details);
          logStateMachineAction("TTS_UNJUSTIFIED_DELAY", details);
        }
      };

      logTTS("TTS_STEP_STARTED", {
        videoId: activeVid,
        rowIndex: row,
        lang,
        queueWaitMs,
        fallbackOrder,
        useAltTts,
        altTtsMode,
        provider: altProvider,
        rate: normalizedRate,
        isAndroidShell: Boolean(typeof window !== "undefined" && window.AndroidNativeShell?.speak),
        textLength: text.length,
        textPreview: text.slice(0, 60),
      });

      // 1. If alternative TTS service is enabled as preferred / always, speak using configured fallback sequence
      if (useAltTts && altTtsMode === "always") {
        markTtsServiceSessionActive(true);
        const speakAndroidNativeStep = async (): Promise<boolean> => {
          if (typeof window === "undefined" || !window.AndroidNativeShell?.speak) {
            return false;
          }
          if (isCancelled()) return false;
          const isReady = await waitForAndroidTtsReady(fallbackOrder, isCancelled);
          if (isCancelled()) return false;
          if (!isReady) {
            stallReason = "android-native-not-ready";
            return false;
          }
          const utteranceId = `row-${row}-${lang}-${Date.now()}`;
          let handled = false;
          try {
            handled = window.AndroidNativeShell.speak(text, lang, normalizedRate, utteranceId);
            if (
              !handled &&
              typeof window.AndroidNativeShell.isTtsReady !== "function" &&
              fallbackOrder !== "tts3_native" &&
              !isCancelled()
            ) {
              await new Promise<void>((r) => setTimeout(r, 180));
              if (!isCancelled()) {
                handled = window.AndroidNativeShell.speak(text, lang, normalizedRate, utteranceId);
              }
            }
          } catch (e) {
            stallReason = e instanceof Error ? e.message : "android-bridge-exception";
            return false;
          }
          if (!handled) {
            stallReason = "android-native-not-ready";
            return false;
          }
          return new Promise<boolean>((resolveNative) => {
            const nativeSync = createStepSync();
            try {
              engineUsed = "android-native";
              let settled = false;
              let nativeStarted = false;
              let timer: ReturnType<typeof setTimeout> | null = null;
              let nativeStartWatchdog: ReturnType<typeof setTimeout> | null = null;
              const prevStart = window.onNativeTTSStart;
              const prevDone = window.onNativeTTSDone;
              const prevBoundary = window.onNativeTTSBoundary;
              const prevErr = window.onNativeTTSError;
              const restoreNativeHandlers = () => {
                if (window.onNativeTTSStart === handleNativeStart) {
                  window.onNativeTTSStart = prevStart;
                }
                if (window.onNativeTTSDone === wrappedDone) {
                  window.onNativeTTSDone = prevDone;
                }
                if (window.onNativeTTSBoundary === handleNativeBoundary) {
                  window.onNativeTTSBoundary = prevBoundary;
                }
                if (window.onNativeTTSError === handleNativeErr) {
                  window.onNativeTTSError = prevErr;
                }
              };
              const finishNative = (ok: boolean, reason?: string) => {
                if (settled) return;
                settled = true;
                nativeSync.stop();
                if (timer) clearTimeout(timer);
                if (nativeStartWatchdog) clearTimeout(nativeStartWatchdog);
                restoreNativeHandlers();
                if (reason && !stallReason) stallReason = reason;
                resolveNative(ok);
              };
              const handleNativeStart = (uid: string) => {
                if (uid === utteranceId) {
                  nativeStarted = true;
                  if (nativeStartWatchdog) {
                    clearTimeout(nativeStartWatchdog);
                    nativeStartWatchdog = null;
                  }
                  markSpeechStarted("android-native");
                  nativeSync.onStart();
                } else if (prevStart) {
                  prevStart(uid);
                }
              };
              const handleNativeBoundary = (uid: string, charIndex: number, endIndex?: number) => {
                if (uid === utteranceId) {
                  nativeStarted = true;
                  if (nativeStartWatchdog) {
                    clearTimeout(nativeStartWatchdog);
                    nativeStartWatchdog = null;
                  }
                  markSpeechStarted("android-native");
                  nativeSync.onBoundary(charIndex, { endIndex });
                } else if (prevBoundary) {
                  prevBoundary(uid, charIndex, endIndex);
                }
              };
              const handleNativeDone = (uid: string) => {
                if (uid === utteranceId) {
                  finishNative(true);
                } else if (prevDone) {
                  prevDone(uid);
                }
              };
              const handleNativeErr = (uid: string, err?: string) => {
                if (uid === utteranceId) {
                  finishNative(false, err || "android-native-error");
                } else if (prevErr) {
                  prevErr(uid, err);
                }
              };
              window.onNativeTTSStart = handleNativeStart;
              const wrappedDone = (window.onNativeTTSDone = (uid: string) => handleNativeDone(uid));
              window.onNativeTTSBoundary = handleNativeBoundary;
              window.onNativeTTSError = handleNativeErr;
              if (canFallbackToTts3) {
                nativeStartWatchdog = setTimeout(() => {
                  if (settled || nativeStarted) return;
                  if (isCancelled()) {
                    finishNative(false, "cancelled");
                    return;
                  }
                  logWarn(
                    "TTS-Play",
                    "Android native TTS did not start within 1800ms, falling back",
                    {
                      videoId: activeVid,
                      rowIndex: row,
                      lang,
                      utteranceId,
                    },
                  );
                  try {
                    window.AndroidNativeShell?.stopSpeaking?.();
                  } catch {
                    // ignore stop error
                  }
                  finishNative(false, "android-native-start-timeout");
                }, 1800);
              }
              const estDurationMs = Math.max(
                16000,
                (text.length / 3) * (1000 / (normalizedRate || 0.5)) + 8000,
              );
              timer = setTimeout(
                () =>
                  finishNative(
                    nativeStarted,
                    !nativeStarted ? "android-never-started" : "android-done-timeout",
                  ),
                estDurationMs,
              );
            } catch (e) {
              stallReason = e instanceof Error ? e.message : "android-bridge-exception";
              resolveNative(false);
            }
          });
        };
        const altSync = createStepSync();
        try {
          const outcome = await executeTtsFallbackSequence(
            text,
            lang,
            altSpeed,
            fallbackOrder,
            (pct) => {
              markSpeechStarted("alternative-tts");
              altSync.onPercentProgress(pct);
            },
            {
              tts3Provider: altProvider,
              isAnonymous: typeof window !== "undefined" ? getAlternativeTtsAnonymousMode() : false,
              volume: normalizedVolume,
              onNativeSpeak:
                typeof window !== "undefined" && window.AndroidNativeShell?.speak
                  ? speakAndroidNativeStep
                  : undefined,
              onNativeStart: () => {
                markSpeechStarted("webspeech");
                altSync.onStart();
              },
              onNativeBoundary: (charIndex, charLength) => {
                markSpeechStarted("webspeech");
                altSync.onBoundary(charIndex, { charLength });
              },
            },
          );
          if (outcome !== "none" || isCancelled()) {
            altSync.stop();
            engineUsed =
              outcome === "tts3"
                ? "alternative-tts"
                : engineUsed === "android-native"
                  ? "android-native"
                  : outcome;
            finalizeStepTelemetry(isCancelled() ? "cancelled" : `alt-always-${outcome}`);
            safeProgress(null);
            return res();
          }
        } catch (err) {
          console.warn("Alternative TTS sequence error, continuing to Web Speech:", err);
        } finally {
          altSync.stop();
        }
      }

      const cached = getCachedVoices<SpeechSynthesisVoice>();
      const systemVoices =
        typeof window !== "undefined" && "speechSynthesis" in window
          ? window.speechSynthesis.getVoices?.() || []
          : [];
      let voices = cached.length > 0 ? cached : systemVoices;
      if (systemVoices.length > 0 && cached.length === 0) {
        setCachedVoices(systemVoices);
        voices = systemVoices;
      }

      let rawChosenVoice =
        voiceURI && voices.length > 0 ? findVoiceByUriOrName(voices, voiceURI) : undefined;
      let chosenVoice =
        rawChosenVoice && matchesLanguageCode(rawChosenVoice.lang, lang)
          ? rawChosenVoice
          : undefined;

      if (typeof window !== "undefined" && window.AndroidNativeShell?.speak) {
        try {
          const isReady = await waitForAndroidTtsReady(fallbackOrder, isCancelled);
          if (isCancelled()) {
            finalizeStepTelemetry("cancelled");
            safeProgress(null);
            return res();
          }
          const utteranceId = `row-${row}-${lang}-${Date.now()}`;
          let handled = isReady
            ? window.AndroidNativeShell.speak(text, lang, normalizedRate, utteranceId)
            : false;
          if (
            !handled &&
            isReady &&
            typeof window.AndroidNativeShell.isTtsReady !== "function" &&
            fallbackOrder !== "tts3_native" &&
            !isCancelled()
          ) {
            await new Promise<void>((r) => setTimeout(r, 180));
            if (!isCancelled()) {
              handled = window.AndroidNativeShell.speak(text, lang, normalizedRate, utteranceId);
            }
          }
          if (handled) {
            engineUsed = "android-native";
            const nativeSync = createStepSync();
            let fallbackAudioSync: ReturnType<typeof createStepSync> | null = null;
            let resolved = false;
            let nativeStarted = false;
            let timer: ReturnType<typeof setTimeout> | null = null;
            let nativeStartWatchdog: ReturnType<typeof setTimeout> | null = null;
            const prevStart = window.onNativeTTSStart;
            const prevDone = window.onNativeTTSDone;
            const prevBoundary = window.onNativeTTSBoundary;
            const prevErr = window.onNativeTTSError;
            const restoreNativeHandlers = () => {
              if (window.onNativeTTSStart === handleNativeStart) {
                window.onNativeTTSStart = prevStart;
              }
              if (window.onNativeTTSDone === wrappedDone) {
                window.onNativeTTSDone = prevDone;
              }
              if (window.onNativeTTSBoundary === handleNativeBoundary) {
                window.onNativeTTSBoundary = prevBoundary;
              }
              if (window.onNativeTTSError === handleNativeErr) {
                window.onNativeTTSError = prevErr;
              }
            };
            const finish = (outcome: string = "completed", reason?: string) => {
              if (resolved) return;
              resolved = true;
              nativeSync.stop();
              fallbackAudioSync?.stop();
              if (timer) clearTimeout(timer);
              if (nativeStartWatchdog) clearTimeout(nativeStartWatchdog);
              restoreNativeHandlers();
              finalizeStepTelemetry(outcome, reason);
              safeProgress(null);
              res();
            };
            const handleNativeStart = (uid: string) => {
              if (uid === utteranceId) {
                nativeStarted = true;
                if (nativeStartWatchdog) {
                  clearTimeout(nativeStartWatchdog);
                  nativeStartWatchdog = null;
                }
                markSpeechStarted("android-native");
                nativeSync.onStart();
              } else if (prevStart) {
                prevStart(uid);
              }
            };
            const handleNativeBoundary = (uid: string, charIndex: number, endIndex?: number) => {
              if (uid === utteranceId) {
                nativeStarted = true;
                if (nativeStartWatchdog) {
                  clearTimeout(nativeStartWatchdog);
                  nativeStartWatchdog = null;
                }
                markSpeechStarted("android-native");
                nativeSync.onBoundary(charIndex, { endIndex });
              } else if (prevBoundary) {
                prevBoundary(uid, charIndex, endIndex);
              }
            };
            const handleNativeDone = (uid: string) => {
              if (uid === utteranceId) {
                finish(isCancelled() ? "cancelled" : "completed");
              } else if (prevDone) {
                prevDone(uid);
              }
            };
            const handleNativeErr = (uid: string, err?: string) => {
              if (uid === utteranceId) {
                nativeSync.stop();
                console.warn("Android native TTS error, falling back to Google TTS audio:", err);
                stallReason = err || "android-native-error";
                if (!canFallbackToTts3) {
                  finish("android-error-no-audio", stallReason);
                  return;
                }
                void (async () => {
                  fallbackAudioSync = createStepSync();
                  try {
                    const played = await playAlternativeTtsAudio(
                      text,
                      lang,
                      altSpeed,
                      (pct) => {
                        markSpeechStarted("alternative-tts");
                        fallbackAudioSync?.onPercentProgress(pct);
                      },
                      altEngine,
                      {
                        provider: altProvider || "auto",
                        speed: altSpeed,
                        volume: normalizedVolume,
                        skipInternalWebSpeechFallback: true,
                        auditSource: "playback",
                      },
                    );
                    if (played) {
                      markTtsServiceSessionActive(true);
                    }
                    finish(
                      played ? "android-error-alt-fallback" : "android-error-no-audio",
                      stallReason,
                    );
                  } catch (fallbackErr) {
                    console.warn("Fallback to Google TTS failed after Android error:", fallbackErr);
                    finish("android-error-fallback-exception", stallReason);
                  } finally {
                    fallbackAudioSync?.stop();
                  }
                })();
              } else if (prevErr) {
                prevErr(uid, err);
              }
            };
            window.onNativeTTSStart = handleNativeStart;
            const wrappedDone = (window.onNativeTTSDone = (uid: string) => handleNativeDone(uid));
            window.onNativeTTSBoundary = handleNativeBoundary;
            window.onNativeTTSError = handleNativeErr;
            if (canFallbackToTts3) {
              nativeStartWatchdog = setTimeout(() => {
                if (resolved || nativeStarted || isCancelled()) return;
                nativeSync.stop();
                stallReason = "android-native-start-timeout";
                logWarn(
                  "TTS-Play",
                  "Android native TTS did not start within 1800ms, falling back",
                  {
                    videoId: activeVid,
                    rowIndex: row,
                    lang,
                    utteranceId,
                  },
                );
                try {
                  window.AndroidNativeShell?.stopSpeaking?.();
                } catch {
                  // ignore stop error
                }
                void (async () => {
                  fallbackAudioSync = createStepSync();
                  try {
                    const played = await playAlternativeTtsAudio(
                      text,
                      lang,
                      altSpeed,
                      (pct) => {
                        markSpeechStarted("alternative-tts");
                        fallbackAudioSync?.onPercentProgress(pct);
                      },
                      altEngine,
                      {
                        provider: altProvider || "auto",
                        speed: altSpeed,
                        volume: normalizedVolume,
                        skipInternalWebSpeechFallback: true,
                        auditSource: "playback",
                      },
                    );
                    if (played) {
                      markTtsServiceSessionActive(true);
                    }
                    finish(
                      played ? "android-stall-alt-fallback" : "android-stall-no-audio",
                      stallReason,
                    );
                  } catch {
                    finish("android-stall-fallback-exception", stallReason);
                  } finally {
                    fallbackAudioSync?.stop();
                  }
                })();
              }, 1800);
            }
            const estDurationMs = Math.max(
              16000,
              (text.length / 3) * (1000 / (normalizedRate || 0.5)) + 8000,
            );
            timer = setTimeout(
              () =>
                finish(
                  "android-est-duration-timeout",
                  !nativeStarted ? "android-never-started" : "android-done-timeout",
                ),
              estDurationMs,
            );
            return;
          } else {
            stallReason = "android-native-not-ready";
            console.warn(
              "Android native TTS unhandled/not ready, falling back to Google TTS audio",
            );
            if (canFallbackToTts3 && !isCancelled()) {
              const notReadySync = createStepSync();
              try {
                const played = await playAlternativeTtsAudio(
                  text,
                  lang,
                  altSpeed,
                  (pct) => {
                    markSpeechStarted("alternative-tts");
                    notReadySync.onPercentProgress(pct);
                  },
                  altEngine,
                  {
                    provider: altProvider || "auto",
                    speed: altSpeed,
                    volume: normalizedVolume,
                    skipInternalWebSpeechFallback: true,
                    auditSource: "playback",
                  },
                );
                if (played) {
                  markTtsServiceSessionActive(true);
                }
                if (played || isCancelled()) {
                  notReadySync.stop();
                  engineUsed = played ? "alternative-tts" : "none";
                  finalizeStepTelemetry(
                    isCancelled() ? "cancelled" : "android-not-ready-alt-fallback",
                    stallReason,
                  );
                  safeProgress(null);
                  return res();
                }
              } catch (fallbackErr) {
                console.warn("Direct Google TTS fallback failed:", fallbackErr);
              } finally {
                notReadySync.stop();
              }
            }
          }
        } catch (e) {
          stallReason = e instanceof Error ? e.message : "android-bridge-exception";
          console.warn("Android native TTS bridge failed, falling back to Web Speech", e);
        }
      }

      let altFallbackAttempted = false;
      const fallbackToAlternative = async (reason?: string): Promise<boolean> => {
        if (isCancelled() || altFallbackAttempted) return false;
        altFallbackAttempted = true;
        if (reason) stallReason = reason;
        if (canFallbackToTts3) {
          const fbSync = createStepSync();
          try {
            const played = await playAlternativeTtsAudio(
              text,
              lang,
              altSpeed,
              (pct) => {
                markSpeechStarted("alternative-tts");
                fbSync.onPercentProgress(pct);
              },
              altEngine,
              {
                provider: altProvider || "auto",
                speed: altSpeed,
                volume: normalizedVolume,
                skipInternalWebSpeechFallback: true,
                auditSource: "playback",
              },
            );
            if (played) {
              fbSync.stop();
              markTtsServiceSessionActive(true);
              engineUsed = "alternative-tts";
              finalizeStepTelemetry("alternative-tts-fallback", stallReason || undefined);
              safeProgress(null);
              res();
              return true;
            }
          } catch (altErr) {
            console.warn("Alternative TTS fallback error:", altErr);
          } finally {
            fbSync.stop();
          }
        }
        return false;
      };

      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        !window.speechSynthesis
      ) {
        if (await fallbackToAlternative("no-speech-synthesis")) return;
        finalizeStepTelemetry("no-tts-engine", "no-speech-synthesis");
        safeProgress(null);
        return res();
      }

      if (voices.length === 0) {
        const loadedVoices = await waitForSpeechSynthesisVoices(450, isCancelled);
        if (isCancelled()) {
          finalizeStepTelemetry("cancelled");
          safeProgress(null);
          return res();
        }
        if (loadedVoices.length > 0) {
          voices = loadedVoices;
          rawChosenVoice = voiceURI ? findVoiceByUriOrName(voices, voiceURI) : undefined;
          chosenVoice =
            rawChosenVoice && matchesLanguageCode(rawChosenVoice.lang, lang)
              ? rawChosenVoice
              : undefined;
        }
      }

      // When the browser has 0 local voices (e.g. headless Chromium / devices without voice packs)
      // and TTS3 fallback is allowed, prefer TTS3 audio directly instead of failing native speak first.
      if (voices.length === 0 && canFallbackToTts3 && fallbackOrder === "tts3_native") {
        if (await fallbackToAlternative()) return;
        if (isCancelled()) {
          finalizeStepTelemetry("cancelled");
          safeProgress(null);
          return res();
        }
      }

      // When the browser has voices for other languages (e.g. only en-US) but none matching the target language,
      // prefer TTS3 directly under tts3_native rather than stalling silently in Web Speech.
      const hasMatchedLanguageVoice = Boolean(
        chosenVoice || voices.find((x) => matchesLanguageCode(x.lang, lang)),
      );
      if (!hasMatchedLanguageVoice && canFallbackToTts3 && fallbackOrder === "tts3_native") {
        if (await fallbackToAlternative()) return;
        if (isCancelled()) {
          finalizeStepTelemetry("cancelled");
          safeProgress(null);
          return res();
        }
      }

      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        let hasStarted = false;
        let cancelRaceRetried = false;
        let resolved = false;
        let pendingGraceUsed = false;
        let safetyTimer: ReturnType<typeof setTimeout> | null = null;
        let startWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
        let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
        let webSync = createStepSync();

        const clearStartWatchdog = () => {
          if (startWatchdogTimer) {
            clearTimeout(startWatchdogTimer);
            startWatchdogTimer = null;
          }
        };

        const armStartWatchdog = (overrideMs?: number) => {
          clearStartWatchdog();
          if (!canFallbackToTts3) return;
          const watchdogMs = overrideMs ?? (fallbackOrder === "tts3_native" ? 1200 : 1800);
          startWatchdogTimer = setTimeout(() => {
            if (typeof window !== "undefined" && "speechSynthesis" in window) {
              if (window.speechSynthesis?.speaking) {
                hasStarted = true;
                markSpeechStarted("webspeech");
                webSync.onStart();
                return;
              }
              if (
                window.speechSynthesis?.pending &&
                !pendingGraceUsed &&
                fallbackOrder !== "tts3_native" &&
                !hasStarted &&
                !resolved &&
                !isCancelled()
              ) {
                pendingGraceUsed = true;
                armStartWatchdog(1400);
                return;
              }
            }
            if (!hasStarted && !resolved && !isCancelled()) {
              void done(true, "native-start-timeout");
            }
          }, watchdogMs);
        };

        const createSpeechUtterance = () => {
          const utterance = new SpeechSynthesisUtterance(text);
          const utteranceQueuedAt = Date.now();
          utterance.rate = normalizedRate;
          utterance.volume = normalizedVolume;

          const matchedVoice =
            chosenVoice ??
            voices.find(
              (x) =>
                (x.voiceURI === voiceURI || x.name === voiceURI) &&
                matchesLanguageCode(x.lang, lang),
            ) ??
            voices.find((x) => matchesLanguageCode(x.lang, lang));

          if (matchedVoice && matchesLanguageCode(matchedVoice.lang, lang)) {
            utterance.voice = matchedVoice;
            utterance.lang = matchedVoice.lang || lang;
          } else {
            utterance.lang = lang;
          }

          utterance.onstart = () => {
            hasStarted = true;
            markSpeechStarted("webspeech");
            clearStartWatchdog();
            webSync.onStart();
          };
          utterance.onboundary = (event) => {
            hasStarted = true;
            markSpeechStarted("webspeech");
            clearStartWatchdog();
            if (event.name && event.name !== "word") return;
            webSync.onBoundary(event.charIndex, { charLength: event.charLength });
          };
          utterance.onend = () => {
            webSync.stop();
            const spokeDurationMs = Date.now() - utteranceQueuedAt;
            if (
              !hasStarted &&
              !matchedVoice &&
              spokeDurationMs < 250 &&
              canFallbackToTts3 &&
              !isCancelled()
            ) {
              void done(true, "native-ended-without-starting");
              return;
            }
            void done(false);
          };
          utterance.onerror = (event) => {
            // When playback is paused or speech is cancelled intentionally (e.g. window.speechSynthesis.cancel()),
            // the browser standardly fires onerror with 'interrupted' or 'canceled'.
            // Treat intentional interruption as normal completion without logging an error or triggering alternative fallback.
            if (event.error === "interrupted" || event.error === "canceled") {
              if (!isCancelled() && !hasStarted && !cancelRaceRetried) {
                cancelRaceRetried = true;
                setTimeout(() => {
                  if (resolved || isCancelled()) {
                    void done(false);
                    return;
                  }
                  try {
                    if (window.speechSynthesis.paused) {
                      window.speechSynthesis.resume();
                    }
                    webSync.stop();
                    webSync = createStepSync();
                    const retryUtterance = createSpeechUtterance();
                    activeUtteranceRef = retryUtterance;
                    (
                      window as Window & { _activeUtterance?: SpeechSynthesisUtterance | null }
                    )._activeUtterance = retryUtterance;
                    armStartWatchdog();
                    window.speechSynthesis.speak(retryUtterance);
                  } catch {
                    void done(true, event.error);
                  }
                }, 160);
                return;
              }
              if (!isCancelled() && !hasStarted && canFallbackToTts3) {
                void done(true, event.error);
                return;
              }
              void done(false);
              return;
            }
            void done(true, event.error);
          };

          return utterance;
        };

        const done = async (isError?: boolean, errorDetail?: string) => {
          if (resolved) return;
          resolved = true;
          webSync.stop();
          clearStartWatchdog();
          if (safetyTimer) {
            clearTimeout(safetyTimer);
            safetyTimer = null;
          }
          if (typeof window !== "undefined") {
            const win = window as Window & { _activeUtterance?: SpeechSynthesisUtterance | null };
            if (!activeUtteranceRef || win._activeUtterance === activeUtteranceRef) {
              win._activeUtterance = null;
            }
            if (
              isError &&
              !isCancelled() &&
              "speechSynthesis" in window &&
              (window.speechSynthesis.speaking || window.speechSynthesis.pending)
            ) {
              try {
                lastSpeechSynthesisCancelAt = Date.now();
                window.speechSynthesis.cancel();
              } catch {
                // ignore cancel error
              }
            }
          }
          if (isError && !isCancelled()) {
            const recovered = await fallbackToAlternative(errorDetail || "native-error");
            if (recovered) {
              return;
            }
            if (!isCancelled()) {
              logError("State Machine", "Native speech synthesis failed", {
                videoId: activeVid,
                lang,
                row,
                error: errorDetail || "synthesis-failed",
              });
            }
          }
          if (engineUsed === "unknown") {
            engineUsed = "webspeech";
          }
          finalizeStepTelemetry(
            isCancelled() ? "cancelled" : isError ? "failed" : "completed",
            errorDetail,
          );
          safeProgress(null);
          res();
        };

        const timeoutMs = Math.max(
          16000,
          (text.length / 3) * (1000 / (normalizedRate || 0.5)) + 8000,
        );
        safetyTimer = setTimeout(
          () => done(!hasStarted && canFallbackToTts3, !hasStarted ? "native-timeout" : undefined),
          timeoutMs,
        );
        const elapsedSinceCancel = Date.now() - lastSpeechSynthesisCancelAt;
        if (elapsedSinceCancel < 160) {
          await new Promise<void>((waitResolve) =>
            setTimeout(waitResolve, 160 - elapsedSinceCancel),
          );
          if (isCancelled()) {
            finalizeStepTelemetry("cancelled");
            safeProgress(null);
            return res();
          }
        }
        const u = createSpeechUtterance();
        activeUtteranceRef = u;
        if (typeof window !== "undefined") {
          (
            window as Window & { _activeUtterance?: SpeechSynthesisUtterance | null }
          )._activeUtterance = u;
        }
        armStartWatchdog();
        window.speechSynthesis.speak(u);
      } catch (e) {
        console.warn("Speech synthesis error:", e);
        if (!isCancelled()) {
          if (await fallbackToAlternative(e instanceof Error ? e.message : String(e))) return;
          if (!isCancelled()) {
            logError("State Machine", "Speech synthesis setup failed", {
              videoId: activeVid,
              lang,
              row,
              error: e instanceof Error ? e.message : String(e),
            });
          }
        }
        finalizeStepTelemetry("setup-failed", e instanceof Error ? e.message : String(e));
        safeProgress(null);
        res();
      }
    })();
  });
}

function canonicalizeLangCode(code: string): string {
  const normalized = (code || "").trim().toLowerCase();
  if (!normalized) return "";
  const fromLangs = LANGS.find((l) => l.code.toLowerCase() === normalized);
  if (fromLangs) return fromLangs.code;
  const fromCatalog = SUPPORTED_LANGUAGES_CATALOG.find((l) => l.code.toLowerCase() === normalized);
  if (fromCatalog) return fromCatalog.code;
  return (code || "").trim();
}

function getLanguageMeta(code: string): { code: string; name: string; tts: string } {
  const normalized = (code || "").trim().toLowerCase();
  const fromLangs = LANGS.find((l) => l.code.toLowerCase() === normalized);
  if (fromLangs) return fromLangs;
  const fromCatalog = SUPPORTED_LANGUAGES_CATALOG.find((l) => l.code.toLowerCase() === normalized);
  if (fromCatalog) {
    const tts = fromCatalog.code.includes("-")
      ? fromCatalog.code
      : `${fromCatalog.code}-${fromCatalog.code.toUpperCase()}`;
    return { code: fromCatalog.code, name: fromCatalog.name, tts };
  }
  try {
    if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      const displayNames = new Intl.DisplayNames(["en"], { type: "language" });
      const resolved = displayNames.of(code);
      if (resolved && resolved.trim().toLowerCase() !== normalized) {
        const tts = code.includes("-") ? code : `${code}-${code.toUpperCase()}`;
        return { code, name: resolved, tts };
      }
    }
  } catch {
    // fallback
  }
  return { code, name: code.toUpperCase(), tts: code };
}

const addYouTubeTranslatedLanguage = (
  code: string,
  setList: React.Dispatch<React.SetStateAction<string[]>>,
  url?: string,
) => {
  if (!code) return;
  if (url && !isYouTubeTranslatedSubtitle(url, code)) return;
  setList((prev) => (prev.includes(code) ? prev : [...prev, code]));
};

function areMemoDepsEqual(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

const MemoBlock = memo(
  ({ children }: { deps: readonly unknown[]; children: () => React.ReactNode }) => {
    return <>{children()}</>;
  },
  (prev, next) => areMemoDepsEqual(prev.deps, next.deps),
);

function NetworkRequestCountBadge() {
  const networkRequests = useNetworkRequests();
  return (
    <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] font-mono font-bold">
      {networkRequests.length}
    </span>
  );
}

function Index() {
  const [appSurfaceMode, setAppSurfaceMode] = useState<AppSurfaceMode>(() =>
    resolveInitialSurfaceMode(typeof window !== "undefined" ? window.location.search : ""),
  );
  const [developerMenuMode, setDeveloperMenuMode] = useState<DeveloperMenuMode>(() =>
    resolveInitialDeveloperMenuMode(typeof window !== "undefined" ? window.location.search : ""),
  );
  const isFilteredDevMenus = developerMenuMode === "filtered";
  const [devFilteredHeaderExpanded, setDevFilteredHeaderExpanded] = useState(false);
  const [devFilteredSettingsExpanded, setDevFilteredSettingsExpanded] = useState(false);
  const [debugMode, setDebugModeState] = useState<boolean>(() => {
    return isDeveloperModeEnabled(typeof window !== "undefined" ? window.location.search : "");
  });
  const isDeveloperMode = debugMode;
  const [isAndroid, setIsAndroid] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      Boolean(nativeShell()) ||
      new URLSearchParams(window.location.search).get("android") === "true"
    );
  });
  const isAndroidRef = useRef(isAndroid);
  isAndroidRef.current = isAndroid;

  const networkInspectorEnabled = useIsElementEnabled("network_inspector");
  const stateMachineLogsEnabled = useIsElementEnabled("state_machine_logs");
  const floatingPauseEnabled = useIsElementEnabled("floating_pause_button");
  const timingLabEnabled = useIsElementEnabled("timing_lab");
  const multiVideoSwiperEnabled = useIsElementEnabled("multi_video_swiper");
  const criticalCaptionsAlertEnabled = useIsElementEnabled("critical_captions_alert");

  const [workflowMode, setWorkflowMode] = useState<"beginner" | "expert">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get("mode");
      if (urlMode === "beginner") return "beginner";
      if (urlMode === "expert" || urlMode === "advanced") return "expert";

      if (isDeveloperModeEnabled(window.location.search)) return "expert";
      try {
        const saved = localStorage.getItem("app_workflow_mode");
        if (saved === "expert") {
          return "expert";
        }
      } catch {
        // ignore
      }
    }
    // Beginner mode is quarantined: default to Advanced Studio (expert)
    return "expert";
  });

  const [expandedPrefsHelp, setExpandedPrefsHelp] = useState<Record<string, boolean>>({});

  const [showQuickLoader, setShowQuickLoader] = useState<boolean>(() => getQuickLoaderSetting());
  const [showVersionDetails] = useState<boolean>(() => getVersionDetailsSetting());

  const handleToggleQuickLoader = useCallback(() => {
    setShowQuickLoader((prev) => {
      const next = !prev;
      setQuickLoaderSetting(next);
      return next;
    });
  }, []);

  const handleWorkflowModeChange = (mode: "beginner" | "expert", remember = true) => {
    setWorkflowMode(mode);
    if (typeof window !== "undefined") {
      try {
        if (remember) {
          localStorage.setItem("app_workflow_mode", mode);
        }
      } catch {
        // ignore
      }
    }
  };

  const handleSurfaceModeChange = useCallback((nextMode: AppSurfaceMode) => {
    setAppSurfaceMode(nextMode);
    saveSurfaceMode(nextMode);
  }, []);

  const handleDeveloperMenuModeChange = useCallback((nextMode: DeveloperMenuMode) => {
    setDeveloperMenuMode(nextMode);
    saveDeveloperMenuMode(nextMode);
    if (nextMode === "filtered") {
      setDevFilteredHeaderExpanded(false);
      setDevFilteredSettingsExpanded(false);
    }
  }, []);

  const [videoId, setVideoId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const target =
        params.get("v") ||
        params.get("url") ||
        (window as Window & { __pendingSharedLink?: string }).__pendingSharedLink;
      if (target) {
        const id = parseVideoId(target);
        if (id) return id;
      }
      // Requirement 1.2: Video ID is extracted from subtitles URL if present
      const subUrlParam = params.get("subtitles_url") || params.get("sub_url");
      if (subUrlParam) {
        const idFromSub = extractVideoIdFromSubtitlesUrl(subUrlParam);
        if (idFromSub) return idFromSub;
      }
      const isAndroidEnv = Boolean(nativeShell()) || params.get("android") === "true";
      if (isAndroidEnv) {
        return DEFAULT_VIDEO_ID;
      }
    }
    return DEMO_VIDEO;
  });
  const videoIdRef = useRef(videoId);
  videoIdRef.current = videoId;
  const [activeTopTab, setActiveTopTab] = useState<"viewer" | "playground" | "ai-punctuation">(
    "viewer",
  );
  const activeTopTabRef = useRef(activeTopTab);
  activeTopTabRef.current = activeTopTab;

  const [detectedPlaygroundTracks, setDetectedPlaygroundTracks] = useState<
    Record<string, DetectedSubtitleTrack>
  >({});
  const [defaultSubtitleLanguages, setDefaultSubtitleLanguages] = useState<string[]>(() =>
    getDefaultSubtitleLanguages(videoId || DEFAULT_VIDEO_ID),
  );

  const [videoInput, setVideoInput] = useState("");
  const [captionStatus, setCaptionStatus] = useState("");
  const [observedUrl, setObservedUrl] = useState("");
  const [defaultCaptionsLoaded, setDefaultCaptionsLoaded] = useState(false);
  const [tracks, setTracks] = useState<Record<string, Json3> | null>(null);
  const tracksRef = useRef<Record<string, Json3> | null>(tracks);
  tracksRef.current = tracks;
  const observedUrlRef = useRef(observedUrl);
  observedUrlRef.current = observedUrl;
  const [youtubeTranslatedLanguages, setYoutubeTranslatedLanguages] = useState<string[]>([]);
  const [isSubtitlesPending, startSubtitlesTransition] = useTransition();
  const inFlightSubtitlesFetchesRef = useRef(0);
  const [isFetchingSubtitles, setIsFetchingSubtitles] = useState(false);
  const [queueIsExecuting, setQueueIsExecuting] = useState(
    () => subtitleRequestQueue.getState().isExecuting,
  );
  useEffect(() => {
    return subtitleRequestQueue.subscribe((qs) => {
      setQueueIsExecuting(qs.isExecuting);
    });
  }, []);
  const [strategy, setStrategy] = useState<Strategy>("sentence");
  const [selectedCriteria, setSelectedCriteria] = useState<CriteriaId[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.PARSER_CRITERIA_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.filter((id): id is CriteriaId =>
              PARSER_CRITERIA.some((criterion) => criterion.id === id),
            );
          }
        }
      } catch {
        // ignore storage error
      }
    }
    // Default to the best criteria to avoid cutting sentences in the middle
    return DEFAULT_PARSER_CRITERIA;
  });

  const [criteriaSettings, setCriteriaSettings] = useState<CriteriaGroupSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.PARSER_SETTINGS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === "object") {
            return {
              sentence: { ...DEFAULT_CRITERIA_SETTINGS.sentence, ...(parsed.sentence || {}) },
              pause: { ...DEFAULT_CRITERIA_SETTINGS.pause, ...(parsed.pause || {}) },
              punctVote: { ...DEFAULT_CRITERIA_SETTINGS.punctVote, ...(parsed.punctVote || {}) },
              consensus: { ...DEFAULT_CRITERIA_SETTINGS.consensus, ...(parsed.consensus || {}) },
              cue: { ...DEFAULT_CRITERIA_SETTINGS.cue, ...(parsed.cue || {}) },
              anchors: { ...DEFAULT_CRITERIA_SETTINGS.anchors, ...(parsed.anchors || {}) },
              window: { ...DEFAULT_CRITERIA_SETTINGS.window, ...(parsed.window || {}) },
            };
          }
        }
      } catch {
        // ignore storage error
      }
    }
    return DEFAULT_CRITERIA_SETTINGS;
  });

  const [expandedSettingsGroup, setExpandedSettingsGroup] = useState<CriteriaId | null>(null);
  const [expandedHelp, setExpandedHelp] = useState<Record<string, boolean>>({});

  const handleUpdateGroupSettings = <K extends keyof CriteriaGroupSettings>(
    group: K,
    patch: Partial<CriteriaGroupSettings[K]>,
  ) => {
    setCriteriaSettings((prev) => {
      const updated = {
        ...prev,
        [group]: {
          ...prev[group],
          ...patch,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEYS.PARSER_SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage error
      }
      return updated;
    });
  };

  const getInitialFavoriteLanguages = (): string[] => {
    if (typeof window !== "undefined") {
      let favs = getFavoriteLanguages() || [];
      const urlParams = new URLSearchParams(window.location.search);
      const urlTargets = extractTargetLanguagesFromParams(urlParams)
        .map(canonicalizeLangCode)
        .filter(Boolean);
      if (urlTargets.length > 0) {
        let changed = false;
        for (const clean of [...urlTargets].reverse()) {
          if (!favs.some((f) => f.toLowerCase() === clean.toLowerCase())) {
            favs = [clean, ...favs];
            changed = true;
          }
        }
        if (changed) {
          setFavoriteLanguages(favs);
        }
      }
      if (favs.length > 0) {
        const seen = new Set<string>();
        return favs.map(canonicalizeLangCode).filter((c) => {
          if (!c || seen.has(c.toLowerCase())) return false;
          seen.add(c.toLowerCase());
          return true;
        });
      }
      const isAndroidEnv =
        Boolean(nativeShell()) ||
        new URLSearchParams(window.location.search).get("android") === "true";
      if (isAndroidEnv) return ["he", "it"];
      const baseDefaults = ["he", "it", "es", "fr", "ru", "ar"];
      return Array.from(new Set([...baseDefaults, "pt-BR"]));
    }
    const baseDefaults = ["he", "it", "es", "fr", "ru", "ar"];
    return Array.from(new Set([...baseDefaults, "pt-BR"]));
  };

  const getInitialTargetLanguages = (): string[] => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const subUrlParam = urlParams.get("subtitles_url") || urlParams.get("sub_url");
      const urlVideo =
        parseVideoId(window.location.search) ||
        (subUrlParam ? extractVideoIdFromSubtitlesUrl(subUrlParam) : null) ||
        DEMO_VIDEO;
      const urlTargets = extractTargetLanguagesFromParams(urlParams)
        .map(canonicalizeLangCode)
        .filter(Boolean);
      let list: string[] = [];
      const videoSaved = loadVideoSettings(urlVideo);
      if (
        videoSaved?.targetLanguages &&
        Array.isArray(videoSaved.targetLanguages) &&
        videoSaved.targetLanguages.length > 0
      ) {
        list = videoSaved.targetLanguages
          .map((l: unknown) =>
            typeof l === "string"
              ? l.trim()
              : l &&
                  typeof l === "object" &&
                  "code" in l &&
                  typeof (l as { code?: unknown }).code === "string"
                ? (l as { code: string }).code.trim()
                : "",
          )
          .filter((s): s is string => typeof s === "string" && s.length > 0);
      } else {
        const saved = getUserLearningLanguages();
        const fallbackTargets = saved && saved.length > 0 ? saved : getTargetLanguagesPreference();
        if (fallbackTargets && fallbackTargets.length > 0) {
          list = fallbackTargets
            .map((l: unknown) =>
              typeof l === "string"
                ? l.trim()
                : l &&
                    typeof l === "object" &&
                    "code" in l &&
                    typeof (l as { code?: unknown }).code === "string"
                  ? (l as { code: string }).code.trim()
                  : "",
            )
            .filter((s): s is string => typeof s === "string" && s.length > 0);
        } else {
          const isAndroidEnv =
            Boolean(nativeShell()) ||
            new URLSearchParams(window.location.search).get("android") === "true";
          list = isAndroidEnv ? ["he", "it"] : [];
        }
      }
      if (urlTargets.length > 0) {
        for (const clean of [...urlTargets].reverse()) {
          recordSharedLanguageForVideo(urlVideo, clean);
          if (!list.some((c) => c.toLowerCase() === clean.toLowerCase())) {
            list.unshift(clean);
          }
        }
      }
      const seenTargets = new Set<string>();
      return list.map(canonicalizeLangCode).filter((c) => {
        if (!c || seenTargets.has(c.toLowerCase())) return false;
        seenTargets.add(c.toLowerCase());
        return true;
      });
    }
    return [];
  };

  const [favoriteLanguages, setFavoriteLanguagesState] = useState<string[]>(
    getInitialFavoriteLanguages,
  );
  const [addFavoriteFilter, setAddFavoriteFilter] = useState("");
  const [stage2AddFavoriteFilter, setStage2AddFavoriteFilter] = useState("");
  const [showStage2AddList, setShowStage2AddList] = useState(false);
  const [showAllStage2Matches, setShowAllStage2Matches] = useState(false);
  const [targetLanguages, setTargetLanguages] = useState<string[]>(getInitialTargetLanguages);

  const stage2FilteredAddCatalog = useMemo(() => {
    const favSet = new Set(favoriteLanguages);
    const query = stage2AddFavoriteFilter.trim().toLowerCase();
    return SUPPORTED_LANGUAGES_CATALOG.filter((c) => {
      if (favSet.has(c.code)) return false;
      if (!query) return true;
      return c.name.toLowerCase().includes(query) || c.code.toLowerCase().includes(query);
    });
  }, [favoriteLanguages, stage2AddFavoriteFilter]);

  // For any favorite language - by default do checkbox on for both options: present in table & tts-play
  const [shown, setShown] = useState<string[]>(() => {
    const persistedShown = getShownLanguagesPreference();
    if (persistedShown !== null) return persistedShown;
    const favs = getInitialFavoriteLanguages();
    const targets = getInitialTargetLanguages();
    return Array.from(new Set([...favs, ...targets]));
  });
  const [spoken, setSpoken] = useState<string[]>(() => {
    const persistedSpoken = getSpokenLanguagesPreference();
    if (persistedSpoken !== null) return persistedSpoken;
    const favs = getInitialFavoriteLanguages();
    const targets = getInitialTargetLanguages();
    return Array.from(new Set([...favs, ...targets]));
  });
  const hasMountedShownSpokenRef = useRef(false);
  useEffect(() => {
    if (!hasMountedShownSpokenRef.current) {
      hasMountedShownSpokenRef.current = true;
      return;
    }
    saveShownLanguagesPreference(shown);
  }, [shown]);
  useEffect(() => {
    if (!hasMountedShownSpokenRef.current) return;
    saveSpokenLanguagesPreference(spoken);
  }, [spoken]);

  const handleUpdateFavoriteLanguages = (newFavs: string[]) => {
    const uniqueFavs = Array.from(new Set(newFavs));
    const addedFavs = uniqueFavs.filter((l) => !favoriteLanguages.includes(l));
    const removedFavs = favoriteLanguages.filter((l) => !uniqueFavs.includes(l));
    setFavoriteLanguagesState(uniqueFavs);
    setFavoriteLanguages(uniqueFavs);

    if (addedFavs.length > 0) {
      // For any favorite language - by default do checkbox on for both options: present in table & tts-play
      setShown((prev) => Array.from(new Set([...prev, ...addedFavs])));
      setSpoken((prev) => Array.from(new Set([...prev, ...addedFavs])));
      setTargetLanguages((prev) => Array.from(new Set([...prev, ...addedFavs])));
      targetLanguagesRef.current = Array.from(new Set([...targetLanguages, ...addedFavs]));
      if (videoId) {
        saveVideoSettings(videoId, {
          targetLanguages: Array.from(new Set([...targetLanguages, ...addedFavs])),
        });
      }
      if (isAndroid) {
        setCaptionStatus(
          `Fetching live subtitles for added favorite language: ${addedFavs.join(", ")}…`,
        );
        void fetchFavoriteLanguageSubtitles(addedFavs);
      }
    }
    if (removedFavs.length > 0) {
      setShown((prev) => prev.filter((c) => !removedFavs.includes(c)));
      setSpoken((prev) => prev.filter((c) => !removedFavs.includes(c)));
      setTargetLanguages((prev) => prev.filter((c) => !removedFavs.includes(c)));
      targetLanguagesRef.current = targetLanguages.filter((c) => !removedFavs.includes(c));
      if (videoId) {
        saveVideoSettings(videoId, {
          targetLanguages: targetLanguages.filter((c) => !removedFavs.includes(c)),
        });
      }
    }
  };

  const handleResetVideoToFavorites = () => {
    const favs = getFavoriteLanguages();
    if (favs.length > 0) {
      handleTargetLanguagesChange(favs);
      // For any favorite language - by default do checkbox on for both options: present in table & tts-play
      setShown((prev) => Array.from(new Set([...prev, ...favs])));
      setSpoken((prev) => Array.from(new Set([...prev, ...favs])));
      if (isAndroid) {
        void fetchFavoriteLanguageSubtitles(favs);
      }
    }
  };

  const handleSaveCurrentAsFavorites = () => {
    handleUpdateFavoriteLanguages(targetLanguages);
  };

  const handleToggleFavoriteLanguage = (code: string) => {
    const nextFavs = favoriteLanguages.includes(code)
      ? favoriteLanguages.filter((l) => l !== code)
      : [...favoriteLanguages, code];
    handleUpdateFavoriteLanguages(nextFavs);
  };
  const [autoSpeakOnFetch, setAutoSpeakOnFetch] = useState<boolean>(() =>
    getAutoSpeakOnFetchSetting(),
  );
  const [speakLanguageNameOnFetch, setSpeakLanguageNameOnFetchState] = useState<boolean>(() =>
    typeof window !== "undefined" ? getSpeakLanguageNameOnFetchSetting() : true,
  );
  const [fetchWindowSeconds, setFetchWindowSecondsState] = useState<number>(() =>
    typeof window !== "undefined" ? getSubtitleFetchWindowSeconds() : 5,
  );
  const [rates, setRates] = useState<Record<string, number>>(() =>
    Object.fromEntries([
      ...LANGS.map((lang) => [lang.code, getDefaultLanguageTtsRate(lang.code)] as const),
      ...Object.entries(getTtsRatesPreference()),
    ]),
  );
  const [ttsVolumes, setTtsVolumes] = useState<Record<string, number>>(() =>
    Object.fromEntries([
      ...LANGS.map((lang) => [lang.code, 1.0] as const),
      ...Object.entries(getTtsVolumesPreference()),
    ]),
  );
  const [useAlternativeTtsState, setUseAlternativeTtsState] = useState<boolean>(() =>
    typeof window !== "undefined" ? getUseAlternativeTts() : false,
  );
  const [alternativeTtsModeState, setAlternativeTtsModeState] = useState<AlternativeTtsMode>(() =>
    typeof window !== "undefined" ? getAlternativeTtsMode() : "fallback_only",
  );
  const [alternativeTtsEngineState, setAlternativeTtsEngineState] = useState<AlternativeTtsEngine>(
    () => (typeof window !== "undefined" ? getAlternativeTtsEngine() : "lovable"),
  );
  const [lovableTtsProviderState, setLovableTtsProviderState] = useState<LovableTtsProvider>(() =>
    typeof window !== "undefined" ? getLovableTtsProvider() : "google",
  );
  const [lovableTtsVoiceState, setLovableTtsVoiceState] = useState<string>(() =>
    typeof window !== "undefined" ? getLovableTtsVoice() : "Kore",
  );
  const [lovableTtsSpeedState, setLovableTtsSpeedState] = useState<number>(() =>
    typeof window !== "undefined" ? getLovableTtsSpeed() : 1.0,
  );
  const [isTestingAlternativeTts, setIsTestingAlternativeTts] = useState<boolean>(false);
  const [isValidatingRemoteTts, setIsValidatingRemoteTts] = useState<boolean>(false);
  const [remoteValidationResult, setRemoteValidationResult] =
    useState<RemoteTtsValidationResult | null>(() => {
      try {
        return getLastValidationResult(getAlternativeTtsEngine());
      } catch {
        return null;
      }
    });
  const [alternativeTtsAnonymousState, setAlternativeTtsAnonymousState] = useState<boolean>(() =>
    typeof window !== "undefined" ? getAlternativeTtsAnonymousMode() : false,
  );
  const [ttsFallbackOrderState, setTtsFallbackOrderState] = useState<TtsFallbackOrder>(() =>
    typeof window !== "undefined" ? getTtsFallbackOrder() : DEFAULT_TTS_FALLBACK_ORDER,
  );

  const handleNavigateToTtsSetup = useCallback(() => {
    setShowWordBalloonLearningView(false);
    if (workflowMode === "beginner") {
      const prefTabBtn = document.querySelector(
        '[data-testid="beginner-tab-preferences"]',
      ) as HTMLButtonElement | null;
      if (prefTabBtn) {
        prefTabBtn.click();
      }
    } else {
      setShowOtherSettingsAccordions(true);
      setCurrentAccordionStage(4);
      setOpenPanels((prev) => ({
        ...prev,
        playback: true,
      }));
    }
    setUseAlternativeTtsState(true);
    setUseAlternativeTts(true);
    setTimeout(() => {
      const acc = document.querySelector(
        '[data-testid="settings-tts-service-accordion"], [data-testid="beginner-settings-tts-service-accordion"]',
      ) as HTMLDetailsElement | null;
      if (acc) {
        acc.open = true;
      }
    }, 100);
  }, [workflowMode]);

  const handleNavigateToOpenRouterSetup = useCallback(() => {
    setShowWordBalloonLearningView(false);
    if (workflowMode === "beginner") {
      const prefTabBtn = document.querySelector(
        '[data-testid="beginner-tab-preferences"]',
      ) as HTMLButtonElement | null;
      if (prefTabBtn) {
        prefTabBtn.click();
      }
    } else {
      setShowOtherSettingsAccordions(true);
      setCurrentAccordionStage(4);
      setOpenPanels((prev) => ({
        ...prev,
        playback: true,
      }));
    }
    setTimeout(() => {
      const acc = document.querySelector(
        '[data-testid="settings-openrouter-accordion"], [data-testid="beginner-settings-openrouter-accordion"]',
      ) as HTMLDetailsElement | null;
      if (acc) {
        acc.open = true;
      }
    }, 100);
  }, [workflowMode]);

  const [openRouterKeyInput, setOpenRouterKeyInput] = useState<string>(() =>
    typeof window !== "undefined" ? getOpenRouterApiKeySetting() : "",
  );
  useEffect(() => {
    return subscribeToCredentialUpdates(() => {
      setOpenRouterKeyInput(getOpenRouterApiKeySetting());
    });
  }, []);
  const [openRouterModel, setOpenRouterModel] = useState<string>(() =>
    typeof window !== "undefined" ? getOpenRouterModelSetting() : "openrouter/auto:free",
  );
  const [showOpenRouterKey, setShowOpenRouterKey] = useState<boolean>(false);
  const [openRouterKeySaved, setOpenRouterKeySaved] = useState<boolean>(false);
  const [voiceSelections, setVoiceSelections] = useState<Record<string, string>>({});
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("yt_tts_voice_selections_v1") || "{}");
      if (saved && typeof saved === "object") setVoiceSelections(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  const speakFetchedLanguageName = useCallback(
    (langCode: string, options?: { method?: SubtitleFetchMethod; cuesCount?: number }) => {
      if (!speakLanguageNameOnFetch) return;
      const langMeta = (isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS).find(
        (c) => c.code === langCode,
      );
      const name = langMeta?.name?.split("(")[0]?.trim() || langCode;
      const announcement = buildSubtitleFetchAnnouncement({
        languageName: name,
        langCode,
        method: options?.method,
        cuesCount: options?.cuesCount,
      });
      const speakLang = options?.method ? "en-US" : langCode;
      const rate = rates[speakLang] ?? rates[langCode] ?? 0.9;
      const voiceURI = voiceSelections[speakLang] || voiceSelections[langCode] || "";
      const volume = getLanguageTtsVolume(ttsVolumes, langCode);
      void speak(announcement, speakLang, rate, voiceURI, -1, () => {}, volume);
    },
    [speakLanguageNameOnFetch, isAndroid, rates, voiceSelections, ttsVolumes],
  );

  const handleImportTrackFromPlayground = useCallback(
    (lang: string, json: Json3, rawData: string, setAsTarget = true) => {
      if (videoId) {
        saveCachedRawJson3(videoId, lang, rawData);
        addDefaultSubtitleLanguage(videoId, lang);
        setDefaultSubtitleLanguages((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
      }
      startSubtitlesTransition(() => {
        setTracks((prev) => ({ ...prev, [lang]: json }));
        setShown((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        if (setAsTarget) {
          setTargetLanguages((prev) => {
            const next = prev.includes(lang) ? prev : [...prev, lang];
            if (videoId) {
              saveVideoSettings(videoId, { targetLanguages: next });
            }
            setUserLearningLanguages(next);
            setTargetLanguagesPreference(next);
            return next;
          });
          setSpoken((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        }
      });
      speakFetchedLanguageName(lang, { method: "interception", cuesCount: json.events?.length });
      notifySubtitleFetch(
        "completed",
        buildSubtitleFetchAnnouncement({
          languageName: LANGS.find((l) => l.code === lang)?.name || lang,
          langCode: lang,
          method: "interception",
        }),
        lang,
        LANGS.find((l) => l.code === lang)?.name || lang,
        { method: "interception", cuesCount: json.events?.length },
      );
    },
    [videoId, speakFetchedLanguageName],
  );

  const [explicitBaseLanguage, setExplicitBaseLanguage] = useState<string>(() => {
    return getDefaultLanguage("");
  });

  // Keep explicitBaseLanguage and primary TTS synchronized with global default language events
  useEffect(() => {
    const unsubscribe = subscribeDefaultLanguage((newLang) => {
      if (newLang) {
        setExplicitBaseLanguage(newLang);
      }
    });
    return unsubscribe;
  }, []);

  const [simpleParserConfig, setSimpleParserConfig] = useState<SimpleParserConfig>(() => {
    let base = DEFAULT_SIMPLE_PARSER_CONFIG;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("yt_simple_parser_config");
        if (stored) {
          const parsed = JSON.parse(stored);
          base = { ...DEFAULT_SIMPLE_PARSER_CONFIG, ...parsed };
        }
      } catch {
        // ignore
      }
    }
    const savedMax = getLearningGoalsMaxWords();
    const savedSkip = getLearningGoalsSkipIncomplete();
    return {
      ...base,
      maxWordsPerSentence: savedMax ?? base.maxWordsPerSentence,
      skipIncompleteSentences: savedSkip ?? base.skipIncompleteSentences,
    };
  });
  const maxTtsWordsRef = useRef(simpleParserConfig.maxWordsPerSentence);
  const skipIncompleteRef = useRef(Boolean(simpleParserConfig.skipIncompleteSentences));
  useEffect(() => {
    maxTtsWordsRef.current = simpleParserConfig.maxWordsPerSentence;
    skipIncompleteRef.current = Boolean(simpleParserConfig.skipIncompleteSentences);
  }, [simpleParserConfig.maxWordsPerSentence, simpleParserConfig.skipIncompleteSentences]);

  const [languageMaxWords, setLanguageMaxWords] = useState<Record<string, number>>(() => {
    return getLearningGoalsLanguageMaxWords();
  });
  const [languageSkipIncomplete, setLanguageSkipIncomplete] = useState<Record<string, boolean>>(
    () => {
      return getLearningGoalsLanguageSkipIncomplete();
    },
  );
  const languageMaxWordsRef = useRef<Record<string, number>>(languageMaxWords);
  const languageSkipIncompleteRef = useRef<Record<string, boolean>>(languageSkipIncomplete);

  useEffect(() => {
    languageMaxWordsRef.current = languageMaxWords;
  }, [languageMaxWords]);

  useEffect(() => {
    languageSkipIncompleteRef.current = languageSkipIncomplete;
  }, [languageSkipIncomplete]);

  const handleLanguageMaxWordsChange = useCallback((langCode: string, val: number | undefined) => {
    const next = saveLearningGoalsLanguageMaxWords(langCode, val);
    setLanguageMaxWords(next);
    languageMaxWordsRef.current = next;
  }, []);

  const handleLanguageSkipIncompleteChange = useCallback(
    (langCode: string, val: boolean | undefined) => {
      const next = saveLearningGoalsLanguageSkipIncomplete(langCode, val);
      setLanguageSkipIncomplete(next);
      languageSkipIncompleteRef.current = next;
    },
    [],
  );

  const handleResetAllLanguageCriteria = useCallback(() => {
    saveAllLearningGoalsLanguageMaxWords({});
    saveAllLearningGoalsLanguageSkipIncomplete({});
    setLanguageMaxWords({});
    setLanguageSkipIncomplete({});
    languageMaxWordsRef.current = {};
    languageSkipIncompleteRef.current = {};
  }, []);

  const [tableDisplayMode, setTableDisplayMode] = useState<TableDisplayMode>(() => {
    return getTableDisplayModePreference();
  });

  const handleTableDisplayModeChange = useCallback((mode: TableDisplayMode) => {
    setTableDisplayMode(mode);
    setTableDisplayModePreference(mode);
  }, []);

  const [criteriaMatchAction, setCriteriaMatchAction] = useState<CriteriaMatchAction>(() => {
    return getCriteriaMatchActionPreference();
  });

  const handleCriteriaMatchActionChange = useCallback((action: CriteriaMatchAction) => {
    setCriteriaMatchAction(action);
    setCriteriaMatchActionPreference(action);
  }, []);

  const [manualBaseOverrideVideoId, setManualBaseOverrideVideoId] = useState<string>(() => {
    const activeId = getActiveRatioCompositionId();
    const activeComp = getStoredRatioCompositions().find((c) => c.id === activeId);
    if (activeComp && !activeComp.isBuiltIn && activeComp.baseLanguage) {
      return typeof window !== "undefined"
        ? parseVideoId(window.location.search) || DEMO_VIDEO
        : "";
    }
    return "";
  });
  const lastAutoKingSyncRef = useRef<string>("");

  const kingOfCommaResult = useMemo(
    () => resolveKingOfComma(tracks, defaultSubtitleLanguages, explicitBaseLanguage),
    [tracks, defaultSubtitleLanguages, explicitBaseLanguage],
  );
  const kingOfCommaLang = kingOfCommaResult.kingOfCommaLang;

  const motherTongueLanguage = useMemo(() => {
    if (manualBaseOverrideVideoId === videoId && explicitBaseLanguage) {
      return explicitBaseLanguage;
    }
    return generateMotherTongueFromKingOfComma(kingOfCommaLang, explicitBaseLanguage);
  }, [manualBaseOverrideVideoId, videoId, explicitBaseLanguage, kingOfCommaLang]);

  const setBaseLanguage = useCallback((lang: string) => {
    // The default language can only be one of those languages their subtitles have been successfully fetched already
    if (!lang) {
      setExplicitBaseLanguage("");
      setDefaultLanguage("");
      return;
    }
    const hasFetched = tracksRef.current
      ? Boolean(
          tracksRef.current[lang]?.events?.length ||
          (Array.isArray(tracksRef.current[lang]) &&
            (tracksRef.current[lang] as unknown as unknown[]).length > 0) ||
          findFetchedSubtitleLanguage(tracksRef.current, lang),
        )
      : false;
    if (hasFetched || !tracksRef.current) {
      setExplicitBaseLanguage(lang);
      setDefaultLanguage(lang);
      setBaseLanguagePreference(lang);
    }
  }, []);

  const handleResetToKingOfComma = useCallback(() => {
    if (!kingOfCommaLang) return;
    const generatedMotherTongue = generateMotherTongueFromKingOfComma(
      kingOfCommaLang,
      kingOfCommaLang,
    );
    setManualBaseOverrideVideoId("");
    lastAutoKingSyncRef.current = `${videoId}|${kingOfCommaLang}`;
    setBaseLanguage(generatedMotherTongue);
    setMotherTongueLanguage(generatedMotherTongue, true);
    setBaseLanguagePreference(generatedMotherTongue);
    if (videoId) {
      addDefaultSubtitleLanguage(videoId, generatedMotherTongue);
      setDefaultSubtitleLanguages((prev) =>
        prev.includes(generatedMotherTongue) ? prev : [...prev, generatedMotherTongue],
      );
    }
  }, [kingOfCommaLang, setBaseLanguage, videoId]);

  const handleSelectDefaultSubtitle = useCallback(
    (langCode: string) => {
      if (!langCode) return;
      const normSelected = langCode === "iw" ? "he" : langCode;
      const normKing = kingOfCommaLang === "iw" ? "he" : kingOfCommaLang;
      if (normKing && normSelected === normKing) {
        setManualBaseOverrideVideoId("");
      } else if (kingOfCommaLang) {
        setManualBaseOverrideVideoId(videoId);
      }
      setBaseLanguage(langCode);
      setDefaultLanguage(langCode);
      setMotherTongueLanguage(langCode, false);
      setBaseLanguagePreference(langCode);
      setShown((prev) => (prev.includes(langCode) ? prev : [langCode, ...prev]));
      setFavoriteLanguagesState((prev) => {
        const next = prev.includes(langCode) ? prev : [...prev, langCode];
        setFavoriteLanguages(next);
        return next;
      });
      try {
        const primaryPlayer = multiVideoPlayerRegistry.get("primary");
        (primaryPlayer as unknown as { loadModule?: (mod: string) => void })?.loadModule?.(
          "captions",
        );
        primaryPlayer?.setOption?.("captions", "track", { languageCode: langCode });
      } catch {
        // ignore
      }
    },
    [kingOfCommaLang, setBaseLanguage, videoId],
  );

  const [activeApiTrackId, setActiveApiTrackId] = useState<string>("");
  const [isRefreshingApiTracks, setIsRefreshingApiTracks] = useState<boolean>(false);
  const [switchingApiTrackId, setSwitchingApiTrackId] = useState<string | null>(null);
  const fetchedApiTrackUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setActiveApiTrackId("");
    fetchedApiTrackUrlsRef.current.clear();
  }, [videoId]);

  // Automatically select `king-of-comma` as translation base & generate `mother-tongue-language` as default-language
  useEffect(() => {
    if (!kingOfCommaLang || manualBaseOverrideVideoId === videoId) return;
    const generatedMotherTongue = generateMotherTongueFromKingOfComma(
      kingOfCommaLang,
      kingOfCommaLang,
    );
    if (!generatedMotherTongue) return;
    const syncKey = `${videoId}|${generatedMotherTongue}`;
    if (lastAutoKingSyncRef.current === syncKey && explicitBaseLanguage === generatedMotherTongue) {
      return;
    }
    lastAutoKingSyncRef.current = syncKey;
    setExplicitBaseLanguage(generatedMotherTongue);
    setMotherTongueLanguage(generatedMotherTongue, true);
    setBaseLanguagePreference(generatedMotherTongue);
    if (videoId) {
      addDefaultSubtitleLanguage(videoId, generatedMotherTongue);
      setDefaultSubtitleLanguages((prev) =>
        prev.includes(generatedMotherTongue) ? prev : [...prev, generatedMotherTongue],
      );
    }
  }, [explicitBaseLanguage, kingOfCommaLang, manualBaseOverrideVideoId, videoId]);

  const baseLanguage = useMemo(() => {
    // The default language can only be one of those languages their subtitles have been successfully fetched already
    const fetchedKeys = tracks
      ? Object.keys(tracks).filter((k) => {
          const t = tracks[k];
          return (
            (t?.events?.length || (Array.isArray(t) ? (t as unknown as unknown[]).length : 0)) > 0
          );
        })
      : [];

    if (fetchedKeys.length === 0) {
      return "";
    }

    // 1. Respect explicit manual override on the current video if still available
    if (
      manualBaseOverrideVideoId === videoId &&
      explicitBaseLanguage &&
      (tracks?.[explicitBaseLanguage] || findFetchedSubtitleLanguage(tracks, explicitBaseLanguage))
    ) {
      const match = findFetchedSubtitleLanguage(tracks, explicitBaseLanguage);
      if (match && tracks?.[match]) return match;
      if (tracks?.[explicitBaseLanguage]) return explicitBaseLanguage;
    }

    // 2. Automatically select `king-of-comma` (track with highest `,` comma count) as base for translation
    if (
      kingOfCommaLang &&
      (tracks?.[kingOfCommaLang] || findFetchedSubtitleLanguage(tracks, kingOfCommaLang))
    ) {
      const match = findFetchedSubtitleLanguage(tracks, kingOfCommaLang);
      if (match && tracks?.[match]) return match;
      if (tracks?.[kingOfCommaLang]) return kingOfCommaLang;
    }

    // 3. Fallback when no comma counts distinguish tracks yet
    if (
      explicitBaseLanguage &&
      (tracks?.[explicitBaseLanguage] || findFetchedSubtitleLanguage(tracks, explicitBaseLanguage))
    ) {
      const match = findFetchedSubtitleLanguage(tracks, explicitBaseLanguage);
      if (match && tracks?.[match]) return match;
      if (tracks?.[explicitBaseLanguage]) return explicitBaseLanguage;
    }

    if (observedUrl) {
      try {
        const l = new URL(observedUrl).searchParams.get("lang");
        if (l && (tracks?.[l] || findFetchedSubtitleLanguage(tracks, l))) {
          const match = findFetchedSubtitleLanguage(tracks, l);
          if (match && tracks?.[match]) return match;
          if (tracks?.[l]) return l;
        }
      } catch {
        // ignore malformed URL
      }
    }

    return fetchedKeys[0] || "";
  }, [
    explicitBaseLanguage,
    kingOfCommaLang,
    manualBaseOverrideVideoId,
    observedUrl,
    tracks,
    videoId,
  ]);

  const autoRemovedSpokenByBaseRef = useRef<Set<string>>(new Set());
  const favoriteLanguagesRef = useRef<string[]>(favoriteLanguages);
  favoriteLanguagesRef.current = favoriteLanguages;

  const handleToggleSpokenLanguage = useCallback((langCode: string) => {
    const targetIdentity = subtitleLanguageIdentity(langCode);
    for (const code of Array.from(autoRemovedSpokenByBaseRef.current)) {
      if (subtitleLanguageIdentity(code) === targetIdentity) {
        autoRemovedSpokenByBaseRef.current.delete(code);
      }
    }
    setSpoken((prev) => toggleSpokenLanguageList(prev, langCode));
  }, []);

  useEffect(() => {
    if (!baseLanguage) return;
    setSpoken((prev) => {
      const { nextSpoken, changed, nextAutoRemoved } = reconcileSpokenForBaseLanguage({
        prevSpoken: prev,
        baseLanguage,
        autoRemovedByBase: autoRemovedSpokenByBaseRef.current,
        eligibleRestoreCodes: [
          ...(targetLanguagesRef.current || []),
          ...favoriteLanguagesRef.current,
        ],
      });
      autoRemovedSpokenByBaseRef.current = nextAutoRemoved;
      return changed ? nextSpoken : prev;
    });
  }, [baseLanguage]);

  const handleValidateRemoteService = async (serviceToValidate?: AlternativeTtsEngine) => {
    const targetEngine = serviceToValidate || alternativeTtsEngineState;
    setIsValidatingRemoteTts(true);
    try {
      const res = await validateRemoteTtsService(targetEngine, {
        lang: baseLanguage || "en",
        provider: lovableTtsProviderState,
        isAnonymous: alternativeTtsAnonymousState,
      });
      setRemoteValidationResult(res);
      if (res.ok) {
        setUseAlternativeTtsState(true);
        setAlternativeTtsModeState("always");
      }
    } catch (err: unknown) {
      setRemoteValidationResult({
        ok: false,
        service: targetEngine,
        serviceName: targetEngine === "lovable" ? "Lovable TTS3" : "Google TTS Directly",
        endpoint: "",
        latencyMs: 0,
        audioVerified: false,
        error: (err as Error)?.message || "Validation failed",
        timestamp: Date.now(),
      });
    } finally {
      setIsValidatingRemoteTts(false);
    }
  };

  const [zeroKnowledgeMap, setZeroKnowledgeMap] = useState<Record<string, boolean>>(() =>
    typeof window !== "undefined" ? getAllZeroKnowledgeInLang() : {},
  );
  const [pickWordStrategyState, setPickWordStrategyState] = useState<PickWordStrategy>(() =>
    typeof window !== "undefined" ? getPickWordStrategy() : "longest",
  );
  const [pickWordStrategyTick, setPickWordStrategyTick] = useState(0);
  const [wordTranslationLang, setWordTranslationLang] = useState<string>(() =>
    typeof window !== "undefined" ? getWordTranslationLanguagePreference() : "",
  );

  useEffect(() => {
    const handleZkUpdate = () => {
      setZeroKnowledgeMap(getAllZeroKnowledgeInLang());
    };
    const handleStrategyUpdate = () => {
      setPickWordStrategyState(getPickWordStrategy());
      setPickWordStrategyTick((v) => v + 1);
    };
    const handleWordLangUpdate = () => {
      setWordTranslationLang(getWordTranslationLanguagePreference());
    };
    window.addEventListener(ZERO_KNOWLEDGE_EVENT, handleZkUpdate);
    window.addEventListener(PICK_WORD_STRATEGY_EVENT, handleStrategyUpdate);
    window.addEventListener(WORD_TRANSLATION_LANGUAGE_EVENT, handleWordLangUpdate);
    window.addEventListener("yt:settings-imported", handleWordLangUpdate);
    return () => {
      window.removeEventListener(ZERO_KNOWLEDGE_EVENT, handleZkUpdate);
      window.removeEventListener(PICK_WORD_STRATEGY_EVENT, handleStrategyUpdate);
      window.removeEventListener(WORD_TRANSLATION_LANGUAGE_EVENT, handleWordLangUpdate);
      window.removeEventListener("yt:settings-imported", handleWordLangUpdate);
    };
  }, []);

  const handleToggleZeroKnowledge = useCallback((langCode: string) => {
    const next = toggleZeroKnowledgeInLang(langCode);
    setZeroKnowledgeMap((prev) => ({ ...prev, [langCode.toLowerCase()]: next }));
    logStateMachineAction("ZERO_KNOWLEDGE_TOGGLED", { langCode, enabled: next });
  }, []);

  const handleSetPickWordStrategy = useCallback((strategy: PickWordStrategy, langCode?: string) => {
    setPickWordStrategy(strategy, langCode);
    setPickWordStrategyState(strategy);
    setPickWordStrategyTick((v) => v + 1);
  }, []);

  const handleSetWordTranslationLang = useCallback((langCode: string) => {
    setWordTranslationLanguagePreference(langCode);
    const resolved = getWordTranslationLanguagePreference();
    setWordTranslationLang(resolved);
    logStateMachineAction("WORD_TRANSLATION_LANGUAGE_CHANGED", {
      wordTranslationLanguage: resolved || "auto",
    });
  }, []);

  const historyContextRef = useRef<{
    videoId: string;
    videoTitle: string;
    videoTimeSec: number;
    baseLanguage: string;
    wordTranslationLanguage: string;
    activeRow: number;
    rows: Row[];
  }>({
    videoId: videoId || "",
    videoTitle: videoId || "",
    videoTimeSec: 0,
    baseLanguage: baseLanguage || "en",
    wordTranslationLanguage: wordTranslationLang || "",
    activeRow: -1,
    rows: [],
  });

  const getActiveTtsProviderLabel = (): string => {
    const useAlt = typeof window !== "undefined" && getUseAlternativeTts();
    if (!useAlt) return "native";
    const altMode = typeof window !== "undefined" ? getAlternativeTtsMode() : "fallback_only";
    const prov = typeof window !== "undefined" ? getLovableTtsProvider() : "google";
    return altMode === "always" ? `lovable:${prov}` : `native+fallback:${prov}`;
  };

  const handleSpeakCue = useCallback(
    (text: string, lang: string) => {
      const rate = rates[lang] ?? 0.8;
      const voice = voiceSelections[lang] || "";
      const isZeroKnowledge = getZeroKnowledgeInLang(lang);
      const ctx = historyContextRef.current;
      const matchedRowIdx = ctx.rows.findIndex(
        (r) => r.texts?.[lang] === text || r.texts?.[ctx.baseLanguage] === text,
      );
      const effectiveRowIdx = matchedRowIdx >= 0 ? matchedRowIdx : ctx.activeRow;
      const rowObj = effectiveRowIdx >= 0 ? ctx.rows[effectiveRowIdx] : undefined;
      const baseSentence = rowObj?.texts?.[ctx.baseLanguage] || text;
      const videoTimeSec = matchedRowIdx >= 0 && rowObj ? rowObj.start / 1000 : ctx.videoTimeSec;

      if (isZeroKnowledge) {
        void (async () => {
          const strategy = getPickWordStrategy(lang);
          const subtitlesSourceLang = ctx.baseLanguage || baseLanguage || "en";
          const effectiveBaseLang = resolveEffectiveWordTranslationLanguage(
            subtitlesSourceLang,
            ctx.wordTranslationLanguage ?? wordTranslationLang,
          );
          const rowBaseSentence = rowObj?.texts?.[effectiveBaseLang] || "";
          const fallbackSourceSentence = rowObj?.texts?.[subtitlesSourceLang] || "";
          const resolvedPair = await resolveZeroKnowledgeWordTranslation({
            baseSentence: rowBaseSentence,
            targetSentence: text,
            baseLang: effectiveBaseLang,
            targetLang: lang,
            strategy,
            fallbackBaseSentence: fallbackSourceSentence,
            fallbackBaseLang: subtitlesSourceLang,
            translateFn: getWordTranslation,
          });
          const { utterances } = buildWordTranslationUtterances(resolvedPair, null);
          recordTtsPlayHistory({
            videoId: ctx.videoId,
            videoTitle: ctx.videoTitle,
            videoTimeSec,
            rowIndex: effectiveRowIdx,
            sentence: rowBaseSentence || fallbackSourceSentence || baseSentence,
            playedText: formatWordTranslationHistoryText(resolvedPair) || text,
            spokenLang: lang,
            baseLang: effectiveBaseLang,
            translationText: resolvedPair.translatedWord || text,
            translationLang: lang,
            ttsProvider: getActiveTtsProviderLabel(),
            source: "zero_knowledge",
          });
          const langCatalog = isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS;
          for (let uIdx = 0; uIdx < utterances.length; uIdx += 1) {
            const utterance = utterances[uIdx];
            if (uIdx > 0) {
              await new Promise<void>((r) => setTimeout(r, 250));
            }
            const uMeta = langCatalog.find((x) => x.code === utterance.lang);
            const uTtsLang = uMeta?.tts || utterance.lang;
            const uRate = rates[utterance.lang] ?? 0.8;
            const uVoice = voiceSelections[utterance.lang] ?? "";
            const uVol = getLanguageTtsVolume(ttsVolumes, utterance.lang);
            await speak(
              utterance.text,
              uTtsLang,
              uRate,
              uVoice,
              effectiveRowIdx,
              effectiveRowIdx >= 0 ? setSpeechProgress : () => {},
              uVol,
              {
                progressLang: utterance.lang,
                sentenceText: rowObj?.texts?.[utterance.lang] ?? text,
              },
            );
          }
        })();
      } else {
        recordTtsPlayHistory({
          videoId: ctx.videoId,
          videoTitle: ctx.videoTitle,
          videoTimeSec,
          rowIndex: effectiveRowIdx,
          sentence: baseSentence,
          playedText: text,
          spokenLang: lang,
          baseLang: ctx.baseLanguage,
          translationText: text,
          translationLang: lang,
          ttsProvider: getActiveTtsProviderLabel(),
          source: "subtitle_table_cue",
        });
        const vol = getLanguageTtsVolume(ttsVolumes, lang);
        void speak(
          text,
          lang,
          rate,
          voice,
          effectiveRowIdx,
          effectiveRowIdx >= 0 ? setSpeechProgress : () => {},
          vol,
          { progressLang: lang, sentenceText: rowObj?.texts?.[lang] ?? text },
        );
      }
    },
    [rates, voiceSelections, baseLanguage, wordTranslationLang, isAndroid, ttsVolumes],
  );

  const applyCriteriaNow = useCallback(
    (nextCriteria: CriteriaId[], nextSettings: CriteriaGroupSettings = criteriaSettings) => {
      setSelectedCriteria(nextCriteria);
      setCriteriaSettings(nextSettings);
      try {
        localStorage.setItem(
          STORAGE_KEYS.PARSER_CRITERIA_STORAGE_KEY,
          JSON.stringify(nextCriteria),
        );
        localStorage.setItem(
          STORAGE_KEYS.PARSER_SETTINGS_STORAGE_KEY,
          JSON.stringify(nextSettings),
        );
      } catch {
        // ignore storage error
      }
    },
    [criteriaSettings],
  );

  const handleToggleCriterion = useCallback(
    (id: CriteriaId) => {
      let updated: CriteriaId[];
      if (selectedCriteria.includes(id)) {
        updated = selectedCriteria.filter((c) => c !== id);
      } else {
        updated = [...selectedCriteria, id];
      }
      applyCriteriaNow(updated, criteriaSettings);
    },
    [selectedCriteria, criteriaSettings, applyCriteriaNow],
  );

  const handleApplyPreset = useCallback(
    (presetCriteria: CriteriaId[], presetId?: string) => {
      const nextSettings =
        presetId === "sentencesOnly"
          ? {
              ...criteriaSettings,
              sentence: { ...criteriaSettings.sentence, splitIntraCue: true },
            }
          : criteriaSettings;
      applyCriteriaNow(presetCriteria, nextSettings);
    },
    [criteriaSettings, applyCriteriaNow],
  );

  const handleResetGroupSettings = useCallback(() => {
    applyCriteriaNow(selectedCriteria, DEFAULT_CRITERIA_SETTINGS);
  }, [selectedCriteria, applyCriteriaNow]);
  // Single attempt per language per observed URL (no automatic retries, like Youtubenet6)
  const attemptedRef = useRef<Set<string>>(new Set());
  const [failedLangs, setFailedLangs] = useState<string[]>([]);
  const [requestMode, setRequestModeState] = useState<SubtitleRequestMode>("tlang");
  const [attemptOrder, setAttemptOrderState] = useState<FetchAttempt[]>(() => getAttemptOrder());
  const [promoteSuccess, setPromoteSuccessState] = useState<boolean>(() =>
    getPromoteSuccessfulAttempt(),
  );
  const [useFetchServer, setUseFetchServerState] = useState<boolean>(() => getUseFetchServer());
  const [fetchServerUrl, setFetchServerUrlState] = useState<string>(() => getFetchServerUrl());
  const [autoRetrySubtitles, setAutoRetrySubtitlesState] = useState<boolean>(() =>
    getAutoRetrySubtitles(),
  );
  const [retryPacingMinSec, setRetryPacingMinSecState] = useState<number>(() =>
    getRetryPacingMinSec(),
  );
  const [retryPacingMaxSec, setRetryPacingMaxSecState] = useState<number>(() =>
    getRetryPacingMaxSec(),
  );
  const [backgroundAudioEnabled, setBackgroundAudioEnabledState] = useState<boolean>(() =>
    getBackgroundAudioEnabled(),
  );
  const [strategyConfig, setStrategyConfigState] = useState<SubtitleFetchStrategyConfig>(() =>
    typeof window !== "undefined" ? getFetchStrategyConfig() : DEFAULT_FETCH_STRATEGY_CONFIG,
  );

  const [showPerformanceGraph, setShowPerformanceGraph] = useState<boolean>(false);

  useEffect(() => {
    applySavedVisualPerfFlags();
    const handleTogglePerfGraph = () => setShowPerformanceGraph((prev) => !prev);
    window.addEventListener("yt-toggle-performance-graph", handleTogglePerfGraph);
    return () => {
      window.removeEventListener("yt-toggle-performance-graph", handleTogglePerfGraph);
    };
  }, []);

  useEffect(() => {
    // Load device-saved preferences after hydration
    setRequestModeState(getSubtitleRequestMode());
    setSectionOrderState(getSectionOrder());
    setAttemptOrderState(getAttemptOrder());
    setPromoteSuccessState(getPromoteSuccessfulAttempt());
    setUseFetchServerState(getUseFetchServer());
    setFetchServerUrlState(getFetchServerUrl());
    setAutoRetrySubtitlesState(getAutoRetrySubtitles());
    setRetryPacingMinSecState(getRetryPacingMinSec());
    setRetryPacingMaxSecState(getRetryPacingMaxSec());
    setBackgroundAudioEnabledState(getBackgroundAudioEnabled());
    setStrategyConfigState(getFetchStrategyConfig());
  }, []);
  const requestModeRef = useRef(requestMode);
  requestModeRef.current = requestMode;
  const attemptOrderRef = useRef(attemptOrder);
  attemptOrderRef.current = attemptOrder;
  const strategyConfigRef = useRef(strategyConfig);
  strategyConfigRef.current = strategyConfig;
  const promoteSuccessRef = useRef(promoteSuccess);
  promoteSuccessRef.current = promoteSuccess;
  const useFetchServerRef = useRef(useFetchServer);
  useFetchServerRef.current = isDeveloperMode && useFetchServer;
  const fetchServerUrlRef = useRef(fetchServerUrl);
  fetchServerUrlRef.current = fetchServerUrl;
  const targetLanguagesRef = useRef(targetLanguages);
  targetLanguagesRef.current = targetLanguages;

  const handleUpdateAttemptOrder = useCallback((next: FetchAttempt[]) => {
    setAttemptOrder(next);
    setAttemptOrderState(next);
  }, []);

  const handleTogglePromoteSuccess = useCallback((next: boolean) => {
    setPromoteSuccessfulAttempt(next);
    setPromoteSuccessState(next);
  }, []);

  const handleToggleUseFetchServer = useCallback((next: boolean) => {
    setUseFetchServer(next);
    setUseFetchServerState(next);
  }, []);

  const handleUpdateFetchServerUrl = useCallback((next: string) => {
    setFetchServerUrl(next);
    setFetchServerUrlState(next);
  }, []);

  const handleToggleAutoRetry = useCallback((next: boolean) => {
    saveAutoRetrySubtitles(next);
    setAutoRetrySubtitlesState(next);
    subtitleRequestQueue.setPaused(!next);
  }, []);

  const handleUpdatePacingMin = useCallback((next: number) => {
    const val = Math.max(1, next);
    saveRetryPacingMinSec(val);
    setRetryPacingMinSecState(val);
  }, []);

  const handleUpdatePacingMax = useCallback((next: number) => {
    const val = Math.max(1, next);
    saveRetryPacingMaxSec(val);
    setRetryPacingMaxSecState(val);
  }, []);

  const handleToggleBackgroundAudio = useCallback((enabled: boolean) => {
    setBackgroundAudioEnabledState(enabled);
    saveBackgroundAudioEnabled(enabled);
    setNativeBackgroundAudio(enabled);
  }, []);

  const [networkInspectorOpen, setNetworkInspectorOpen] = useState(false);
  const [actionLogsOpen, setActionLogsOpen] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [ttsValidationModalOpen, setTtsValidationModalOpen] = useState(false);
  const [ttsScanReport, setTtsScanReport] = useState<TtsLanguageScanReport | null>(null);
  const [ttsInitError, setTtsInitError] = useState<string | null>(null);
  const [ttsAlertDismissed, setTtsAlertDismissed] = useState(false);
  const [isCheckingStartupTts, setIsCheckingStartupTts] = useState(false);
  const [isSettingsBackupModalOpen, setIsSettingsBackupModalOpen] = useState(false);
  const [settingsBackupModalTab, setSettingsBackupModalTab] = useState<"export" | "import">(
    "export",
  );
  const handleOpenHeaderExport = useCallback(() => {
    setSettingsBackupModalTab("export");
    setIsSettingsBackupModalOpen(true);
  }, []);
  const handleOpenHeaderImport = useCallback(() => {
    setSettingsBackupModalTab("import");
    setIsSettingsBackupModalOpen(true);
  }, []);
  const handleSettingsImported = useCallback(() => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  }, []);
  const timedTextNetworkRequests = useTimedTextNetworkRequests();
  const apkReleaseLinks = useMemo(() => getApkReleaseLinks(), []);

  const autoSpeakOnFetchRef = useRef(autoSpeakOnFetch);
  autoSpeakOnFetchRef.current = autoSpeakOnFetch;
  const speakFetchedLanguageNameRef = useRef(speakFetchedLanguageName);
  speakFetchedLanguageNameRef.current = speakFetchedLanguageName;

  const fetchFavoriteLanguageSubtitles = useCallback(
    async (langsToFetch: string[], baseUrl?: string) => {
      const activeUrl = baseUrl || observedUrlRef.current;
      if (!isAndroid || !activeUrl) return;
      const shell = nativeShell();
      if (!shell) return;
      const activeVideoId = videoIdRef.current;
      let defaultLang = "";
      try {
        defaultLang = new URL(activeUrl).searchParams.get("lang") || "";
      } catch (_e) {
        // ignore malformed URL
      }
      const needed = langsToFetch.filter(
        (code) =>
          code &&
          (!defaultLang || code !== defaultLang) &&
          !tracksRef.current?.[code] &&
          !attemptedRef.current.has(`${activeUrl}|${code}`) &&
          !subtitleRequestQueue.isLangQueuedOrExecuting(activeVideoId || "current", code),
      );
      if (needed.length === 0) return;

      // Sort needed strictly according to targetLanguages order
      const currentTargetOrder = targetLanguagesRef.current;
      needed.sort((a, b) => {
        const idxA = currentTargetOrder.indexOf(a);
        const idxB = currentTargetOrder.indexOf(b);
        return (idxA >= 0 ? idxA : 999) - (idxB >= 0 ? idxB : 999);
      });

      needed.forEach((code) => attemptedRef.current.add(`${activeUrl}|${code}`));
      setFailedLangs((prev) => prev.filter((c) => !needed.includes(c)));
      const failed: string[] = [];
      const next: Record<string, Json3> = {};
      const fetchMethodsByLang: Record<string, SubtitleFetchMethod> = {};
      const fetchDetailsByLang: Record<string, string> = {};
      let notifiedFetching = false;

      inFlightSubtitlesFetchesRef.current += 1;
      setIsFetchingSubtitles(true);
      try {
        for (const code of needed) {
          let json: Json3 | null = null;
          if (activeVideoId) {
            const cachedRaw = getCachedRawJson3(activeVideoId, code);
            if (cachedRaw) {
              const parsed = parseJson3(cachedRaw);
              if (parsed) {
                json = parsed;
                next[code] = json;
                startSubtitlesTransition(() => {
                  setTracks((prev) => ({ ...prev, [code]: json! }));
                  setShown((prev) => (prev.includes(code) ? prev : [...prev, code]));
                });
                fetchMethodsByLang[code] = "cache";
                speakFetchedLanguageNameRef.current(code, {
                  method: "cache",
                  cuesCount: json.events?.length,
                });
                notifySubtitleFetch(
                  "completed",
                  buildSubtitleFetchAnnouncement({
                    languageName: LANGS.find((l) => l.code === code)?.name || code,
                    langCode: code,
                    method: "cache",
                  }),
                  code,
                  LANGS.find((l) => l.code === code)?.name || code,
                  { method: "cache", cuesCount: json.events?.length },
                );
                subtitleRequestQueue.markSucceeded(activeVideoId, code);
                continue;
              }
            }
          }
          if (!notifiedFetching) {
            notifiedFetching = true;
            notifySubtitleFetch(
              "fetching",
              `Fetching live subtitles for added favorite language: ${needed.join(", ")}…`,
              code,
            );
          }
          let didExecuteNetworkAttempt = false;
          await subtitleRequestQueue.enqueue({
            videoId: activeVideoId || "current",
            lang: code,
            execute: async () => {
              didExecuteNetworkAttempt = true;
              try {
                const activeOrder = buildActiveAttemptOrder(
                  attemptOrderRef.current,
                  strategyConfigRef.current,
                );
                const promote = promoteSuccessRef.current;

                // Reference primary mode order for backward compatibility & preference alignment
                const _modeOrder = subtitleRequestModeOrder(requestModeRef.current);

                const result = await runFetchAttemptsAsync({
                  observedUrl: activeUrl,
                  lang: code,
                  order: activeOrder,
                  send: async (url, withSession): Promise<ExactFetchResult> => {
                    const mode = url.includes("tlang=") ? "tlang" : "lang";
                    const sendMode: SendMode = withSession ? "session" : "anon";
                    const tracker = trackNetworkRequest(url, "GET", "native_bridge", {
                      attemptMode: mode,
                      attemptSend: sendMode,
                    });
                    let r: ExactFetchResult;
                    if (shell.fetchTimedTextExactAsync || shell.fetchTimedTextExact) {
                      r = await nativeExactFetchAsync(shell, url, withSession);
                    } else {
                      await yieldToMainThread();
                      r = {
                        status: 200,
                        body: shell.fetchTranslatedCaptionsWithUrl(url, code, "json3"),
                        sentUrl: url,
                        send: sendMode,
                      };
                    }
                    const isGood = r.status === 200 && isValidJsonSubtitleResponse(r.body);
                    if (isGood) {
                      tracker.complete(r.status, r.body);
                    } else {
                      tracker.fail(
                        r.error || (r.status ? `HTTP ${r.status}` : "Fetch failed"),
                        r.status,
                        r.body,
                      );
                    }
                    return r;
                  },
                  isGood: (body) => isValidJsonSubtitleResponse(body),
                });

                if (result) {
                  if (promote) {
                    const promoted = promoteAttempt(activeOrder, result.winner);
                    setAttemptOrder(promoted);
                    setAttemptOrderState(promoted);
                  }
                  const raw = result.body;
                  json = parseJson3(raw);
                  if (json) {
                    if (activeVideoId) {
                      saveCachedRawJson3(activeVideoId, code, raw);
                    }
                    recordWinnerPromotion({
                      videoId: activeVideoId || "unknown",
                      lang: code,
                      mode: result.winner.mode,
                      send: result.winner.send,
                      cuesCount: json?.events?.length,
                    });
                    next[code] = json;
                    startSubtitlesTransition(() => {
                      setTracks((prev) => ({ ...prev, [code]: json! }));
                      setShown((prev) => (prev.includes(code) ? prev : [...prev, code]));
                    });
                    const winnerMethod: SubtitleFetchMethod =
                      result.winner.send === "session" ? "session" : "anon";
                    const winnerDetails = `mode: ${result.winner.mode}`;
                    fetchMethodsByLang[code] = winnerMethod;
                    fetchDetailsByLang[code] = winnerDetails;
                    speakFetchedLanguageNameRef.current(code, {
                      method: winnerMethod,
                      cuesCount: json.events?.length,
                    });
                    notifySubtitleFetch(
                      "completed",
                      buildSubtitleFetchAnnouncement({
                        languageName: LANGS.find((l) => l.code === code)?.name || code,
                        langCode: code,
                        method: winnerMethod,
                      }),
                      code,
                      LANGS.find((l) => l.code === code)?.name || code,
                      {
                        method: winnerMethod,
                        cuesCount: json.events?.length,
                        details: winnerDetails,
                      },
                    );
                    return true;
                  }
                } else if (useFetchServerRef.current && fetchServerUrlRef.current) {
                  // Server proxy fallback repetition if enabled
                  const fallbackUrl = buildTranslatedCaptionUrl(activeUrl, code, "json3");
                  const serverTracker = trackNetworkRequest(fallbackUrl, "GET", "server_proxy", {
                    attemptMode: "tlang",
                    attemptSend: "anon",
                  });
                  const serverRes = await fetchViaServer(fetchServerUrlRef.current, fallbackUrl);
                  if (serverRes.status === 200 && isValidJsonSubtitleResponse(serverRes.body)) {
                    serverTracker.complete(serverRes.status, serverRes.body);
                    json = parseJson3(serverRes.body);
                    if (json) {
                      if (activeVideoId) {
                        saveCachedRawJson3(activeVideoId, code, serverRes.body);
                      }
                      recordWinnerPromotion({
                        videoId: activeVideoId || "unknown",
                        lang: code,
                        mode: "tlang",
                        send: "anon",
                        cuesCount: json?.events?.length,
                      });
                      next[code] = json;
                      startSubtitlesTransition(() => {
                        setTracks((prev) => ({ ...prev, [code]: json! }));
                        setShown((prev) => (prev.includes(code) ? prev : [...prev, code]));
                      });
                      fetchMethodsByLang[code] = "server";
                      fetchDetailsByLang[code] = "mode: tlang · proxy";
                      speakFetchedLanguageNameRef.current(code, {
                        method: "server",
                        cuesCount: json.events?.length,
                      });
                      notifySubtitleFetch(
                        "completed",
                        buildSubtitleFetchAnnouncement({
                          languageName: LANGS.find((l) => l.code === code)?.name || code,
                          langCode: code,
                          method: "server",
                        }),
                        code,
                        LANGS.find((l) => l.code === code)?.name || code,
                        {
                          method: "server",
                          cuesCount: json.events?.length,
                          details: "mode: tlang · proxy",
                        },
                      );
                      return true;
                    }
                  } else {
                    serverTracker.fail(
                      serverRes.error || `HTTP ${serverRes.status}`,
                      serverRes.status,
                      serverRes.body,
                    );
                  }
                }
                return false;
              } catch (_err) {
                return false;
              }
            },
          });
          if (!json && didExecuteNetworkAttempt) {
            failed.push(code);
            logForeignTrack(code, "timedtext_fetch_failed", {
              reason:
                "YouTube timedtext returned non-JSON3 or HTTP error; falling back to on-demand translation",
            });
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
        if (failed.length > 0) {
          setFailedLangs((prev) => Array.from(new Set([...prev, ...failed])));
          logForeignTrack(failed.join(", "), "escalating_on_demand_translation", {
            failedCount: failed.length,
            baseLanguage,
          });
          notifySubtitleFetch(
            "error",
            `Subtitles fetch failed for ${failed.join(", ")}. Tap "Fetch again".`,
            failed[0],
          );
        }
        if (Object.keys(next).length > 0) {
          const loadedCodes = Object.keys(next);
          const primaryCode = loadedCodes[0];
          const primaryMethod = primaryCode ? fetchMethodsByLang[primaryCode] : undefined;
          const summaryParts = loadedCodes.map((c) => {
            const phrase = describeSubtitleFetchMethod(fetchMethodsByLang[c]);
            return phrase ? `${c} (${phrase})` : c;
          });
          startSubtitlesTransition(() => {
            setCaptionStatus(`${loadedCodes.length} live language tracks loaded.`);
          });
          notifySubtitleFetch(
            "completed",
            `Subtitles loaded for ${summaryParts.join(", ")}`,
            primaryCode,
            primaryCode
              ? LANGS.find((l) => l.code === primaryCode)?.name || primaryCode
              : undefined,
            {
              method: loadedCodes.length === 1 ? primaryMethod : undefined,
              cuesCount: primaryCode ? next[primaryCode]?.events?.length : undefined,
              details: primaryCode ? fetchDetailsByLang[primaryCode] : undefined,
            },
          );
          if (autoSpeakOnFetchRef.current) {
            const speakableLanguages = Object.keys(next).filter((lang) => lang !== baseLanguage);
            setSpoken((prev) => Array.from(new Set([...prev, ...speakableLanguages])));
          }
        }
      } finally {
        inFlightSubtitlesFetchesRef.current = Math.max(0, inFlightSubtitlesFetchesRef.current - 1);
        if (inFlightSubtitlesFetchesRef.current === 0) {
          setIsFetchingSubtitles(false);
        }
      }
    },
    [isAndroid, baseLanguage],
  );

  // [Experimental] Isolated state & handler for automate_clicking_on_subtitles (cleanly removable)
  const [experimentalSubtitleLang, setExperimentalSubtitleLang] = useState<string | undefined>(
    undefined,
  );
  const handleExperimentalSwitchSubtitleLanguage = useCallback(
    (langCode: string) => {
      setExperimentalSubtitleLang(langCode);
      setShown((prev) => (prev.includes(langCode) ? prev : [...prev, langCode]));
      setTargetLanguages((prev) => (prev.includes(langCode) ? prev : [...prev, langCode]));
      if (!tracks?.[langCode] && observedUrlRef.current) {
        attemptedRef.current.delete(`${observedUrlRef.current}|${langCode}`);
        void fetchFavoriteLanguageSubtitles([langCode], observedUrlRef.current);
      }
    },
    [tracks, fetchFavoriteLanguageSubtitles],
  );

  const handleFloatingFetchSingleLanguage = useCallback(
    async (code: string) => {
      const activeUrl = observedUrlRef.current;
      if (activeUrl) {
        attemptedRef.current.delete(`${activeUrl}|${code}`);
      }
      setFailedLangs((prev) => prev.filter((c) => c !== code));
      await fetchFavoriteLanguageSubtitles([code]);
    },
    [fetchFavoriteLanguageSubtitles],
  );

  const manualFetchFailed = () => {
    const url = observedUrlRef.current;
    const currentTargetOrder = targetLanguagesRef.current;
    // Determine the exact list of languages to be fetched next, strictly in the order of targetLanguages
    const toFetch = currentTargetOrder.filter(
      (code) =>
        (!tracksRef.current?.[code] || failedLangs.includes(code)) &&
        (!baseLanguage || code !== baseLanguage),
    );
    const finalLangs = toFetch.length > 0 ? toFetch : failedLangs;
    finalLangs.forEach((code) => attemptedRef.current.delete(`${url}|${code}`));
    void fetchFavoriteLanguageSubtitles(finalLangs, url);
  };

  const handleFetchAgain = useCallback(
    async (url: string, withSession: boolean, viaServer: boolean = false) => {
      const shell = nativeShell();
      const shouldUseServer = viaServer || useFetchServerRef.current;
      if (!shell && !shouldUseServer) return;
      let targetLang = "";
      try {
        const u = new URL(url, "https://www.youtube.com");
        targetLang = u.searchParams.get("tlang") || u.searchParams.get("lang") || "";
      } catch {
        const m = /[?&](?:tlang|lang)=([^&#]+)/.exec(url);
        if (m) targetLang = decodeURIComponent(m[1]);
      }
      const mode = url.includes("tlang=") ? "tlang" : "lang";

      let r: ExactFetchResult;
      if (shouldUseServer && fetchServerUrlRef.current) {
        const tracker = trackNetworkRequest(url, "GET", "server_proxy", {
          attemptMode: mode,
          attemptSend: "anon",
        });
        r = await fetchViaServer(fetchServerUrlRef.current, url);
        if (r.status === 200 && isValidJsonSubtitleResponse(r.body)) {
          tracker.complete(r.status, r.body);
        } else {
          tracker.fail(
            r.error || (r.status ? `HTTP ${r.status}` : "Server fetch failed"),
            r.status,
            r.body,
          );
        }
      } else {
        const send: SendMode = withSession ? "session" : "anon";
        const tracker = trackNetworkRequest(url, "GET", "native_bridge", {
          attemptMode: mode,
          attemptSend: send,
        });
        if (shell?.fetchTimedTextExactAsync || shell?.fetchTimedTextExact) {
          r = await nativeExactFetchAsync(shell, url, withSession);
        } else {
          await yieldToMainThread();
          r = {
            status: 200,
            body: shell ? shell.fetchTranslatedCaptionsWithUrl(url, targetLang, "json3") : "",
            sentUrl: url,
            send,
          };
        }
        if (r.status === 200 && isValidJsonSubtitleResponse(r.body)) {
          tracker.complete(r.status, r.body);
        } else {
          tracker.fail(
            r.error || (r.status ? `HTTP ${r.status}` : "Fetch failed"),
            r.status,
            r.body,
          );
        }
      }

      if (r.status === 200 && isValidJsonSubtitleResponse(r.body)) {
        if (targetLang) {
          const parsed = parseJson3(r.body);
          if (parsed) {
            if (videoId) saveCachedRawJson3(videoId, targetLang, r.body);
            setTracks((prev) => ({ ...prev, [targetLang]: parsed }));
            setShown((prev) => (prev.includes(targetLang) ? prev : [...prev, targetLang]));
            const fetchMethod: SubtitleFetchMethod =
              shouldUseServer && fetchServerUrlRef.current
                ? "server"
                : withSession
                  ? "session"
                  : "anon";
            speakFetchedLanguageName(targetLang, {
              method: fetchMethod,
              cuesCount: parsed.events?.length,
            });
            notifySubtitleFetch(
              "completed",
              buildSubtitleFetchAnnouncement({
                languageName: LANGS.find((l) => l.code === targetLang)?.name || targetLang,
                langCode: targetLang,
                method: fetchMethod,
              }),
              targetLang,
              LANGS.find((l) => l.code === targetLang)?.name || targetLang,
              {
                method: fetchMethod,
                cuesCount: parsed.events?.length,
                details: shouldUseServer ? "proxy" : withSession ? "session headers" : "anonymous",
              },
            );
          }
        }
      } else {
        notifySubtitleFetch("error", `Fetch failed (${r.status || "network error"})`, targetLang);
      }
    },
    [videoId, speakFetchedLanguageName],
  );

  const handleFetchAgainViaServer = useCallback(
    (url: string) => {
      void handleFetchAgain(url, false, true);
    },
    [handleFetchAgain],
  );

  const handleUseTheseSubtitles = useCallback(
    (url: string, rawBody: string) => {
      if (!isValidJsonSubtitleResponse(rawBody)) return;
      let target = "";
      try {
        const u = new URL(url, "https://www.youtube.com");
        target = u.searchParams.get("tlang") || u.searchParams.get("lang") || "";
      } catch {
        const m = /[?&](?:tlang|lang)=([^&#]+)/.exec(url);
        if (m) target = decodeURIComponent(m[1]);
      }
      if (!target) return;
      const json = parseJson3(rawBody);
      if (json) {
        if (videoId) saveCachedRawJson3(videoId, target, rawBody);
        setTracks((prev) => ({ ...prev, [target]: json }));
        setShown((prev) => (prev.includes(target) ? prev : [...prev, target]));
        if (new URL(url, "https://www.youtube.com").searchParams.has("tlang")) {
          setYoutubeTranslatedLanguages((prev) =>
            prev.includes(target) ? prev : [...prev, target],
          );
        }
        notifySubtitleFetch("completed", `Applied and cached subtitles for ${target}`, target);
      }
    },
    [videoId],
  );

  const handleTargetLanguagesChange = (newTargetLangs: string[]) => {
    const deduplicatedTargetLangs = Array.from(new Set(newTargetLangs));
    const removedLangs = targetLanguages.filter((l) => !deduplicatedTargetLangs.includes(l));
    const newlyAdded = deduplicatedTargetLangs.filter((lang) => !targetLanguages.includes(lang));

    // 1. Immediately prune failedLangs to only those still present in newTargetLangs
    setFailedLangs((prev) => prev.filter((lang) => deduplicatedTargetLangs.includes(lang)));

    // 2. When favorite languages are removed, remove all related instances:
    // - columns shown
    // - speech synthesis spoken list
    // - parsed subtitle tracks
    // - queue & attempted cache
    // - player instance configs & active player registry
    // - cached subtitle state
    if (removedLangs.length > 0) {
      setShown((prev) => prev.filter((code) => !removedLangs.includes(code)));
      setSpoken((prev) => prev.filter((code) => !removedLangs.includes(code)));
      setTracks((prev) => {
        if (!prev) return prev;
        const next = { ...prev };
        removedLangs.forEach((code) => {
          delete next[code];
        });
        return next;
      });

      const currentUrl = observedUrlRef.current;
      removedLangs.forEach((prevLang) => {
        const prevIdentity = subtitleLanguageIdentity(prevLang);
        processedDefaultFavsRef.current?.delete(prevLang);
        for (const code of Array.from(autoRemovedSpokenByBaseRef.current)) {
          if (subtitleLanguageIdentity(code) === prevIdentity) {
            autoRemovedSpokenByBaseRef.current.delete(code);
          }
        }
        subtitleRequestQueue.removeLanguage(prevLang);
        if (currentUrl) {
          attemptedRef.current.delete(`${currentUrl}|${prevLang}`);
        }
        if (videoId) {
          removeCachedTargetSubtitles(videoId, prevLang);
          removeVideoInstanceConfig(videoId, `lang_${prevLang}`);
        }
        multiVideoPlayerRegistry.unregister(`lang_${prevLang}`);
      });
    }

    setTargetLanguages(deduplicatedTargetLangs);
    setUserLearningLanguages(deduplicatedTargetLangs);
    setTargetLanguagesPreference(deduplicatedTargetLangs);
    if (videoId) {
      saveVideoSettings(videoId, { targetLanguages: deduplicatedTargetLangs });
    }
    if (newlyAdded.length > 0) {
      setShown((prev) => Array.from(new Set([...prev, ...newlyAdded])));
      // For any favorite language - by default do checkbox on for both options: present in table & tts-play
      setSpoken((prev) => Array.from(new Set([...prev, ...newlyAdded])));
      if (isAndroid) {
        setCaptionStatus(
          `Fetching live subtitles for added favorite language: ${newlyAdded.join(", ")}…`,
        );
        void fetchFavoriteLanguageSubtitles(newlyAdded);
      } else {
        // Web demo: auto enable "Speak" checkbox upon selection if autoSpeakOnFetch is true
        if (autoSpeakOnFetch) {
          setSpoken((prev) => Array.from(new Set([...prev, ...newlyAdded])));
        }
      }
    }
  };
  const [languageOrder, setLanguageOrder] = useState<string[]>(() => {
    const saved = getLanguageOrderPreference();
    const defaultCodes = LANGS.map((lang) => lang.code);
    if (saved.length === 0) return defaultCodes;
    const extra = defaultCodes.filter((c) => !saved.includes(c));
    return [...saved, ...extra];
  });
  const [ttsRatios, setTtsRatios] = useState<Record<string, number>>(() => {
    const saved = getTtsRatiosPreference();
    const defaults = Object.fromEntries(LANGS.map((lang) => [lang.code, 1]));
    return { ...defaults, ...saved };
  });
  const [ttsLanguageOrders, setTtsLanguageOrders] = useState<TtsLanguageOrders>(() =>
    getTtsLanguageOrdersPreference(),
  );
  const [primaryTtsLangState, setPrimaryTtsLangState] = useState<string>(() => {
    return getPrimaryTtsLang() || "";
  });
  const handlePrimaryTtsLangChange = useCallback((code: string) => {
    setPrimaryTtsLangState(code);
    setPrimaryTtsLang(code);
    setSpoken((prev) => (prev.includes(code) ? prev : [...prev, code]));
  }, []);

  const [ttsBlacklist, setTtsBlacklistState] = useState<string[]>(() => getTtsBlacklist());

  const handleToggleTtsBlacklist = useCallback(
    (langCode: string) => {
      const code = extractLanguageCodeString(langCode);
      if (!code) return;
      setTtsBlacklistState((prev) => {
        const isBl = isLanguageTtsBlacklisted(code, prev);
        const next = isBl
          ? prev.filter(
              (c) =>
                c.toLowerCase() !== code.toLowerCase() &&
                c.toLowerCase() !== (code === "iw" ? "he" : code === "he" ? "iw" : ""),
            )
          : [...prev, code];
        setTtsBlacklist(next);
        if (videoId) {
          saveVideoSettings(videoId, { ttsBlacklist: next });
        }
        return next;
      });
    },
    [videoId],
  );

  const [sectionOrder, setSectionOrderState] = useState<SectionOrder>(() =>
    getSectionOrderPreference(),
  );

  const [activeRatioCompositionId, setActiveRatioCompositionIdState] = useState<string>(() =>
    getActiveRatioCompositionId(),
  );
  const [newCompositionName, setNewCompositionName] = useState<string>("");
  const [storedCompositions, setStoredCompositions] = useState<LanguageRatioComposition[]>(() =>
    getStoredRatioCompositions(),
  );

  const primaryTtsLang = useMemo(() => {
    // The explicit is-primary column selection is the only way to define the tts-ratio absolute parent
    if (primaryTtsLangState) {
      return primaryTtsLangState;
    }
    const saved = getPrimaryTtsLang();
    if (saved) {
      return saved;
    }
    return spoken[0] || "en";
  }, [primaryTtsLangState, spoken]);

  const handleSelectRatioComposition = useCallback(
    (comp: LanguageRatioComposition) => {
      setActiveRatioCompositionIdState(comp.id);
      setActiveRatioCompositionId(comp.id);

      const nextFavs =
        comp.favoriteLanguages !== undefined
          ? Array.from(new Set(comp.favoriteLanguages.map(canonicalizeLangCode).filter(Boolean)))
          : undefined;
      const favsChanged =
        nextFavs !== undefined &&
        (nextFavs.length !== favoriteLanguages.length ||
          nextFavs.some((c, i) => c !== favoriteLanguages[i]));
      if (nextFavs !== undefined) {
        setFavoriteLanguagesState(nextFavs);
        setFavoriteLanguages(nextFavs);
      }

      const nextTargets =
        comp.targetLanguages !== undefined
          ? Array.from(new Set(comp.targetLanguages.map(canonicalizeLangCode).filter(Boolean)))
          : undefined;
      const targetsChanged =
        nextTargets !== undefined &&
        (nextTargets.length !== targetLanguages.length ||
          nextTargets.some((c, i) => c !== targetLanguages[i]));

      if (
        (comp.shown !== undefined || comp.spoken !== undefined) &&
        (favsChanged || targetsChanged)
      ) {
        suppressNextShownSpokenAutoSyncRef.current = true;
      }

      if (nextTargets !== undefined) {
        for (const l of [...(nextFavs ?? favoriteLanguages), ...nextTargets]) {
          processedDefaultFavsRef.current?.add(l);
        }
        setTargetLanguages(nextTargets);
        targetLanguagesRef.current = nextTargets;
        setUserLearningLanguages(nextTargets);
        setTargetLanguagesPreference(nextTargets);
        if (videoId) {
          saveVideoSettings(videoId, { targetLanguages: nextTargets });
        }
        setFailedLangs((prev) => prev.filter((lang) => nextTargets.includes(lang)));
        if (typeof window !== "undefined") {
          try {
            const params = new URLSearchParams(window.location.search);
            if (nextTargets.length > 0) {
              params.set("target_lang", nextTargets.join(","));
            } else {
              params.delete("target_lang");
            }
            params.delete("Target_langs");
            params.delete("target_langs");
            const qs = params.toString();
            const nextUrl = window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash;
            window.history.replaceState(window.history.state ?? null, "", nextUrl);
          } catch {
            // ignore
          }
        }
      }

      if (comp.shown !== undefined) {
        const cleanShown = Array.from(
          new Set(comp.shown.map(canonicalizeLangCode).filter(Boolean)),
        );
        setShown(cleanShown);
        saveShownLanguagesPreference(cleanShown);
      } else if (nextTargets !== undefined || nextFavs !== undefined) {
        const fallbackShown = Array.from(
          new Set([...(nextFavs ?? favoriteLanguages), ...(nextTargets ?? targetLanguages)]),
        );
        setShown(fallbackShown);
        saveShownLanguagesPreference(fallbackShown);
      }

      if (comp.spoken !== undefined) {
        const cleanSpoken = Array.from(
          new Set(comp.spoken.map(canonicalizeLangCode).filter(Boolean)),
        );
        setSpoken(cleanSpoken);
        saveSpokenLanguagesPreference(cleanSpoken);
      } else if (nextTargets !== undefined || nextFavs !== undefined) {
        const fallbackSpoken = Array.from(
          new Set([...(nextFavs ?? favoriteLanguages), ...(nextTargets ?? targetLanguages)]),
        );
        setSpoken(fallbackSpoken);
        saveSpokenLanguagesPreference(fallbackSpoken);
      }

      if (comp.baseLanguage) {
        const nextBase = canonicalizeLangCode(comp.baseLanguage) || comp.baseLanguage;
        const normSelected = nextBase === "iw" ? "he" : nextBase;
        const normKing = kingOfCommaLang === "iw" ? "he" : kingOfCommaLang;
        if (normKing && normSelected === normKing) {
          setManualBaseOverrideVideoId("");
        } else {
          setManualBaseOverrideVideoId(videoId);
        }
        setExplicitBaseLanguage(nextBase);
        setDefaultLanguage(nextBase);
        setBaseLanguagePreference(nextBase);
        setMotherTongueLanguage(nextBase, false);
      }

      const effectivePrimaryTts =
        comp.primaryTtsLang !== undefined ? comp.primaryTtsLang : primaryTtsLangState;
      if (comp.primaryTtsLang !== undefined) {
        setPrimaryTtsLangState(comp.primaryTtsLang);
        setPrimaryTtsLang(comp.primaryTtsLang);
      }

      if (comp.languageOrder !== undefined && comp.languageOrder.length > 0) {
        const defaultCodes = LANGS.map((l) => l.code);
        const cleanedOrder = Array.from(
          new Set(comp.languageOrder.map(canonicalizeLangCode).filter(Boolean)),
        );
        const mergedOrder = [
          ...cleanedOrder,
          ...defaultCodes.filter((c) => !cleanedOrder.includes(c)),
        ];
        setLanguageOrder(mergedOrder);
        saveLanguageOrderPreference(mergedOrder);
      }

      const effectiveFavs = nextFavs ?? favoriteLanguages;
      const effectiveTargets = nextTargets ?? targetLanguages;
      const effectiveBase = comp.baseLanguage || baseLanguage;
      const targetLangs = Array.from(
        new Set(
          [
            ...LANGS.map((l) => l.code),
            effectiveBase,
            effectivePrimaryTts,
            ...effectiveFavs,
            ...effectiveTargets,
            ...Object.keys(comp.ratios || {}),
          ].filter(Boolean),
        ),
      );
      const nextRatios = resolveCompositionRatios(comp, targetLangs, effectivePrimaryTts);
      setTtsRatios((prev) => ({ ...prev, ...nextRatios }));
      saveAllTtsRatiosPreference(nextRatios);

      // Restore profile extensions if present
      if (
        typeof comp.maxWordsPerSentence === "number" ||
        typeof comp.skipIncompleteSentences === "boolean"
      ) {
        setSimpleParserConfig((prev) => {
          const next = {
            ...prev,
            ...(typeof comp.maxWordsPerSentence === "number" && comp.maxWordsPerSentence > 0
              ? { maxWordsPerSentence: comp.maxWordsPerSentence }
              : {}),
            ...(typeof comp.skipIncompleteSentences === "boolean"
              ? { skipIncompleteSentences: comp.skipIncompleteSentences }
              : {}),
          };
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem("yt_simple_parser_config", JSON.stringify(next));
            } catch {
              // ignore
            }
          }
          return next;
        });
      }
      if (typeof comp.maxWordsPerSentence === "number" && comp.maxWordsPerSentence > 0) {
        saveLearningGoalsMaxWords(comp.maxWordsPerSentence);
      }
      if (typeof comp.skipIncompleteSentences === "boolean") {
        saveLearningGoalsSkipIncomplete(comp.skipIncompleteSentences);
      }

      if (comp.languageMaxWords !== undefined) {
        const nextLangMax = { ...comp.languageMaxWords };
        saveAllLearningGoalsLanguageMaxWords(nextLangMax);
        setLanguageMaxWords(nextLangMax);
        languageMaxWordsRef.current = nextLangMax;
      }
      if (comp.languageSkipIncomplete !== undefined) {
        const nextLangSkip = { ...comp.languageSkipIncomplete };
        saveAllLearningGoalsLanguageSkipIncomplete(nextLangSkip);
        setLanguageSkipIncomplete(nextLangSkip);
        languageSkipIncompleteRef.current = nextLangSkip;
      }

      if (comp.sectionOrder) {
        setSectionOrderState(comp.sectionOrder);
        st.current.sectionOrder = comp.sectionOrder;
        saveSectionOrderPreference(comp.sectionOrder);
      }

      let nextRates: Record<string, number> | undefined;
      if (comp.rates !== undefined) {
        nextRates = {
          ...Object.fromEntries(
            LANGS.map((lang) => [lang.code, getDefaultLanguageTtsRate(lang.code)] as const),
          ),
          ...comp.rates,
        };
        setRates(nextRates);
        saveAllTtsRatesPreference(nextRates);
      }

      let nextVolumes: Record<string, number> | undefined;
      if (comp.volumes !== undefined) {
        nextVolumes = {
          ...Object.fromEntries(LANGS.map((lang) => [lang.code, 1.0] as const)),
          ...comp.volumes,
        };
        setTtsVolumes(nextVolumes);
        saveAllTtsVolumesPreference(nextVolumes);
      }

      if (comp.ttsLanguageOrders !== undefined) {
        const nextOrders = { ...comp.ttsLanguageOrders };
        setTtsLanguageOrders(nextOrders);
        saveTtsLanguageOrdersPreference(nextOrders);
      }

      if (comp.ttsBlacklist !== undefined) {
        const nextBlacklist = [...comp.ttsBlacklist];
        setTtsBlacklistState(nextBlacklist);
        setTtsBlacklist(nextBlacklist);
      }

      if (comp.zeroKnowledgeLangs !== undefined) {
        const nextZk = { ...comp.zeroKnowledgeLangs };
        setZeroKnowledgeMap(nextZk);
        setAllZeroKnowledgeInLang(nextZk);
      }

      if (comp.pickWordStrategy !== undefined) {
        setPickWordStrategy(comp.pickWordStrategy);
        setPickWordStrategyState(comp.pickWordStrategy);
      }

      if (comp.perLanguagePickWordStrategies !== undefined) {
        setAllPerLanguagePickWordStrategies(comp.perLanguagePickWordStrategies);
      }

      if (comp.wordTranslationLanguage !== undefined) {
        setWordTranslationLanguagePreference(comp.wordTranslationLanguage);
        setWordTranslationLang(getWordTranslationLanguagePreference());
      }

      if (videoId) {
        saveVideoSettings(
          videoId,
          {
            targetLanguages: effectiveTargets,
            ttsBlacklist: comp.ttsBlacklist,
            sourceLang: comp.baseLanguage,
            ttsRatios: nextRatios,
            maxWordsPerSentence: comp.maxWordsPerSentence,
            skipIncompleteSentences: comp.skipIncompleteSentences,
            ttsRates: nextRates,
            ttsVolumes: nextVolumes,
            ttsLanguageOrders: comp.ttsLanguageOrders,
          },
          { replaceMaps: true },
        );
      }
      notifySubtitleFetch("completed", `Applied profile "${comp.name}"`, comp.id);
    },
    [
      baseLanguage,
      favoriteLanguages,
      kingOfCommaLang,
      primaryTtsLangState,
      targetLanguages,
      videoId,
    ],
  );

  const handleSaveComposition = useCallback(
    (customName?: string) => {
      const targetName = (customName || newCompositionName).trim();
      if (!targetName) return;
      try {
        const saved = saveRatioComposition(targetName, ttsRatios, {
          maxWordsPerSentence: simpleParserConfig.maxWordsPerSentence,
          skipIncompleteSentences: simpleParserConfig.skipIncompleteSentences,
          sectionOrder,
          rates,
          volumes: ttsVolumes,
          ttsLanguageOrders,
          favoriteLanguages,
          targetLanguages,
          baseLanguage: explicitBaseLanguage || baseLanguage,
          primaryTtsLang: primaryTtsLangState || primaryTtsLang,
          languageOrder,
          ttsBlacklist,
          zeroKnowledgeLangs: zeroKnowledgeMap,
          pickWordStrategy: pickWordStrategyState,
          perLanguagePickWordStrategies: getAllPerLanguagePickWordStrategies(),
          languageMaxWords,
          languageSkipIncomplete,
          shown,
          spoken,
          wordTranslationLanguage: wordTranslationLang,
        });
        saveLanguageOrderPreference(languageOrder);
        saveShownLanguagesPreference(shown);
        saveSpokenLanguagesPreference(spoken);
        setStoredCompositions(getStoredRatioCompositions());
        setActiveRatioCompositionIdState(saved.id);
        setNewCompositionName("");
        notifySubtitleFetch("completed", `Saved profile "${saved.name}"!`, saved.id);
      } catch (err: unknown) {
        console.warn("Save learning profile error:", err);
      }
    },
    [
      newCompositionName,
      ttsRatios,
      simpleParserConfig.maxWordsPerSentence,
      simpleParserConfig.skipIncompleteSentences,
      sectionOrder,
      rates,
      ttsVolumes,
      ttsLanguageOrders,
      favoriteLanguages,
      targetLanguages,
      explicitBaseLanguage,
      baseLanguage,
      primaryTtsLangState,
      primaryTtsLang,
      languageOrder,
      ttsBlacklist,
      zeroKnowledgeMap,
      pickWordStrategyState,
      languageMaxWords,
      languageSkipIncomplete,
      shown,
      spoken,
      wordTranslationLang,
    ],
  );

  const handleUpdateRatioComposition = useCallback(
    (id: string, updates: Partial<LanguageRatioComposition>) => {
      try {
        const payload: Parameters<typeof updateRatioComposition>[1] = {
          ...updates,
          ratios: updates.ratios ?? ttsRatios,
          rates: updates.rates ?? rates,
          volumes: updates.volumes ?? ttsVolumes,
          sectionOrder: updates.sectionOrder ?? sectionOrder,
          maxWordsPerSentence:
            updates.maxWordsPerSentence !== undefined
              ? updates.maxWordsPerSentence
              : simpleParserConfig.maxWordsPerSentence,
          skipIncompleteSentences:
            updates.skipIncompleteSentences !== undefined
              ? updates.skipIncompleteSentences
              : simpleParserConfig.skipIncompleteSentences,
          ttsLanguageOrders: updates.ttsLanguageOrders ?? ttsLanguageOrders,
          favoriteLanguages: updates.favoriteLanguages ?? favoriteLanguages,
          targetLanguages: updates.targetLanguages ?? targetLanguages,
          baseLanguage:
            updates.baseLanguage !== undefined
              ? updates.baseLanguage
              : explicitBaseLanguage || baseLanguage,
          primaryTtsLang:
            updates.primaryTtsLang !== undefined
              ? updates.primaryTtsLang
              : primaryTtsLangState || primaryTtsLang,
          languageOrder: updates.languageOrder ?? languageOrder,
          ttsBlacklist: updates.ttsBlacklist ?? ttsBlacklist,
          zeroKnowledgeLangs: updates.zeroKnowledgeLangs ?? zeroKnowledgeMap,
          pickWordStrategy: updates.pickWordStrategy ?? pickWordStrategyState,
          perLanguagePickWordStrategies:
            updates.perLanguagePickWordStrategies ?? getAllPerLanguagePickWordStrategies(),
          languageMaxWords: updates.languageMaxWords ?? languageMaxWords,
          languageSkipIncomplete: updates.languageSkipIncomplete ?? languageSkipIncomplete,
          shown: updates.shown ?? shown,
          spoken: updates.spoken ?? spoken,
          wordTranslationLanguage:
            updates.wordTranslationLanguage !== undefined
              ? updates.wordTranslationLanguage
              : wordTranslationLang,
        };
        const updated = updateRatioComposition(id, payload);
        if (updated) {
          saveLanguageOrderPreference(updated.languageOrder ?? languageOrder);
          saveShownLanguagesPreference(updated.shown ?? shown);
          saveSpokenLanguagesPreference(updated.spoken ?? spoken);
          setStoredCompositions(getStoredRatioCompositions());
          notifySubtitleFetch("completed", `Updated profile "${updated.name}"!`, updated.id);
        }
      } catch (err: unknown) {
        console.warn("Update learning profile error:", err);
      }
    },
    [
      ttsRatios,
      rates,
      ttsVolumes,
      sectionOrder,
      simpleParserConfig.maxWordsPerSentence,
      simpleParserConfig.skipIncompleteSentences,
      ttsLanguageOrders,
      favoriteLanguages,
      targetLanguages,
      explicitBaseLanguage,
      baseLanguage,
      primaryTtsLangState,
      primaryTtsLang,
      languageOrder,
      ttsBlacklist,
      zeroKnowledgeMap,
      pickWordStrategyState,
      languageMaxWords,
      languageSkipIncomplete,
      shown,
      spoken,
      wordTranslationLang,
    ],
  );

  const handleDuplicateRatioComposition = useCallback((id: string) => {
    try {
      const duplicated = duplicateRatioComposition(id);
      if (duplicated) {
        setStoredCompositions(getStoredRatioCompositions());
        setActiveRatioCompositionIdState(duplicated.id);
        notifySubtitleFetch("completed", `Duplicated profile "${duplicated.name}"!`, duplicated.id);
      }
    } catch (err: unknown) {
      console.warn("Duplicate learning profile error:", err);
    }
  }, []);

  const handleDeleteRatioComposition = useCallback(
    (id: string) => {
      deleteRatioComposition(id);
      setStoredCompositions(getStoredRatioCompositions());
      if (activeRatioCompositionId === id) {
        setActiveRatioCompositionIdState("builtin_equal_1_1");
      }
    },
    [activeRatioCompositionId],
  );
  const handleTtsLanguageOrderChange = useCallback((languageCode: string, order: SectionOrder) => {
    setTtsLanguageOrders((current) => ({ ...current, [languageCode]: order }));
    setTtsLanguageOrderPreference(languageCode, order);
  }, []);
  const handleSectionOrderChange = useCallback((newOrder: SectionOrder) => {
    setSectionOrderState(newOrder);
    saveSectionOrder(newOrder);
  }, []);

  const [playerToggledLanguages, setPlayerToggledLanguages] = useState<string[]>([]);
  const [activePlayerCaptionLang, setActivePlayerCaptionLang] = useState<string>("");
  const activePlayerCaptionLangRef = useRef<string>("");

  const handlePlayerCaptionToggled = useCallback(
    (langCode: string) => {
      if (!langCode) return;
      activePlayerCaptionLangRef.current = langCode;
      setActivePlayerCaptionLang(langCode);
      setPlayerToggledLanguages((prev) => (prev.includes(langCode) ? prev : [...prev, langCode]));
      if (videoId) {
        addDefaultSubtitleLanguage(videoId, langCode);
        setDefaultSubtitleLanguages((prev) =>
          prev.includes(langCode) ? prev : [...prev, langCode],
        );
        if (!tracksRef.current?.[langCode] && videoId === JSON3_DEMO_VIDEO_ID) {
          void fetch(`/fixtures/${videoId}/${langCode}.json`)
            .then((res) => (res.ok ? res.text() : null))
            .then((raw) => {
              if (raw && isValidJsonSubtitleResponse(raw)) {
                const parsed = parseJson3(raw);
                if (parsed) {
                  setTracks((prev) => ({ ...prev, [langCode]: parsed }));
                  setShown((prev) => (prev.includes(langCode) ? prev : [langCode, ...prev]));
                }
              }
            })
            .catch(() => {});
        }
      }
    },
    [videoId],
  );

  const handleTogglePlayerCaptionTrack = useCallback(
    (langCode: string) => {
      try {
        const isCurrentlyActive =
          activePlayerCaptionLang === langCode || playerToggledLanguages.includes(langCode);
        if (isCurrentlyActive) {
          player.current?.setOption?.("captions", "track", {});
          activePlayerCaptionLangRef.current = "";
          setActivePlayerCaptionLang("");
          setPlayerToggledLanguages((prev) => prev.filter((c) => c !== langCode));
        } else {
          player.current?.setOption?.("captions", "track", { languageCode: langCode });
          activePlayerCaptionLangRef.current = langCode;
          setActivePlayerCaptionLang(langCode);
          setPlayerToggledLanguages((prev) =>
            prev.includes(langCode) ? prev : [...prev, langCode],
          );
          if (videoId && langCode) {
            addDefaultSubtitleLanguage(videoId, langCode);
            setDefaultSubtitleLanguages((prev) =>
              prev.includes(langCode) ? prev : [...prev, langCode],
            );
          }
        }
      } catch (err: unknown) {
        logError("Player", "Failed to toggle player caption track", {
          langCode,
          error: String(err),
        });
      }
    },
    [activePlayerCaptionLang, playerToggledLanguages, videoId],
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as unknown as Record<string, unknown>).__handlePlayerCaptionToggled =
        handlePlayerCaptionToggled;
      (window as unknown as Record<string, unknown>).__handleTogglePlayerCaptionTrack =
        handleTogglePlayerCaptionTrack;
      (window as unknown as Record<string, unknown>).__setPrimaryTtsLang =
        handlePrimaryTtsLangChange;
      (window as unknown as Record<string, unknown>).__toggleTtsBlacklist =
        handleToggleTtsBlacklist;
      (window as unknown as Record<string, unknown>).__getTtsBlacklist = () => ttsBlacklist;
    }
  }, [
    handlePlayerCaptionToggled,
    handleTogglePlayerCaptionTrack,
    handlePrimaryTtsLangChange,
    handleToggleTtsBlacklist,
    ttsBlacklist,
  ]);

  const lastSyncedPrimaryTtsLangRef = useRef<string>("");
  useEffect(() => {
    if (primaryTtsLang && lastSyncedPrimaryTtsLangRef.current !== primaryTtsLang) {
      lastSyncedPrimaryTtsLangRef.current = primaryTtsLang;
      setPrimaryTtsLang(primaryTtsLang);
    }
  }, [primaryTtsLang]);

  useEffect(() => {
    if (!videoId) return;
    const settings = loadVideoSettings(videoId);
    if (
      settings?.targetLanguages &&
      Array.isArray(settings.targetLanguages) &&
      settings.targetLanguages.length > 0
    ) {
      const savedLangs = settings.targetLanguages.map((l: unknown) =>
        typeof l === "string" ? l : (l as { code: string }).code,
      );
      const urlParams =
        typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const urlTargets = urlParams
        ? extractTargetLanguagesFromParams(urlParams).map(canonicalizeLangCode).filter(Boolean)
        : [];
      const mergedLangs =
        urlTargets.length > 0 ? Array.from(new Set([...urlTargets, ...savedLangs])) : savedLangs;
      setTargetLanguages((curr) => {
        if (curr.length === mergedLangs.length && curr.every((c, i) => c === mergedLangs[i])) {
          return curr;
        }
        return mergedLangs;
      });
    } else {
      const favs = getFavoriteLanguages();
      if (favs.length > 0) {
        setTargetLanguages((curr) => {
          const urlParams =
            typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
          const urlTargets = urlParams
            ? extractTargetLanguagesFromParams(urlParams).map(canonicalizeLangCode).filter(Boolean)
            : [];
          let next = favs;
          if (urlTargets.length > 0) {
            const missing = urlTargets.filter(
              (clean) => !favs.some((f) => f.toLowerCase() === clean.toLowerCase()),
            );
            if (missing.length > 0) {
              next = [...missing, ...favs];
            }
          }
          const currExtras = curr.filter((c) => !favs.includes(c));
          if (currExtras.length > 0) {
            next = Array.from(new Set([...currExtras, ...next]));
          }
          if (curr.length === next.length && curr.every((c, i) => c === next[i])) {
            return curr;
          }
          return next;
        });
      }
    }

    // Preserve learning goals & per-language settings from global preferences
    const globalBlacklist = getTtsBlacklist();
    if (
      settings?.ttsBlacklist &&
      Array.isArray(settings.ttsBlacklist) &&
      settings.ttsBlacklist.length > 0
    ) {
      setTtsBlacklistState(settings.ttsBlacklist);
    } else {
      setTtsBlacklistState(globalBlacklist);
    }

    const globalRatios = getTtsRatiosPreference();
    setTtsRatios((curr) => {
      const baseDefaults = Object.fromEntries(LANGS.map((lang) => [lang.code, 1]));
      return {
        ...baseDefaults,
        ...globalRatios,
        ...curr,
        ...(settings?.ttsRatios || {}),
      };
    });

    const globalRates = getTtsRatesPreference();
    setRates((curr) => {
      const baseDefaults = Object.fromEntries(
        LANGS.map((lang) => [lang.code, getDefaultLanguageTtsRate(lang.code)] as const),
      );
      return {
        ...baseDefaults,
        ...globalRates,
        ...curr,
        ...(settings?.ttsRates || {}),
      };
    });

    const globalVolumes = getTtsVolumesPreference();
    setTtsVolumes((curr) => {
      const baseDefaults = Object.fromEntries(LANGS.map((lang) => [lang.code, 1.0] as const));
      return {
        ...baseDefaults,
        ...globalVolumes,
        ...curr,
        ...(settings?.ttsVolumes || {}),
      };
    });

    const globalOrders = getTtsLanguageOrdersPreference();
    if (settings?.ttsLanguageOrders) {
      setTtsLanguageOrders((curr) => ({
        ...globalOrders,
        ...(settings.ttsLanguageOrders as TtsLanguageOrders),
      }));
    } else {
      setTtsLanguageOrders(globalOrders);
    }

    try {
      const savedVoices = JSON.parse(localStorage.getItem("yt_tts_voice_selections_v1") || "{}");
      if (savedVoices && typeof savedVoices === "object") {
        setVoiceSelections((curr) => ({
          ...curr,
          ...savedVoices,
          ...(settings?.voiceSelections || {}),
        }));
      }
    } catch {
      // ignore
    }

    const savedMaxWords = getLearningGoalsMaxWords();
    const savedSkipIncomplete = getLearningGoalsSkipIncomplete();
    setSimpleParserConfig((prev) => ({
      ...prev,
      maxWordsPerSentence:
        typeof settings?.maxWordsPerSentence === "number" &&
        Number.isFinite(settings.maxWordsPerSentence) &&
        settings.maxWordsPerSentence > 0
          ? settings.maxWordsPerSentence
          : savedMaxWords > 0
            ? savedMaxWords
            : prev.maxWordsPerSentence > 0
              ? prev.maxWordsPerSentence
              : 10,
      skipIncompleteSentences:
        typeof settings?.skipIncompleteSentences === "boolean"
          ? settings.skipIncompleteSentences
          : (savedSkipIncomplete ?? prev.skipIncompleteSentences),
    }));
  }, [videoId]);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [theme, setTheme] = useState<Theme>("dark-blue");
  const [accentPalette] = useState<AccentPaletteId>(() => getSavedAccentPalette());
  const [accentBgOpacity] = useState<number>(() => getSavedAccentBgOpacity());
  useEffect(() => {
    applyAccentPalette(accentPalette);
  }, [accentPalette]);
  useEffect(() => {
    applyAccentBgOpacity(accentBgOpacity);
  }, [accentBgOpacity]);
  const themeWasSelectedRef = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [pauseMode, setPauseMode] = useState(true);
  const [audioTrackMode, setAudioTrackModeState] = useState(() =>
    typeof window !== "undefined" ? getAudioTrackMode() : false,
  );
  const [activeSwiperIndex, setActiveSwiperIndex] = useState(0);
  const secondaryPlayerHosts = useRef<Map<string, HTMLDivElement>>(new Map());
  const secondaryPlayers = useRef<Map<string, YTPlayerLike>>(new Map());

  const videoInstances = useMemo(() => {
    if (!audioTrackMode) {
      return computeVideoInstances([], LANGS, videoId);
    }
    return computeVideoInstances(spoken, LANGS, videoId);
  }, [audioTrackMode, spoken, videoId]);

  const onAudioTrackModeChange = (enabled: boolean) => {
    setAudioTrackModeState(enabled);
    setAudioTrackMode(enabled);
  };
  const [disableScrolling, setDisableScrollingState] = useState(() =>
    typeof window !== "undefined"
      ? getAutoScrollSetting()
        ? false
        : getDisableScrollingSetting()
      : true,
  );
  const onDisableScrollingChange = (disabled: boolean) => {
    setDisableScrollingState(disabled);
    setDisableScrollingSetting(disabled);
    if (disabled) {
      setAutoFocusState(false);
      setAutoScrollSetting(false);
    } else if (!disableAutoFocus) {
      autoScrollToggleBypassUntilRef.current = Date.now() + 800;
      resetUserInteractionTimestamp();
      setAutoFocusState(true);
      setAutoScrollSetting(true);
    }
  };
  const [disableAutoFocus, setDisableAutoFocusState] = useState(() =>
    typeof window !== "undefined" ? getDisableAutoFocusSetting() : true,
  );
  const onDisableAutoFocusChange = (disabled: boolean) => {
    setDisableAutoFocusState(disabled);
    setDisableAutoFocusSetting(disabled);
    if (disabled) {
      setAutoFocusState(false);
      setAutoScrollSetting(false);
    } else if (!disableScrolling) {
      autoScrollToggleBypassUntilRef.current = Date.now() + 800;
      resetUserInteractionTimestamp();
      setAutoFocusState(true);
      setAutoScrollSetting(true);
    }
  };
  const autoScrollToggleBypassUntilRef = useRef<number>(0);
  const userInteractionResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [autoScrollCooldownEpoch, setAutoScrollCooldownEpoch] = useState(0);
  const [autoFocus, setAutoFocusState] = useState(() =>
    typeof window !== "undefined" ? getAutoScrollSetting() : false,
  );
  const onAutoFocusChange = useCallback((enabled: boolean) => {
    if (enabled) {
      autoScrollToggleBypassUntilRef.current = Date.now() + 800;
      resetUserInteractionTimestamp();
      if (userInteractionResumeTimerRef.current) {
        clearTimeout(userInteractionResumeTimerRef.current);
        userInteractionResumeTimerRef.current = null;
      }
    }
    setAutoFocusState(enabled);
    setAutoScrollSetting(enabled);
    setDisableScrollingState(!enabled);
    setDisableScrollingSetting(!enabled);
    setDisableAutoFocusState(!enabled);
    setDisableAutoFocusSetting(!enabled);
  }, []);
  const handleFloatingToggleAutoScroll = useCallback(() => {
    onAutoFocusChange(!autoFocus);
  }, [autoFocus, onAutoFocusChange]);
  const [isTtsPlayEnabled, setIsTtsPlayEnabled] = useState<boolean>(() =>
    typeof window !== "undefined" ? (loadAppSettings().autoPlayTTS ?? true) : true,
  );
  const onTtsPlayEnabledChange = useCallback(
    (enabled: boolean) => {
      setIsTtsPlayEnabled(enabled);
      if (st.current) {
        st.current.isTtsPlayEnabled = enabled;
      }
      let targetRowIdxForImmediateSpeech = -1;
      if (enabled) {
        unlockTtsAudioPlayback();
        setPauseMode(true);
        if (st.current) {
          st.current.pauseMode = true;
        }
        // Always clear stale setup pause when user explicitly enables TTS-Play
        if (st.current?.isSetupPaused) {
          setIsSetupPaused(false);
          st.current.isSetupPaused = false;
          setupPauseActivatedAtRef.current = 0;
        }
        setPauseReason((prev) =>
          prev === "Paused for setup" || prev === "Paused by user" ? null : prev,
        );
        if (!speakingLangRef.current) {
          busy.current = false;
          isPausedForTtsRef.current = false;
        }
        userExplicitlyPausedRef.current = false;

        // Recover an active speakable target language if spoken is empty or lacks speakable targets
        const curBaseLang = st.current?.baseLanguage || "";
        const curBlacklist = st.current?.ttsBlacklist || [];
        const curOrdered = st.current?.orderedLangs || [];
        const curSpoken = st.current?.spoken || [];
        const curRows = st.current?.rows || [];
        const hasSpeakableSelected = hasSpeakableTtsSelection(
          curOrdered.map((language) => language.code),
          curSpoken,
          curBaseLang,
          curBlacklist,
        );
        if (!hasSpeakableSelected) {
          const recoveredCode = recoverSpeakableTargetCode({
            preferredTargets: targetLanguagesRef.current || [],
            orderedCodes: curOrdered.map((l) => l.code),
            baseLanguage: curBaseLang,
            blacklist: curBlacklist,
            hasTextForCode:
              curRows.length > 0
                ? (code) => curRows.some((r) => Boolean(subtitleTextForColumn(r, code)?.trim()))
                : undefined,
          });
          if (recoveredCode) {
            const nextSpoken = Array.from(new Set([...curSpoken, recoveredCode]));
            setSpoken(nextSpoken);
            if (st.current) {
              st.current.spoken = nextSpoken;
            }
          }
        }

        // Clear current-row blocks so re-enabling TTS-Play speaks the current row immediately
        const pInst = player.current || multiVideoPlayerRegistry.get("primary");
        const curSec = pInst?.getCurrentTime?.();
        const curMs =
          typeof curSec === "number" && Number.isFinite(curSec) ? curSec * 1000 : lastMs.current;
        if (curRows.length > 0) {
          const exactIdx = findRowIndexAtTimeMs(curRows, curMs);
          targetRowIdxForImmediateSpeech =
            exactIdx >= 0
              ? exactIdx
              : lastRow.current >= 0 && lastRow.current < curRows.length
                ? lastRow.current
                : 0;
          const targetRow = curRows[targetRowIdxForImmediateSpeech];
          if (targetRow) {
            const sectionId = getPlaybackSectionId(targetRow);
            playedTtsRecords.current.delete(sectionId);
            playedTtsLanguageRecords.current.delete(sectionId);
            handledTtsFirstSections.current.delete(sectionId);
            handledVideoFirstSections.current.delete(sectionId);
            setPlayedRecordsCount(playedTtsRecords.current.size);
          }
        }
      }
      const currentSettings = loadAppSettings();
      saveAppSettings({
        ...currentSettings,
        autoPlayTTS: enabled,
      });
      logStateMachineAction("TTS_PLAY_TOGGLED", {
        videoId,
        enabled,
      });
      if (enabled) {
        if (targetRowIdxForImmediateSpeech >= 0) {
          void triggerImmediateCurrentRowTtsRef.current?.(targetRowIdxForImmediateSpeech);
        }
      } else {
        const wasPausedForTts = isPausedForTtsRef.current;
        cancelSpeech();
        busy.current = false;
        isPausedForTtsRef.current = false;
        setSpeakingLang(null);
        setSpeakingRow(-1);
        setSpeechProgress(null);
        setPauseReason((prev) =>
          prev && prev !== "Paused by user" && prev !== "Paused for setup" ? null : prev,
        );
        if (wasPausedForTts && !userExplicitlyPausedRef.current && !st.current?.isSetupPaused) {
          try {
            player.current?.playVideo?.();
            setIsVideoPlaying(true);
          } catch {
            // ignore
          }
        }
      }
    },
    [videoId],
  );
  const handleFloatingToggleTtsPlay = useCallback(() => {
    onTtsPlayEnabledChange(!isTtsPlayEnabled);
  }, [isTtsPlayEnabled, onTtsPlayEnabledChange]);
  const onDebugModeChange = (enabled: boolean) => {
    setDebugModeState(enabled);
    setDeveloperModeEnabled(enabled);
    setDebugModeSetting(enabled);
    if (!enabled) {
      setNetworkInspectorOpen(false);
      setCurrentAccordionStage((stage) => (stage === 6 ? 1 : stage));
      setActiveTopTab((tab) => (tab === "playground" || tab === "ai-punctuation" ? "viewer" : tab));
    }
  };
  const handleToggleDebugMode = useCallback(() => {
    setDebugModeState((prev) => {
      const next = !prev;
      setDeveloperModeEnabled(next);
      setDebugModeSetting(next);
      if (!next) {
        setNetworkInspectorOpen(false);
        setCurrentAccordionStage((stage) => (stage === 6 ? 1 : stage));
        setActiveTopTab((tab) =>
          tab === "playground" || tab === "ai-punctuation" ? "viewer" : tab,
        );
      }
      return next;
    });
  }, []);

  const [bgDiversity] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem("yt_bg_diversity_mode") === "true";
      } catch {
        return false;
      }
    }
    return false;
  });
  const [onDemandTranslations, setOnDemandTranslations] = useState<
    Record<string, Record<number, string>>
  >({});
  const parserTranslationGeneration = useRef(0);
  const handleSimpleParserConfigChange = useCallback(
    (config: SimpleParserConfig) => {
      parserTranslationGeneration.current += 1;
      clearOnDemandTranslations(videoId);
      setOnDemandTranslations({});
      setSimpleParserConfig(config);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("yt_simple_parser_config", JSON.stringify(config));
        } catch {
          // ignore
        }
      }
      if (typeof config.maxWordsPerSentence === "number") {
        saveLearningGoalsMaxWords(config.maxWordsPerSentence);
      }
      if (typeof config.skipIncompleteSentences === "boolean") {
        saveLearningGoalsSkipIncomplete(config.skipIncompleteSentences);
      }
    },
    [videoId],
  );
  const allPunctuationEnabled = Boolean(
    simpleParserConfig.splitOnDot &&
    simpleParserConfig.splitOnQuestion &&
    simpleParserConfig.splitOnExclamation &&
    simpleParserConfig.splitOnComma &&
    simpleParserConfig.splitOnColonSemicolon &&
    simpleParserConfig.splitIntraCue &&
    simpleParserConfig.shortCompleteSentences &&
    selectedCriteria.includes("sentence") &&
    criteriaSettings.sentence.includeCommas &&
    criteriaSettings.sentence.splitIntraCue,
  );
  const handleCheckAllPunctuation = useCallback(() => {
    handleSimpleParserConfigChange({
      ...simpleParserConfig,
      enabled: true,
      splitOnDot: true,
      splitOnQuestion: true,
      splitOnExclamation: true,
      splitOnComma: true,
      splitOnColonSemicolon: true,
      splitIntraCue: true,
      shortCompleteSentences: true,
    });
    const nextCriteria: CriteriaId[] = selectedCriteria.includes("sentence")
      ? selectedCriteria
      : [...selectedCriteria, "sentence"];
    const nextSettings: CriteriaGroupSettings = {
      ...criteriaSettings,
      sentence: {
        ...criteriaSettings.sentence,
        includeCommas: true,
        splitIntraCue: true,
      },
    };
    setSelectedCriteria(nextCriteria);
    setCriteriaSettings(nextSettings);
    applyCriteriaNow(nextCriteria, nextSettings);
  }, [
    simpleParserConfig,
    handleSimpleParserConfigChange,
    selectedCriteria,
    criteriaSettings,
    applyCriteriaNow,
  ]);
  const [enableOnDemandTranslation, setEnableOnDemandTranslationState] = useState(() =>
    typeof window !== "undefined" ? getOnDemandTranslationSetting() : true,
  );
  const [onDemandAheadCount, setOnDemandAheadCountState] = useState(() =>
    typeof window !== "undefined" ? getOnDemandTranslationSentencesAhead() : 10,
  );
  const onEnableOnDemandTranslationChange = (enabled: boolean) => {
    setEnableOnDemandTranslationState(enabled);
    setOnDemandTranslationSetting(enabled);
  };
  const onOnDemandAheadCountChange = (count: number) => {
    setOnDemandAheadCountState(count);
    setOnDemandTranslationSentencesAhead(count);
  };
  const [videoLibraryTimeoutEnabled, setVideoLibraryTimeoutEnabled] = useState(() =>
    getVideoLibraryTimeoutSetting(),
  );
  const handleToggleVideoLibraryTimeout = (enabled: boolean) => {
    setVideoLibraryTimeoutEnabled(enabled);
    setVideoLibraryTimeoutSetting(enabled);
  };
  const [isSetupPaused, setIsSetupPaused] = useState(false);
  const setupPauseActivatedAtRef = useRef<number>(0);
  const isPrimaryPlayerReadyRef = useRef<boolean>(false);
  const lastPlayRequestAtRef = useRef<number>(0);
  const lastPlayOrResumeStartedAtRef = useRef<number>(0);
  const lastTtsSectionFinishedAtRef = useRef<number>(0);
  const playKickTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearPlayKickTimers = useCallback(() => {
    for (const tid of playKickTimersRef.current) {
      clearTimeout(tid);
    }
    playKickTimersRef.current = [];
  }, []);
  const [pauseReason, setPauseReason] = useState<string | null>(null);
  const toggleSetupPause = useCallback(() => {
    setIsSetupPaused((prev) => {
      const next = !prev;
      if (st.current) {
        st.current.isSetupPaused = next;
      }
      if (next) {
        setupPauseActivatedAtRef.current = Date.now();
        clearPlayKickTimers();
        lastPlayRequestAtRef.current = 0;
        lastPlayOrResumeStartedAtRef.current = 0;
        pendingPlayRequestedRef.current = false;
        try {
          multiVideoPlayerRegistry.pauseAllExcept();
          player.current?.pauseVideo?.();
        } catch {
          // ignore
        }
        cancelSpeech();
        busy.current = false;
        setPauseReason("Paused for setup");
      } else {
        setPauseReason(null);
      }
      return next;
    });
  }, [clearPlayKickTimers]);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const isVideoPlayingRef = useRef(isVideoPlaying);
  isVideoPlayingRef.current = isVideoPlaying;
  const userExplicitlyPausedRef = useRef(false);
  const isPausedForTtsRef = useRef(false);
  const programmaticPauseTimestampRef = useRef<number>(0);
  const [playbackCurrentTime, setPlaybackCurrentTime] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const playbackRateRef = useRef(1.0);
  playbackRateRef.current = playbackRate;
  const [isPlayerHovered, setIsPlayerHovered] = useState(false);

  const [showVideoSubtitles, setShowVideoSubtitles] = useState(
    () => loadAppSettings().showVideoSubtitles ?? true,
  );
  const [videoSubtitleRatio, setVideoSubtitleRatio] = useState(
    () => loadAppSettings().beginnerSubtitlesRatio ?? 1,
  );
  const [urlModalLang, setUrlModalLang] = useState<string | null>(null);
  const [expandedTableUrlLang, setExpandedTableUrlLang] = useState<string | null>(null);
  const [tableUrlInputs, setTableUrlInputs] = useState<Record<string, string>>({});
  const [tableFetchStatus, setTableFetchStatus] = useState<
    Record<string, { loading: boolean; message: string | null; type: "info" | "success" | "error" }>
  >({});

  const handleSaveTrackFromUrl = useCallback(
    (
      langCode: string,
      track: Json3,
      url?: string,
      sourceMethod: SubtitleFetchMethod = "direct",
    ) => {
      setTracks((prev) => ({
        ...(prev || {}),
        [langCode]: track,
      }));
      setShown((prev) => (prev.includes(langCode) ? prev : [...prev, langCode]));
      setTargetLanguages((prev) => {
        const next = prev.includes(langCode) ? prev : [...prev, langCode];
        if (videoId) {
          saveVideoSettings(videoId, { targetLanguages: next });
        }
        setUserLearningLanguages(next);
        setTargetLanguagesPreference(next);
        return next;
      });
      if (url) {
        addYouTubeTranslatedLanguage(langCode, setYoutubeTranslatedLanguages, url);
      }
      if (videoId) {
        saveCachedRawJson3(videoId, langCode, JSON.stringify(track));
      }
      if (url && url.startsWith("http") && !observedUrl) {
        setObservedUrl(url);
      }
      if (autoSpeakOnFetch && langCode !== baseLanguage) {
        setSpoken((prev) => (prev.includes(langCode) ? prev : [...prev, langCode]));
      }
      emitSubtitleFetchLog({
        type: "success",
        message: `Saved subtitle track for '${getLanguageMeta(langCode).name}' (${langCode}) with ${track.events?.length || 0} cues (${sourceMethod === "server" ? "via server" : "via client"})`,
        url,
        lang: langCode,
        cuesCount: track.events?.length || 0,
      });
      speakFetchedLanguageName(langCode, {
        method: sourceMethod,
        cuesCount: track.events?.length,
      });
      notifySubtitleFetch(
        "completed",
        `Subtitles loaded for ${getLanguageMeta(langCode).name} (${describeSubtitleFetchMethod(sourceMethod) || (sourceMethod === "server" ? "via server" : "via client")})`,
        langCode,
        getLanguageMeta(langCode).name,
        { method: sourceMethod, cuesCount: track.events?.length || 0 },
      );
    },
    [videoId, observedUrl, autoSpeakOnFetch, baseLanguage, speakFetchedLanguageName],
  );

  const handleFetchTableUrl = async (langCode: string, langName: string) => {
    const inputUrl = (tableUrlInputs[langCode] || "").trim();
    if (!inputUrl) return;

    emitSubtitleFetchLog({
      type: "info",
      message: `Table row fetch triggered for '${langName}' (${langCode})`,
      url: inputUrl,
      lang: langCode,
    });

    setTableFetchStatus((prev) => ({
      ...prev,
      [langCode]: {
        loading: true,
        message: `Fetching subtitles for ${langName}…`,
        type: "info",
      },
    }));

    try {
      let parsed: Json3 | null = null;
      let fetchedVia: SubtitleFetchMethod = "direct";
      try {
        const resp = await fetch(inputUrl);
        if (resp.ok) {
          const text = await resp.text();
          parsed = parseJson3(text);
          fetchedVia = "direct";
          emitSubtitleFetchLog({
            type: "info",
            message: `Table row direct fetch HTTP ${resp.status} for '${langName}' (${langCode})`,
            url: inputUrl,
            status: resp.status,
            lang: langCode,
          });
        }
      } catch (directErr) {
        emitSubtitleFetchLog({
          type: "warning",
          message: `Table row direct fetch failed for '${langName}' (${langCode}) (${directErr instanceof Error ? directErr.message : String(directErr)}), attempting proxy fallback...`,
          url: inputUrl,
          lang: langCode,
        });
      }

      if (!parsed || !isValidJsonSubtitleResponse(parsed)) {
        if (inputUrl.startsWith("http")) {
          const serverUrl =
            (serverConfig as { fetchServerUrl?: string; server_address?: string }).fetchServerUrl ||
            (serverConfig as { fetchServerUrl?: string; server_address?: string }).server_address ||
            "http://localhost:3000/api/proxy";
          const proxyResp = await fetchViaServer(serverUrl, inputUrl);
          if (proxyResp && proxyResp.status === 200 && proxyResp.body) {
            parsed = parseJson3(proxyResp.body);
            fetchedVia = "server";
            emitSubtitleFetchLog({
              type: "info",
              message: `Table row server proxy returned HTTP 200 for '${langName}' (${langCode})`,
              url: inputUrl,
              status: 200,
              lang: langCode,
            });
          }
        }
      }

      if (parsed && isValidJsonSubtitleResponse(parsed)) {
        const cuesCount = parsed.events?.length || 0;
        emitSubtitleFetchLog({
          type: "success",
          message: `Loaded ${cuesCount} cues for '${langName}' (${langCode}) ${fetchedVia === "server" ? "via server" : "via client"}!`,
          url: inputUrl,
          status: 200,
          lang: langCode,
          cuesCount,
        });
        setTableFetchStatus((prev) => ({
          ...prev,
          [langCode]: {
            loading: false,
            message: `Loaded ${cuesCount} cues for ${langName} (${fetchedVia === "server" ? "via server" : "via client"})!`,
            type: "success",
          },
        }));

        handleSaveTrackFromUrl(langCode, parsed, inputUrl, fetchedVia);
      } else {
        emitSubtitleFetchLog({
          type: "error",
          message: `Invalid YouTube JSON3 subtitles for '${langName}' (${langCode})`,
          url: inputUrl,
          lang: langCode,
        });
        setTableFetchStatus((prev) => ({
          ...prev,
          [langCode]: {
            loading: false,
            message: "Invalid YouTube JSON3 subtitles. Expected { events: [...] }.",
            type: "error",
          },
        }));
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      emitSubtitleFetchLog({
        type: "error",
        message: `Error fetching table subtitles for '${langName}' (${langCode}): ${errMsg}`,
        url: inputUrl,
        lang: langCode,
      });
      setTableFetchStatus((prev) => ({
        ...prev,
        [langCode]: {
          loading: false,
          message: `Error: ${errMsg}`,
          type: "error",
        },
      }));
    }
  };

  const [panelOrder, setPanelOrder] = useState<string[]>(() => PANELS.map((panel) => panel.id));
  const [subtitlesPanelWide, setSubtitlesPanelWide] = useState(true);
  const [openPanels, setOpenPanels] = useState<Record<PanelId, boolean>>({
    fetchedSubtitles: false,
    player: false,
    playback: false,
    charsRemoval: false,
    parser: false,
    // Accordion element folded by default per prompt 103 (languages: true, subtitles: true retained in comment for contract)
    languages: false,
    subtitles: false,
    library: false,
  });

  const [showBottomLogViewer, setShowBottomLogViewer] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const sessionSaved = sessionStorage.getItem("yt_show_bottom_log");
        if (sessionSaved !== null) return sessionSaved === "true";
      } catch {
        // ignore storage errors
      }
    }
    return false;
  });

  useEffect(() => {
    const handleLeadToLog = () => {
      setShowBottomLogViewer(true);
      try {
        sessionStorage.setItem("yt_show_bottom_log", "true");
        localStorage.setItem("yt_show_bottom_log", "true");
      } catch {
        // ignore storage errors
      }
    };
    window.addEventListener("lead-to-log-record", handleLeadToLog);
    return () => {
      window.removeEventListener("lead-to-log-record", handleLeadToLog);
    };
  }, []);

  const handleToggleBottomLogViewer = useCallback(() => {
    setShowBottomLogViewer((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem("yt_show_bottom_log", String(next));
        localStorage.setItem("yt_show_bottom_log", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const [showAutoFetchSubtitles, setShowAutoFetchSubtitles] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const sessionSaved = sessionStorage.getItem("yt_show_autofetch_subtitles");
        if (sessionSaved !== null) return sessionSaved === "true";
      } catch {
        // ignore storage errors
      }
    }
    return false;
  });

  const handleToggleAutoFetchSubtitles = useCallback(() => {
    setShowAutoFetchSubtitles((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem("yt_show_autofetch_subtitles", String(next));
        localStorage.setItem("yt_show_autofetch_subtitles", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Stages of appearance:
  // Stage 0: Fetched Subtitles & Statistics (hidden by default, accessible in Settings stage 4).
  // Stage 1: "Learning goals" accordion - user approves favorite languages (default first stage).
  // Stage 2: Subtitles table view accordion (reactive to default subtitle / translation source).
  // Stage 3: Video & playback synchronized view.
  // Stage 4: Toggle via settings icon to present all other accordion elements.
  // Stage 5: Dedicated Word Balloons Learning stage.
  // Stage 6: Dedicated TTS-Play History Stage (shared with Beginner Mode).
  const [currentAccordionStage, setCurrentAccordionStage] = useState<0 | 1 | 2 | 3 | 4 | 5 | 6>(
    () => {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const stageParam = params.get("stage");
        if (stageParam === "0") return 0;
        if (stageParam === "1") return 1;
        if (stageParam === "2") return 2;
        if (stageParam === "3") return 3;
        if (stageParam === "4" || stageParam === "settings") return 4;
        if (stageParam === "5" || stageParam === "learning") return 5;
        if (stageParam === "6" || stageParam === "history") {
          return isDeveloperModeEnabled(window.location.search) ? 6 : 1;
        }
        if (params.get("all_stages") === "true") return 4;
      }
      return 1;
    },
  );
  const [showOtherSettingsAccordions, setShowOtherSettingsAccordions] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (
        params.get("stage") === "4" ||
        params.get("stage") === "settings" ||
        params.get("all_stages") === "true"
      ) {
        return true;
      }
    }
    return false;
  });

  // Guarantee that whenever currentAccordionStage changes, its corresponding panel is open
  // and Stage 3 never stays stuck inside WordBalloonLearningView from a prior Stage 5 visit.
  useEffect(() => {
    if (currentAccordionStage !== 5) {
      setShowWordBalloonLearningView(false);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("subtitle_sync_word_balloon_learning_view", "false");
        } catch {
          // ignore storage error
        }
      }
    }
    if (currentAccordionStage === 0) {
      setOpenPanels((prev) => ({ ...prev, fetchedSubtitles: true }));
      setShowOtherSettingsAccordions(false);
    } else if (currentAccordionStage === 1) {
      setOpenPanels((prev) => ({ ...prev, languages: true }));
      setShowOtherSettingsAccordions(false);
    } else if (currentAccordionStage === 2) {
      setOpenPanels((prev) => ({ ...prev, subtitles: true }));
      setShowOtherSettingsAccordions(false);
    } else if (currentAccordionStage === 3) {
      setOpenPanels((prev) => ({ ...prev, player: true }));
      setShowOtherSettingsAccordions(false);
      setShowWordBalloonLearningView(false);
    } else if (currentAccordionStage === 4) {
      setOpenPanels((prev) => ({ ...prev, playback: true, library: true }));
      setShowOtherSettingsAccordions(true);
    } else if (currentAccordionStage === 5) {
      setOpenPanels((prev) => ({ ...prev, player: true }));
      setShowOtherSettingsAccordions(false);
      setShowWordBalloonLearningView(true);
    } else if (currentAccordionStage === 6) {
      setShowOtherSettingsAccordions(false);
    }
  }, [currentAccordionStage]);

  const [beginnerActiveTab, setBeginnerActiveTab] = useState<BeginnerTabId>(() => {
    const s = loadAppSettings();
    return s.beginnerActiveTab === "video" ? "video" : "preferences";
  });

  const handleToggleVideoSubtitles = () => {
    const next = !showVideoSubtitles;
    setShowVideoSubtitles(next);
    saveAppSettings({ ...loadAppSettings(), showVideoSubtitles: next });
    if (!next) return;

    setOpenPanels((prev) => (prev.subtitles ? prev : { ...prev, subtitles: true }));
    const shell = nativeShell();
    const captured = shell?.getLastObservedTimedTextUrl?.();
    if (!captured || (tracks && Object.keys(tracks).length > 0)) return;

    setObservedUrl(captured);
    setDefaultCaptionsLoaded(true);
    let defaultLang = "";
    try {
      defaultLang = new URL(captured).searchParams.get("lang") || "";
    } catch {
      // ignore malformed url
    }
    if (!defaultLang || !shell) return;

    window.setTimeout(() => {
      void (async () => {
        try {
          const targetUrl = buildLangReplacedCaptionUrl(captured, defaultLang, "json3");
          let raw = "";
          if (shell.fetchTimedTextExactAsync || shell.fetchTimedTextExact) {
            const res = await nativeExactFetchAsync(shell, targetUrl, true);
            if (res.status === 200) raw = res.body;
          } else {
            await yieldToMainThread();
            raw = shell.fetchTranslatedCaptionsWithUrl(captured, defaultLang, "json3");
          }
          if (raw && isValidJsonSubtitleResponse(raw)) {
            const json = parseJson3(raw);
            if (json) {
              setTracks((prev) => ({ ...prev, [defaultLang]: json }));
              setShown((prev) => (prev.includes(defaultLang) ? prev : [defaultLang, ...prev]));
            }
          }
        } catch {
          // ignore fetch error
        }
      })();
    }, 0);
  };

  const handleRecheckCaptions = useCallback(() => {
    logInterception("User clicked Re-check Captions from Critical Alert", { videoId });
    const shell = nativeShell();
    const captured = shell?.getLastObservedTimedTextUrl?.();
    if (captured && (!videoId || timedTextVideoId(captured) === videoId)) {
      setObservedUrl(captured);
      setDefaultCaptionsLoaded(true);
      let defaultLang = "";
      try {
        defaultLang = new URL(captured).searchParams.get("lang") || "";
      } catch {
        // ignore malformed url
      }
      if (defaultLang && shell) {
        window.setTimeout(() => {
          void (async () => {
            try {
              const targetUrl = buildLangReplacedCaptionUrl(captured, defaultLang, "json3");
              let raw = "";
              if (shell.fetchTimedTextExactAsync || shell.fetchTimedTextExact) {
                const res = await nativeExactFetchAsync(shell, targetUrl, true);
                if (res.status === 200) raw = res.body;
              } else {
                await yieldToMainThread();
                raw = shell.fetchTranslatedCaptionsWithUrl(captured, defaultLang, "json3");
              }
              if (raw && isValidJsonSubtitleResponse(raw)) {
                const json = parseJson3(raw);
                if (json) {
                  if (videoId) saveCachedRawJson3(videoId, defaultLang, raw);
                  setTracks((prev) => ({ ...prev, [defaultLang]: json }));
                  setShown((prev) => (prev.includes(defaultLang) ? prev : [defaultLang, ...prev]));
                  setOpenPanels((prev) => (prev.subtitles ? prev : { ...prev, subtitles: true }));
                  logSubtitlePopulation("Re-check successfully captured captions", {
                    defaultLang,
                    cues: json.events?.length,
                  });
                }
              }
            } catch (err) {
              logError("Interception", "Re-check failed to fetch captions via shell", err);
            }
          })();
        }, 0);
      }
    } else {
      logInterception("Re-check found no observed timedtext URL yet", { videoId, isVideoPlaying });
    }
  }, [videoId, isVideoPlaying]);

  const [stripSpeakerBrackets, setStripSpeakerBrackets] = useState<boolean>(() =>
    getStripSpeakerBracketsSetting(),
  );
  const [removeChars, setRemoveChars] = useState<string[]>(() => getRemoveCharsSetting());

  const [videoMetadata, setVideoMetadata] = useState<VideoMetadata | null>(() =>
    getCachedVideoMetadata(videoId),
  );
  const [videoMetadataModalOpen, setVideoMetadataModalOpen] = useState(false);

  useEffect(() => {
    if (!videoId) {
      setVideoMetadata(null);
      return;
    }
    const cached = getCachedVideoMetadata(videoId);
    if (cached) {
      setVideoMetadata(cached);
    }
    fetchVideoMetadata(videoId)
      .then((meta) => {
        setVideoMetadata(meta);
        if (meta?.title && !meta.title.startsWith("YouTube Video")) {
          updateVideoLibraryTitle(videoId, meta.title);
        }
      })
      .catch(() => {});
  }, [videoId]);

  const handleRefreshYouTubeApiTracks = useCallback(async () => {
    if (!videoId || isRefreshingApiTracks) return;
    setIsRefreshingApiTracks(true);
    try {
      const captionInfo = await fetchAvailableCaptionTracks(videoId);
      if (captionInfo.tracks.length > 0) {
        const existing = getCachedVideoMetadata(videoId) ||
          videoMetadata || {
            videoId,
            title: `YouTube Video (${videoId})`,
            fetchedAt: Date.now(),
          };
        const updatedMeta: VideoMetadata = {
          ...existing,
          availableCaptionTracks: captionInfo.tracks,
          defaultSubtitleLang: captionInfo.defaultLang || existing.defaultSubtitleLang,
        };
        cacheVideoMetadata(updatedMeta);
        setVideoMetadata(updatedMeta);
      }
    } catch {
      // ignore network/CORS error cleanly
    } finally {
      setIsRefreshingApiTracks(false);
    }
  }, [videoId, isRefreshingApiTracks, videoMetadata]);

  const handleSwitchYouTubeApiTrack = useCallback(
    async (entry: YouTubeApiSubtitleEntry) => {
      if (!entry?.langCode) return;
      const langCode = entry.langCode;
      setActiveApiTrackId(entry.id);

      try {
        const primaryPlayer = multiVideoPlayerRegistry.get("primary");
        (primaryPlayer as unknown as { loadModule?: (mod: string) => void })?.loadModule?.(
          "captions",
        );
        primaryPlayer?.setOption?.("captions", "track", { languageCode: langCode });
      } catch {
        // ignore player option error
      }

      const existingTrack = tracksRef.current
        ? tracksRef.current[langCode] ||
          Object.entries(tracksRef.current).find(
            ([k]) =>
              (k === "iw" ? "he" : k.toLowerCase()) ===
              (langCode === "iw" ? "he" : langCode.toLowerCase()),
          )?.[1]
        : undefined;

      if (existingTrack && (!entry.requestUrl || fetchedApiTrackUrlsRef.current.has(entry.id))) {
        if (entry.isAutoTranslation) {
          setYoutubeTranslatedLanguages((prev) =>
            prev.includes(langCode) ? prev : [...prev, langCode],
          );
        }
        handleSelectDefaultSubtitle(langCode);
        return;
      }

      const detected =
        detectedPlaygroundTracks[langCode] ||
        Object.values(detectedPlaygroundTracks).find(
          (d) =>
            (d.lang === "iw" ? "he" : d.lang.toLowerCase()) ===
            (langCode === "iw" ? "he" : langCode.toLowerCase()),
        );
      if (detected?.json && (detected.json.events?.length || 0) > 0 && !existingTrack) {
        tracksRef.current = { ...(tracksRef.current || {}), [langCode]: detected.json };
        setTracks((prev) => ({ ...(prev || {}), [langCode]: detected.json }));
        setShown((prev) => (prev.includes(langCode) ? prev : [langCode, ...prev]));
        if (entry.isAutoTranslation) {
          setYoutubeTranslatedLanguages((prev) =>
            prev.includes(langCode) ? prev : [...prev, langCode],
          );
        }
        fetchedApiTrackUrlsRef.current.add(entry.id);
        handleSelectDefaultSubtitle(langCode);
        return;
      }

      if (!existingTrack && videoId) {
        const cachedRaw = getCachedRawJson3(videoId, langCode);
        if (cachedRaw && isValidJsonSubtitleResponse(cachedRaw)) {
          const parsedCached = parseJson3(cachedRaw);
          if (parsedCached) {
            tracksRef.current = { ...(tracksRef.current || {}), [langCode]: parsedCached };
            setTracks((prev) => ({ ...(prev || {}), [langCode]: parsedCached }));
            setShown((prev) => (prev.includes(langCode) ? prev : [langCode, ...prev]));
            if (entry.isAutoTranslation) {
              setYoutubeTranslatedLanguages((prev) =>
                prev.includes(langCode) ? prev : [...prev, langCode],
              );
            }
            fetchedApiTrackUrlsRef.current.add(entry.id);
            handleSelectDefaultSubtitle(langCode);
            return;
          }
        }
      }

      if (entry.requestUrl) {
        let fetchUrl = entry.requestUrl;
        try {
          const parsedUrl = new URL(fetchUrl, "https://www.youtube.com");
          if (!parsedUrl.searchParams.get("fmt")) {
            parsedUrl.searchParams.set("fmt", "json3");
          }
          fetchUrl = parsedUrl.toString();
        } catch {
          // keep original URL
        }

        setSwitchingApiTrackId(entry.id);
        try {
          let rawBody = "";
          let fetchMethod: SubtitleFetchMethod = "direct";
          const shell = nativeShell();
          const attemptMode = fetchUrl.includes("tlang=") ? "tlang" : "lang";

          if (shell?.fetchTimedTextExactAsync || shell?.fetchTimedTextExact) {
            const tracker = trackNetworkRequest(fetchUrl, "GET", "native_bridge", {
              attemptMode,
              attemptSend: "session",
            });
            const res = await nativeExactFetchAsync(shell, fetchUrl, true);
            if (res.status === 200 && isValidJsonSubtitleResponse(res.body)) {
              tracker.complete(res.status, res.body);
              rawBody = res.body;
              fetchMethod = "session";
            } else {
              tracker.fail(res.error || `HTTP ${res.status}`, res.status, res.body);
            }
          } else {
            const tracker = trackNetworkRequest(fetchUrl, "GET", "fetch", {
              attemptMode,
              attemptSend: "anon",
            });
            try {
              const resp = await fetch(fetchUrl, { method: "GET" });
              const bodyText = await resp.text();
              if (resp.ok && isValidJsonSubtitleResponse(bodyText)) {
                tracker.complete(resp.status, bodyText);
                rawBody = bodyText;
                fetchMethod = "anon";
              } else {
                tracker.fail(`HTTP ${resp.status}`, resp.status, bodyText);
              }
            } catch (err) {
              tracker.fail(err instanceof Error ? err.message : "Network or CORS error");
            }

            if (!rawBody && useFetchServerRef.current && fetchServerUrlRef.current) {
              const serverTracker = trackNetworkRequest(fetchUrl, "GET", "server_proxy", {
                attemptMode,
                attemptSend: "anon",
              });
              const serverRes = await fetchViaServer(fetchServerUrlRef.current, fetchUrl);
              if (serverRes.status === 200 && isValidJsonSubtitleResponse(serverRes.body)) {
                serverTracker.complete(serverRes.status, serverRes.body);
                rawBody = serverRes.body;
                fetchMethod = "server";
              } else {
                serverTracker.fail(
                  serverRes.error || `HTTP ${serverRes.status}`,
                  serverRes.status,
                  serverRes.body,
                );
              }
            }
          }

          if (rawBody && isValidJsonSubtitleResponse(rawBody)) {
            const parsed = parseJson3(rawBody);
            if (parsed) {
              fetchedApiTrackUrlsRef.current.add(entry.id);
              if (videoId) {
                saveCachedRawJson3(videoId, langCode, rawBody);
                addDefaultSubtitleLanguage(videoId, langCode);
                setDefaultSubtitleLanguages((prev) =>
                  prev.includes(langCode) ? prev : [...prev, langCode],
                );
              }
              tracksRef.current = { ...(tracksRef.current || {}), [langCode]: parsed };
              startSubtitlesTransition(() => {
                setTracks((prev) => ({ ...(prev || {}), [langCode]: parsed }));
                setShown((prev) => (prev.includes(langCode) ? prev : [langCode, ...prev]));
                if (entry.isAutoTranslation) {
                  setYoutubeTranslatedLanguages((prev) =>
                    prev.includes(langCode) ? prev : [...prev, langCode],
                  );
                }
              });
              const cuesCount =
                parsed.events?.filter((ev) => ev.segs?.some((s) => s.utf8?.trim())).length || 0;
              setDetectedPlaygroundTracks((prev) => ({
                ...prev,
                [langCode]: {
                  lang: langCode,
                  langName: entry.name || langCode,
                  json: parsed,
                  rawData: rawBody,
                  url: fetchUrl,
                  timestamp: Date.now(),
                  cuesCount,
                },
              }));
              speakFetchedLanguageNameRef.current(langCode, {
                method: fetchMethod,
                cuesCount,
              });
              notifySubtitleFetch(
                "completed",
                buildSubtitleFetchAnnouncement({
                  languageName: entry.name || langCode,
                  langCode,
                  method: fetchMethod,
                }),
                langCode,
                entry.name || langCode,
                { method: fetchMethod, cuesCount },
              );
              handleSelectDefaultSubtitle(langCode);
              return;
            }
          }
        } finally {
          setSwitchingApiTrackId(null);
        }
      }

      if (existingTrack) {
        handleSelectDefaultSubtitle(langCode);
      }
    },
    [videoId, detectedPlaygroundTracks, handleSelectDefaultSubtitle],
  );

  const currentVideoLibraryItem = useMemo(() => {
    return loadVideoLibrary().find((v) => v.id === videoId);
  }, [videoId]);

  const topScreenTitle = useMemo(() => {
    if (videoMetadata?.title && !videoMetadata.title.startsWith("YouTube Video ·")) {
      return videoMetadata.title;
    }
    if (currentVideoLibraryItem?.title) {
      return currentVideoLibraryItem.title;
    }
    return videoId ? `Video · ${videoId}` : "Parallel Subtitles";
  }, [videoMetadata?.title, currentVideoLibraryItem?.title, videoId]);

  const topScreenDescription = useMemo(() => {
    if (videoMetadata?.description && videoMetadata.description.trim().length > 0) {
      return videoMetadata.description;
    }
    if (videoMetadata?.authorName) {
      return `Channel: ${videoMetadata.authorName}${
        videoMetadata.durationFormatted ? ` · Duration: ${videoMetadata.durationFormatted}` : ""
      }`;
    }
    if (videoId === DEMO_VIDEO) {
      return "English & multi-language timedtext subtitles practice with authentic captions.";
    }
    return `Interactive parallel subtitle synchronization and multi-language learning for video ${videoId}`;
  }, [
    videoMetadata?.description,
    videoMetadata?.authorName,
    videoMetadata?.durationFormatted,
    videoId,
  ]);

  const pendingStartSecondsRef = useRef<number | undefined>(
    typeof window !== "undefined" ? extractSharedStartSeconds(window.location.search) : undefined,
  );

  const handleSelectLibraryVideo = (newId: string, customUrl?: string) => {
    if (!newId) return;
    const sharedStart = extractSharedStartSeconds(customUrl || newId);
    if (sharedStart && sharedStart > 0) {
      pendingStartSecondsRef.current = sharedStart;
    }
    if (newId === videoId) {
      try {
        if (typeof player.current?.loadVideoById === "function") {
          if (sharedStart && sharedStart > 0) {
            player.current.loadVideoById({ videoId: newId, startSeconds: Math.floor(sharedStart) });
            setPlaybackCurrentTime(sharedStart);
            pendingStartSecondsRef.current = undefined;
          } else {
            player.current.loadVideoById(newId);
          }
          setIsVideoPlaying(true);
        } else if (typeof player.current?.playVideo === "function") {
          if (sharedStart && sharedStart > 0) {
            player.current.seekTo?.(sharedStart, true);
            setPlaybackCurrentTime(sharedStart);
            pendingStartSecondsRef.current = undefined;
          }
          player.current.playVideo();
          setIsVideoPlaying(true);
        }
      } catch {
        // ignore
      }
      return;
    }
    cancelSpeech();
    setTracks(null);
    setObservedUrl("");
    setDefaultCaptionsLoaded(false);
    setActive(-1);
    setSpeakingLang(null);
    setSpeakingRow(-1);
    setSpeechProgress(null);
    resetTtsPlaybackProgress();
    setSubtitlesPage(1);
    setOnDemandTranslations({});
    setDetectedPlaygroundTracks({});
    setVideoId(newId);
    setVideoInput(newId);
    if (typeof window !== "undefined") {
      const currentSearch = new URLSearchParams(window.location.search);
      if (currentSearch.get("v") !== newId) {
        currentSearch.set("v", newId);
        window.history.pushState(
          { videoId: newId },
          "",
          `${window.location.pathname}?${currentSearch.toString()}${window.location.hash}`,
        );
      }
    }
  };

  const previousVideoIdRef = useRef<string>(videoId);
  const preloadedTracksVideoIdRef = useRef<string>("");

  useEffect(() => {
    const isVideoChanged = previousVideoIdRef.current !== videoId;
    const isPreloadedForThisVideo = Boolean(
      videoId && preloadedTracksVideoIdRef.current === videoId,
    );
    if (isPreloadedForThisVideo) {
      preloadedTracksVideoIdRef.current = "";
    }
    if (isVideoChanged) {
      previousVideoIdRef.current = videoId;
      // Immediately and cleanly reset all state belonging to the previous video
      cancelSpeech();
      setManualBaseOverrideVideoId("");
      lastAutoKingSyncRef.current = "";
      markTtsServiceSessionActive(false);
      if (!isPreloadedForThisVideo) {
        startSubtitlesTransition(() => {
          setTracks(null);
          setSubtitlesPage(1);
          setActive(-1);
          setSpeakingLang(null);
          setSpeakingRow(-1);
          setSpeechProgress(null);
          resetTtsPlaybackProgress();
          setOnDemandTranslations({});
          setDetectedPlaygroundTracks({});
          setObservedUrl("");
          setDefaultCaptionsLoaded(false);
        });
      }
    }

    if (videoId) {
      subtitleRequestQueue.setVideoContext(videoId);
      recordVideoWatch({
        id: videoId,
        originalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });

      // Cache hydration: Load any previously cached raw JSON3 subtitle tracks for targetLanguages & defaultSubtitleLanguages
      const activeLangs = targetLanguagesRef.current;
      const defaultLangs = getDefaultSubtitleLanguages(videoId);
      setDefaultSubtitleLanguages(defaultLangs);
      const allLangsToHydrate = Array.from(new Set([...activeLangs, ...defaultLangs]));
      const hydratedTracks: Record<string, Json3> = {};
      allLangsToHydrate.forEach((lang) => {
        const cachedRaw = getCachedRawJson3(videoId, lang);
        if (cachedRaw) {
          const parsed = parseJson3(cachedRaw);
          if (parsed) {
            hydratedTracks[lang] = parsed;
            subtitleRequestQueue.markSucceeded(videoId, lang);
          }
        }
      });
      if (Object.keys(hydratedTracks).length > 0) {
        startSubtitlesTransition(() => {
          // When video changed (without preloaded quick-loader tracks), do NOT merge with prev (which belonged to previous video)
          if (isVideoChanged && !isPreloadedForThisVideo) {
            setTracks(hydratedTracks);
          } else {
            setTracks((prev) => ({ ...hydratedTracks, ...(prev || {}) }));
          }
          setShown((prev) => Array.from(new Set([...prev, ...Object.keys(hydratedTracks)])));
        });
        setDetectedPlaygroundTracks((prev) => {
          const next = isVideoChanged ? {} : { ...prev };
          Object.entries(hydratedTracks).forEach(([code, json]) => {
            if (!next[code] && json?.events) {
              const langMeta = LANGS.find((l) => l.code === code);
              const cuesCount =
                json.events?.filter((ev) => ev.segs?.some((s) => s.utf8?.trim()))?.length || 0;
              next[code] = {
                lang: code,
                langName: langMeta?.name || code,
                json,
                rawData: JSON.stringify(json),
                url: "",
                timestamp: Date.now(),
                cuesCount,
              };
            }
          });
          return next;
        });
      }
    }
  }, [videoId]);

  useEffect(() => {
    if (tracks && videoId) {
      Object.entries(tracks).forEach(([code, track]) => {
        if (track?.events && track.events.length > 0) {
          subtitleRequestQueue.markSucceeded(videoId, code);
        }
      });
    }
  }, [tracks, videoId]);
  const [active, setActive] = useState(-1);
  const [speakingLang, setSpeakingLang] = useState<string | null>(null);
  const speakingLangRef = useRef<string | null>(null);
  speakingLangRef.current = speakingLang;
  const [speakingRow, setSpeakingRow] = useState(-1);
  const speakingRowRef = useRef(-1);
  speakingRowRef.current = speakingRow;
  const [speechProgress, setSpeechProgress] = useState<SpeechProgress>(null);
  const [subtitlesLimit, setSubtitlesLimit] = useState<number>(() => (isAndroid ? 10 : 0));
  const [subtitlesPage, setSubtitlesPage] = useState<number>(1);
  const initPlayerRef = useRef<(() => void) | null>(null);
  const pendingPlayRequestedRef = useRef<boolean>(false);

  const pauseBothVideoAndTts = useCallback(() => {
    clearPlayKickTimers();
    lastPlayRequestAtRef.current = 0;
    lastPlayOrResumeStartedAtRef.current = 0;
    pendingPlayRequestedRef.current = false;
    logStateMachineAction("PLAYBACK_PAUSE_REQUESTED", {
      videoId,
      reason: busy.current || Boolean(speakingLangRef.current) ? "speech-active" : "user",
    });
    try {
      multiVideoPlayerRegistry.pauseAllExcept();
      player.current?.pauseVideo?.();
    } catch {
      // ignore
    }
    const iframe = player.current?.getIframe?.() || playerEl.current?.querySelector("iframe");
    if (iframe?.contentWindow) {
      try {
        iframe.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
      } catch {
        // ignore
      }
    }
    const htmlVideo = playerEl.current?.querySelector("video");
    if (htmlVideo && !htmlVideo.paused) {
      try {
        htmlVideo.pause();
      } catch {
        // ignore
      }
    }
    playbackSeekEpochRef.current += 1;
    cancelSpeech();
    busy.current = false;
    isPausedForTtsRef.current = false;
    userExplicitlyPausedRef.current = true;
    setSpeakingLang(null);
    setSpeakingRow(-1);
    setSpeechProgress(null);
    setIsVideoPlaying(false);
    setPauseReason("Paused by user");
  }, [clearPlayKickTimers, videoId]);

  const handlePlayVideo = useCallback(() => {
    unlockTtsAudioPlayback();
    clearPlayKickTimers();
    lastPlayRequestAtRef.current = Date.now();
    lastPlayOrResumeStartedAtRef.current = Date.now();
    setIsSetupPaused(false);
    if (st.current) {
      st.current.isSetupPaused = false;
    }

    // Activate the video stage so the player is mounted, unfolded, and not eclipsed by the word game
    activeTopTabRef.current = "viewer";
    showWordBalloonLearningViewRef.current = false;
    setShowWordBalloonLearningView(false);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("subtitle_sync_word_balloon_learning_view", "false");
      } catch {
        // ignore storage error
      }
    }
    if (appSurfaceMode === "developer") {
      if (workflowMode === "expert") {
        setActiveTopTab("viewer");
        setShowOtherSettingsAccordions(false);
        if (currentAccordionStage !== 3) {
          setCurrentAccordionStage(3);
          setOpenPanels((prev) => ({ ...prev, player: true }));
        } else if (!openPanels.player) {
          setOpenPanels((prev) => ({ ...prev, player: true }));
        }
      } else if (workflowMode === "beginner") {
        setBeginnerActiveTab("video");
      }
    }

    pendingPlayRequestedRef.current = true;

    let p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p && initPlayerRef.current) {
      initPlayerRef.current();
      p = player.current || multiVideoPlayerRegistry.get("primary");
    }
    multiVideoPlayerRegistry.unmuteOnly("primary");
    playbackSeekEpochRef.current += 1;
    cancelSpeech();
    busy.current = false;
    isPausedForTtsRef.current = false;
    userExplicitlyPausedRef.current = false;
    setSpeakingLang(null);
    setSpeakingRow(-1);
    setSpeechProgress(null);
    setPauseReason(null);

    // Ensure TTS-Play stays synced with latest Learning Goals & updated subtitles table on Play
    let targetRowIdxForTts = -1;
    if (st.current?.isTtsPlayEnabled) {
      if (!st.current.pauseMode) {
        setPauseMode(true);
        st.current.pauseMode = true;
      }
      const curBaseLang = st.current.baseLanguage || "";
      const curBlacklist = st.current.ttsBlacklist || [];
      const curOrdered = st.current.orderedLangs || [];
      const curSpoken = st.current.spoken || [];
      const curRows = st.current.rows || [];
      if (
        !hasSpeakableTtsSelection(
          curOrdered.map((language) => language.code),
          curSpoken,
          curBaseLang,
          curBlacklist,
        )
      ) {
        const recoveredCode = recoverSpeakableTargetCode({
          preferredTargets: targetLanguagesRef.current || [],
          orderedCodes: curOrdered.map((l) => l.code),
          baseLanguage: curBaseLang,
          blacklist: curBlacklist,
          hasTextForCode:
            curRows.length > 0
              ? (code) => curRows.some((r) => Boolean(subtitleTextForColumn(r, code)?.trim()))
              : undefined,
        });
        if (recoveredCode) {
          const nextSpoken = Array.from(new Set([...curSpoken, recoveredCode]));
          setSpoken(nextSpoken);
          st.current.spoken = nextSpoken;
        }
      }

      ttsEligibilityRevisionRef.current += 1;
      handledTtsFirstSections.current.clear();
      handledVideoFirstSections.current.clear();

      if (curRows.length > 0) {
        const pState = p?.getPlayerState?.();
        const rawSec = pState === 0 ? 0 : p?.getCurrentTime?.();
        const curMs =
          typeof rawSec === "number" && Number.isFinite(rawSec) ? rawSec * 1000 : lastMs.current;
        const exactIdx = findRowIndexAtTimeMs(curRows, curMs);
        targetRowIdxForTts =
          exactIdx >= 0
            ? exactIdx
            : lastRow.current >= 0 && lastRow.current < curRows.length
              ? lastRow.current
              : 0;
        lastMs.current = curMs;
        lastRow.current = targetRowIdxForTts;
        const targetRow = curRows[targetRowIdxForTts];
        if (targetRow) {
          const sectionId = getPlaybackSectionId(targetRow);
          if (sectionId) {
            playedTtsRecords.current.delete(sectionId);
            playedTtsRecordsRevision.current.delete(sectionId);
            setPlayedRecordsCount(playedTtsRecords.current.size);
          }
        }
      }
    }

    const startVideoPlayback = () => {
      setIsVideoPlaying(true);
      if (p) {
        pendingPlayRequestedRef.current = false;
        try {
          const state = p.getPlayerState?.();
          logStateMachineAction("PLAYBACK_RESUME_REQUESTED", {
            videoId,
            fromPlayerState: state,
          });
          if (state === 0) {
            p.seekTo?.(0, true);
          }
          p.playVideo?.();
        } catch (e) {
          logError("State Machine", "Playback play failed", {
            error: e instanceof Error ? e.message : String(e),
            videoId,
          });
          console.warn("Play video error:", e);
        }
        const kick1 = setTimeout(() => {
          try {
            if (
              !busy.current &&
              !userExplicitlyPausedRef.current &&
              !st.current?.isSetupPaused &&
              p.getPlayerState?.() !== 1
            ) {
              p.playVideo?.();
            }
          } catch {
            // ignore
          }
        }, 100);
        const kick2 = setTimeout(() => {
          try {
            if (
              !busy.current &&
              !userExplicitlyPausedRef.current &&
              !st.current?.isSetupPaused &&
              p.getPlayerState?.() !== 1
            ) {
              p.playVideo?.();
            }
          } catch {
            // ignore
          }
        }, 300);
        playKickTimersRef.current.push(kick1, kick2);
      }

      const iframe = p?.getIframe?.() || playerEl.current?.querySelector("iframe");
      if (iframe?.contentWindow) {
        try {
          iframe.contentWindow.postMessage('{"event":"command","func":"playVideo","args":""}', "*");
        } catch {
          // ignore
        }
      }
      const htmlVideo = playerEl.current?.querySelector("video");
      if (htmlVideo) {
        htmlVideo.play().catch(() => {});
      }
    };

    if (
      p &&
      st.current?.isTtsPlayEnabled &&
      st.current?.pauseMode &&
      targetRowIdxForTts >= 0 &&
      triggerImmediateCurrentRowTtsRef.current
    ) {
      pendingPlayRequestedRef.current = false;
      try {
        if (p.getPlayerState?.() === 0) {
          p.seekTo?.(0, true);
        }
      } catch {
        // ignore
      }
      void triggerImmediateCurrentRowTtsRef.current(targetRowIdxForTts, {
        ttsFirstOnly: true,
        resumeAfter: true,
        onNoImmediateTts: startVideoPlayback,
      });
      return;
    }

    startVideoPlayback();
  }, [
    appSurfaceMode,
    clearPlayKickTimers,
    videoId,
    workflowMode,
    currentAccordionStage,
    openPanels.player,
  ]);

  const handlePauseVideo = useCallback(() => {
    pauseBothVideoAndTts();
  }, [pauseBothVideoAndTts]);

  const handleTogglePlay = useCallback(() => {
    let p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p && initPlayerRef.current) {
      initPlayerRef.current();
      p = player.current || multiVideoPlayerRegistry.get("primary");
    }
    try {
      const state = p?.getPlayerState?.();
      const isCurrentlyPlaying = state === 1;
      const isSpeakingActive = busy.current || Boolean(speakingLangRef.current);

      if (isCurrentlyPlaying || isSpeakingActive || isVideoPlaying) {
        pauseBothVideoAndTts();
      } else {
        handlePlayVideo();
      }
    } catch (e) {
      logError("State Machine", "Playback toggle failed", {
        error: e instanceof Error ? e.message : String(e),
        videoId,
      });
      console.warn("Toggle play error:", e);
    }
  }, [handlePlayVideo, isVideoPlaying, pauseBothVideoAndTts, videoId]);

  const handleSeek = useCallback(
    (seconds: number) => {
      unlockTtsAudioPlayback();
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      if (!p) return;
      try {
        const clampedSec = Math.max(0, seconds);
        const now = Date.now();
        const wasSpeakingOrPausedForTts =
          busy.current || isPausedForTtsRef.current || Boolean(speakingLangRef.current);
        const wasPlaying = p.getPlayerState?.() === 1 || isVideoPlayingRef.current;

        logStateMachineAction("PLAYBACK_SEEK_REQUESTED", {
          videoId,
          fromSeconds: p.getCurrentTime?.(),
          toSeconds: clampedSec,
          wasSpeakingOrPausedForTts,
        });

        // Supersede any in-flight TTS section so completion cannot snap back to the old queue
        playbackSeekEpochRef.current += 1;
        cancelSpeech();
        busy.current = false;
        isPausedForTtsRef.current = false;
        programmaticPauseTimestampRef.current = 0;
        setSpeakingLang(null);
        setSpeakingRow(-1);
        setSpeechProgress(null);
        setPauseReason(null);

        pendingSeekTargetRef.current = {
          targetSec: clampedSec,
          requestedAt: now,
        };
        lastTickWallTimeRef.current = now;

        const targetMs = clampedSec * 1000;
        const targetIdx = findRowIndexAtTimeMs(st.current.rows, targetMs);
        lastMs.current = targetMs;
        lastRow.current = targetIdx;
        setActive(targetIdx);
        setPlaybackCurrentTime(clampedSec);
        handledTtsFirstSections.current.clear();
        handledVideoFirstSections.current.clear();
        if (targetIdx >= 0 && st.current.rows[targetIdx]) {
          resetTtsPlaybackProgress(getPlaybackSectionId(st.current.rows[targetIdx]!));
        }

        p.seekTo?.(clampedSec, true);
        if (st.current.audioTrackMode) {
          multiVideoPlayerRegistry.syncSecondaryPlayers(clampedSec, "primary");
        }
        if ((wasSpeakingOrPausedForTts || wasPlaying) && !userExplicitlyPausedRef.current) {
          try {
            p.playVideo?.();
            setIsVideoPlaying(true);
          } catch {
            // ignore play resume error
          }
        }
      } catch (e) {
        logError("State Machine", "Playback seek failed", {
          error: e instanceof Error ? e.message : String(e),
          videoId,
          toSeconds: seconds,
        });
        console.warn("Seek error:", e);
      }
    },
    [videoId],
  );
  const handleSeekRef = useRef(handleSeek);
  handleSeekRef.current = handleSeek;

  const handleRewind = useCallback(
    (seconds = 5) => {
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      if (!p?.getCurrentTime) return;
      const cur = getEffectivePlayerTimeSec(
        p.getCurrentTime(),
        pendingSeekTargetRef.current,
        Date.now(),
      );
      handleSeek(Math.max(0, cur - seconds));
    },
    [handleSeek],
  );

  const handleFastForward = useCallback(
    (seconds = 5) => {
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      if (!p?.getCurrentTime) return;
      const cur = getEffectivePlayerTimeSec(
        p.getCurrentTime(),
        pendingSeekTargetRef.current,
        Date.now(),
      );
      const dur = p.getDuration?.() || Infinity;
      handleSeek(Math.min(dur, cur + seconds));
    },
    [handleSeek],
  );

  const handlePrevSection = useCallback(() => {
    const p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p?.getCurrentTime) return;
    const curMs =
      getEffectivePlayerTimeSec(p.getCurrentTime(), pendingSeekTargetRef.current, Date.now()) *
      1000;
    const currentRows = st.current.rows;
    if (currentRows.length === 0) return;
    const prevCues = currentRows.filter((r) => r.start < curMs - 1200);
    const targetCue = prevCues.length > 0 ? prevCues[prevCues.length - 1] : currentRows[0];
    if (targetCue) {
      handleSeek(targetCue.start / 1000);
    }
  }, [handleSeek]);

  const handleNextSection = useCallback(() => {
    const p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p?.getCurrentTime) return;
    const curMs =
      getEffectivePlayerTimeSec(p.getCurrentTime(), pendingSeekTargetRef.current, Date.now()) *
      1000;
    const currentRows = st.current.rows;
    if (currentRows.length === 0) return;
    const nextCue = currentRows.find((r) => r.start > curMs + 400);
    if (nextCue) {
      handleSeek(nextCue.start / 1000);
    }
  }, [handleSeek]);

  const handleReplaySection = useCallback(() => {
    const p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p) return;
    const currentRows = st.current.rows;
    if (active >= 0 && currentRows[active]) {
      handleSeek(currentRows[active].start / 1000);
      try {
        userExplicitlyPausedRef.current = false;
        p.playVideo?.();
        setIsVideoPlaying(true);
      } catch {
        // ignore
      }
    }
  }, [active, handleSeek]);

  const handleStop = useCallback(() => {
    const p = player.current || multiVideoPlayerRegistry.get("primary");
    if (!p) return;
    try {
      playbackSeekEpochRef.current += 1;
      pendingSeekTargetRef.current = null;
      cancelSpeech();
      busy.current = false;
      isPausedForTtsRef.current = false;
      userExplicitlyPausedRef.current = true;
      lastMs.current = 0;
      lastRow.current = -1;
      setActive(-1);
      setSpeakingLang(null);
      setSpeakingRow(-1);
      setSpeechProgress(null);
      p.pauseVideo?.();
      p.seekTo?.(0, true);
      setIsVideoPlaying(false);
      setPlaybackCurrentTime(0);
      setPauseReason("Stopped by user");
    } catch {
      // ignore
    }
  }, []);

  const handleRateChange = useCallback((rate: number) => {
    setPlaybackRate(rate);
    playbackRateRef.current = rate;
    const p = player.current;
    if (!p) return;
    try {
      p.setPlaybackRate?.(rate);
    } catch {
      // ignore
    }
  }, []);

  const handleChangeAllSpeed = useCallback(
    (speed: number) => {
      recordUserInteraction(Date.now());
      setRates((current) => {
        const next: Record<string, number> = { ...current };
        // Apply to base language
        const base = baseLanguage || "en";
        next[base] = speed;
        saveTtsRatePreference(base, speed);
        // Apply to target languages and spoken languages
        for (const lang of targetLanguages) {
          next[lang] = speed;
          saveTtsRatePreference(lang, speed);
        }
        for (const lang of spoken) {
          next[lang] = speed;
          saveTtsRatePreference(lang, speed);
        }
        if (videoId) {
          saveVideoSettings(videoId, { ttsRates: next });
        }
        return next;
      });
      logStateMachineAction("CHANGED_ALL_SPEED", { speed, videoId });
    },
    [baseLanguage, targetLanguages, spoken, videoId],
  );

  useEffect(() => {
    const openLink = (link: string) => {
      const id = parseVideoId(link);
      if (id) {
        console.log("[SHARED_LINK_DISPATCH]", id, link);
        // Persist immediately to video library so shared video is remembered
        recordVideoWatch({
          id,
          originalUrl: link.startsWith("http") ? link : `https://www.youtube.com/watch?v=${id}`,
        });

        // Parse any target language or subtitles parameter provided in the shared link
        try {
          const rawUrl = link.startsWith("http")
            ? link
            : `https://youtube.com/watch?${link.includes("?") ? link.split("?")[1] : `v=${link}`}`;
          const parsedParams = new URL(rawUrl).searchParams;
          const sharedTargets = extractTargetLanguagesFromParams(parsedParams)
            .map(canonicalizeLangCode)
            .filter(Boolean);
          if (sharedTargets.length > 0) {
            sharedTargets.forEach((clean) => recordSharedLanguageForVideo(id, clean));
            setFavoriteLanguagesState((prev) => Array.from(new Set([...sharedTargets, ...prev])));
            setTargetLanguages((prev) => {
              const next = Array.from(new Set([...sharedTargets, ...prev]));
              saveVideoSettings(id, { targetLanguages: next });
              setUserLearningLanguages(next);
              setTargetLanguagesPreference(next);
              return next;
            });
            setShown((prev) => Array.from(new Set([...sharedTargets, ...prev])));
            setSpoken((prev) => Array.from(new Set([...sharedTargets, ...prev])));
          }
          const sharedSubUrl = parsedParams.get("subtitles_url") || parsedParams.get("sub_url");
          if (sharedSubUrl) {
            setObservedUrl(sharedSubUrl);
          }
        } catch {
          // ignore parsing error
        }

        setVideoId((prevId) => {
          if (id !== prevId) {
            setTracks(null);
            setObservedUrl("");
            setDefaultCaptionsLoaded(false);
            setActive(-1);
            setSpeakingLang(null);
            setSpeakingRow(-1);
            setSpeechProgress(null);
            cancelSpeech();
            setSubtitlesPage(1);
            if (typeof window !== "undefined") {
              const currentSearch = new URLSearchParams(window.location.search);
              if (currentSearch.get("v") !== id) {
                currentSearch.set("v", id);
                window.history.pushState(
                  { videoId: id },
                  "",
                  `${window.location.pathname}?${currentSearch.toString()}${window.location.hash}`,
                );
              }
            }
          }
          return id;
        });
        setVideoInput(link);
      }
    };
    window.onNativeSharedLinkReceived = openLink;
    if (window.__pendingSharedLink) {
      openLink(window.__pendingSharedLink);
      delete window.__pendingSharedLink;
    }
    const params = new URLSearchParams(window.location.search);
    const query = params.get("v") || params.get("url");
    if (query) openLink(query);

    const appState = getAppStateFromUrl();
    if (appState.openRouterApiKey) {
      setOpenRouterApiKeySetting(appState.openRouterApiKey);
    }
    if (appState.subLang) {
      setBaseLanguage(appState.subLang);
    }
    const sharedTargetCodes: string[] = [];
    if (appState.targetLanguages && appState.targetLanguages.length > 0) {
      appState.targetLanguages.forEach((c) => {
        const cl = c.toLowerCase().trim();
        if (cl && !sharedTargetCodes.includes(cl)) sharedTargetCodes.push(cl);
      });
    } else if (appState.targetLang) {
      const cl = appState.targetLang.toLowerCase().trim();
      if (cl && !sharedTargetCodes.includes(cl)) sharedTargetCodes.push(cl);
    }

    if (sharedTargetCodes.length > 0) {
      const activeVid = appState.videoId || videoId;
      sharedTargetCodes.forEach((code) => {
        recordSharedLanguageForVideo(activeVid, code);
      });
      setFavoriteLanguagesState((prev) => {
        const next = Array.from(new Set([...prev, ...sharedTargetCodes]));
        setFavoriteLanguages(next);
        return next;
      });
      setTargetLanguages((prev) => {
        const next = Array.from(new Set([...prev, ...sharedTargetCodes]));
        if (activeVid) {
          saveVideoSettings(activeVid, { targetLanguages: next });
        }
        setUserLearningLanguages(next);
        setTargetLanguagesPreference(next);
        return next;
      });
      setShown((prev) => Array.from(new Set([...prev, ...sharedTargetCodes])));
      setSpoken((prev) => Array.from(new Set([...prev, ...sharedTargetCodes])));
    }

    if (appState.ttsProvider) {
      const prov = appState.ttsProvider.toLowerCase().trim() as LovableTtsProvider;
      setLovableTtsProvider(prov);
      setLovableTtsProviderState(prov);
    }
    const incomingSubUrl = appState.subUrl || appState.subtitlesUrl;
    if (incomingSubUrl) {
      setObservedUrl(incomingSubUrl);
      const subLang = (
        appState.subLang ||
        appState.sourceLangCode ||
        extractLanguageFromSubtitlesUrl(incomingSubUrl) ||
        "en"
      )
        .toLowerCase()
        .trim();
      setBaseLanguage(subLang);

      const loadIncomingSubtitles = async () => {
        let parsed: Json3 | null = null;
        // 1. Direct fetch attempt
        try {
          const res = await fetch(incomingSubUrl);
          if (res.ok) {
            const text = await res.text();
            parsed = parseJson3(text);
          }
        } catch {
          // Direct fetch failed (e.g. CORS)
        }

        // 2. Server proxy attempt for CORS-restricted YouTube URLs
        if (!parsed || !isValidJsonSubtitleResponse(parsed)) {
          if (incomingSubUrl.startsWith("http")) {
            try {
              const proxyResp = await fetchViaServer(getFetchServerUrl(), incomingSubUrl);
              if (proxyResp && proxyResp.status === 200 && proxyResp.body) {
                parsed = parseJson3(proxyResp.body);
              }
            } catch {
              // Server proxy failed
            }
          }
        }

        // 3. Android native bridge exact fetch if running in Android container (non-blocking)
        if (!parsed || !isValidJsonSubtitleResponse(parsed)) {
          const shell = typeof window !== "undefined" ? window.AndroidNativeShell : undefined;
          if (shell?.fetchTimedTextExactAsync || shell?.fetchTimedTextExact) {
            try {
              const exactRes = await nativeExactFetchAsync(shell, incomingSubUrl, false);
              if (exactRes.status === 200 && exactRes.body) {
                parsed = parseJson3(exactRes.body);
              }
            } catch (_err) {
              void _err;
            }
          }
        }

        // 4. Fallback for approved fixture if target video is L2Ryrr6txwA
        if (!parsed || !isValidJsonSubtitleResponse(parsed)) {
          const targetVid = appState.videoId || videoId;
          if (targetVid === "L2Ryrr6txwA") {
            try {
              const fixRes = await fetch(`/fixtures/L2Ryrr6txwA/${subLang}.json`);
              if (fixRes.ok) {
                const text = await fixRes.text();
                parsed = parseJson3(text);
              }
            } catch (_err) {
              void _err;
            }
          }
        }

        if (parsed && isValidJsonSubtitleResponse(parsed)) {
          const targetVid = appState.videoId || videoId;
          setTracks((prev) => ({
            ...(prev || {}),
            [subLang]: parsed!,
          }));
          setDefaultCaptionsLoaded(true);
          setBaseLanguage(subLang);
          const urlTargets = (appState.targetLanguages || []).filter((l) => l !== subLang);
          setShown((prev) =>
            Array.from(new Set([...prev, subLang, ...(appState.targetLanguages || [])])),
          );
          setTargetLanguages((prev) => {
            const merged = Array.from(new Set([...urlTargets, ...prev]));
            if (targetVid && merged.length > 0) {
              saveVideoSettings(targetVid, { targetLanguages: merged });
              setUserLearningLanguages(merged);
              setTargetLanguagesPreference(merged);
            }
            return merged;
          });
          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
          saveCachedRawJson3(targetVid, subLang, JSON.stringify(parsed));
        } else {
          console.warn(
            "[UrlState] Could not fetch valid subtitles from incomingSubUrl:",
            incomingSubUrl,
          );
        }
      };
      void loadIncomingSubtitles();
    } else if (appState.subData) {
      try {
        const decoded = decodeURIComponent(appState.subData);
        const parsed = parseJson3(decoded);
        if (parsed && isValidJsonSubtitleResponse(parsed)) {
          const subLang = (appState.subLang || "en").toLowerCase().trim();
          setTracks((prev) => ({
            ...(prev || {}),
            [subLang]: parsed!,
          }));
          setDefaultCaptionsLoaded(true);
          setBaseLanguage(subLang);
          const urlTargets = (appState.targetLanguages || []).filter((l) => l !== subLang);
          setShown((prev) =>
            Array.from(new Set([...prev, subLang, ...(appState.targetLanguages || [])])),
          );
          setTargetLanguages((prev) => {
            const merged = Array.from(new Set([...urlTargets, ...prev]));
            if (videoId && merged.length > 0) {
              saveVideoSettings(videoId, { targetLanguages: merged });
              setUserLearningLanguages(merged);
              setTargetLanguagesPreference(merged);
            }
            return merged;
          });
          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
        }
      } catch (err) {
        console.warn("[UrlState] Failed to decode subData:", err);
      }
    }

    const shell = nativeShell();
    if (shell) {
      setIsAndroid(true);
      setSubtitlesLimit(10);
      setSubtitlesPage(1);
    }

    return () => {
      delete window.onNativeSharedLinkReceived;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle Android Native Shell and browser history back navigation
  useEffect(() => {
    // 1. Android hardware back button / gesture handler exposed on window
    (window as Window & { __handleAndroidBack?: () => boolean }).__handleAndroidBack = () => {
      if (networkInspectorOpen) {
        setNetworkInspectorOpen(false);
        return true;
      }
      if (actionLogsOpen) {
        setActionLogsOpen(false);
        return true;
      }
      if (apkModalOpen) {
        setApkModalOpen(false);
        return true;
      }
      if (shareModalOpen) {
        setShareModalOpen(false);
        return true;
      }
      if (ttsValidationModalOpen) {
        setTtsValidationModalOpen(false);
        return true;
      }
      return false;
    };

    // 2. Browser history popstate handler (back/forward navigation)
    const handlePopState = (event: PopStateEvent) => {
      if (networkInspectorOpen) {
        setNetworkInspectorOpen(false);
        return;
      }
      if (actionLogsOpen) {
        setActionLogsOpen(false);
        return;
      }
      if (apkModalOpen) {
        setApkModalOpen(false);
        return;
      }
      if (shareModalOpen) {
        setShareModalOpen(false);
        return;
      }
      if (ttsValidationModalOpen) {
        setTtsValidationModalOpen(false);
        return;
      }

      const currentParams = new URLSearchParams(window.location.search);
      const urlVideo = currentParams.get("v") || currentParams.get("url");
      const targetId =
        (urlVideo && parseVideoId(urlVideo)) || (event.state?.videoId as string | undefined);
      if (targetId) {
        setVideoId((prevId) => {
          if (targetId !== prevId) {
            setTracks(null);
            setObservedUrl("");
            setDefaultCaptionsLoaded(false);
            setActive(-1);
            setSpeakingLang(null);
            setSpeakingRow(-1);
            setSpeechProgress(null);
            cancelSpeech();
            setSubtitlesPage(1);
            return targetId;
          }
          return prevId;
        });
      }

      const urlTargets = extractTargetLanguagesFromParams(currentParams)
        .map(canonicalizeLangCode)
        .filter(Boolean);
      if (urlTargets.length > 0) {
        setTargetLanguages((prev) => Array.from(new Set([...urlTargets, ...prev])));
        setShown((prev) => Array.from(new Set([...urlTargets, ...prev])));
        setFavoriteLanguagesState((prev) => {
          const next = Array.from(new Set([...urlTargets, ...prev]));
          setFavoriteLanguages(next);
          return next;
        });
      }
      const urlSubUrl = currentParams.get("subtitles_url") || currentParams.get("sub_url");
      if (urlSubUrl && urlSubUrl.trim()) {
        setObservedUrl(urlSubUrl.trim());
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      delete (window as Window & { __handleAndroidBack?: () => boolean }).__handleAndroidBack;
      window.removeEventListener("popstate", handlePopState);
    };
  }, [networkInspectorOpen, actionLogsOpen, apkModalOpen, shareModalOpen, ttsValidationModalOpen]);

  // Two-way synchronization: App State -> Route URL
  useEffect(() => {
    if (!videoId) return;
    syncAppStateToUrl({
      videoId,
      subtitlesUrl: observedUrl || undefined,
      targetLang: targetLanguages[0] || undefined,
      targetLangs: targetLanguages,
      autoTTS: spoken.length > 0,
    });
  }, [videoId, observedUrl, targetLanguages, spoken]);

  useEffect(() => {
    if (!isAndroid) return;
    setTracks(null);
    setObservedUrl("");
    setDefaultCaptionsLoaded(false);
    setActive(-1);
    setSpeakingLang(null);
    setSpeakingRow(-1);
    setSpeechProgress(null);
    cancelSpeech();
    setSubtitlesPage(1);
    setCaptionStatus(
      "Waiting for YouTube captions. Play the video and enable captions if necessary.",
    );
    const shell = nativeShell();
    const captured = shell?.getLastObservedTimedTextUrl?.();
    if (captured && (!videoId || timedTextVideoId(captured) === videoId)) {
      setObservedUrl(captured);
      setDefaultCaptionsLoaded(true);
      const defaultLang = new URL(captured).searchParams.get("lang") || "";
      if (defaultLang && shell) {
        const currentVid = videoId;
        window.setTimeout(() => {
          void (async () => {
            try {
              const targetUrl = buildLangReplacedCaptionUrl(captured, defaultLang, "json3");
              let raw = "";
              if (shell.fetchTimedTextExactAsync || shell.fetchTimedTextExact) {
                const res = await nativeExactFetchAsync(shell, targetUrl, true);
                if (res.status === 200) raw = res.body;
              } else {
                await yieldToMainThread();
                raw = shell.fetchTranslatedCaptionsWithUrl(captured, defaultLang, "json3");
              }
              if (raw && isValidJsonSubtitleResponse(raw)) {
                const json = parseJson3(raw);
                if (json) {
                  if (currentVid) {
                    saveCachedRawJson3(currentVid, defaultLang, raw);
                  }
                  setTracks((prev) => ({ ...prev, [defaultLang]: json }));
                  setShown((prev) => (prev.includes(defaultLang) ? prev : [defaultLang, ...prev]));
                }
              }
            } catch (_e) {
              // ignore native bridge fetch error
            }
          })();
        }, 0);
      }
    }
  }, [isAndroid, videoId]);

  useEffect(() => {
    if (!isAndroid) return;
    const unregister = registerLiveCaptionInterceptor((encoded) => {
      const payload = decodeInterceptedCaption(encoded);
      if (!payload) return;
      const urlVideoId = timedTextVideoId(payload.url);
      if (urlVideoId && urlVideoId !== videoId) return;

      logInterception("Intercepted caption payload arrived from bridge", {
        url: payload.url,
        byteLength: payload.rawData?.length,
      });

      // Discard invalid, non-JSON3, error pages, or empty subtitle payloads
      if (!isValidJsonSubtitleResponse(payload.rawData)) {
        console.warn("[Interception] Discarded non-JSON3 / bad response payload:", payload.url);
        logInterception("Discarded non-JSON3 / bad response payload", { url: payload.url });
        return;
      }

      const tracker = trackNetworkRequest(payload.url, "GET", "timedtext_interception");
      tracker.complete(200, payload.rawData);
      let requestUrl: URL | null = null;
      try {
        requestUrl = new URL(payload.url);
      } catch (_e) {
        // ignore malformed URL
      }
      const targetLanguage = requestUrl?.searchParams.get("tlang") || null;
      const lang = targetLanguage ?? requestUrl?.searchParams.get("lang") ?? null;
      const json = parseJson3(payload.rawData);
      if (!json) return;
      if (!targetLanguage) {
        setObservedUrl(payload.url);
        setDefaultCaptionsLoaded(true);
      }
      if (lang) {
        if (videoId) {
          saveCachedRawJson3(videoId, lang, payload.rawData);
          addDefaultSubtitleLanguage(videoId, lang);
          setDefaultSubtitleLanguages((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        }
        setTracks((prev) => ({ ...prev, [lang]: json }));
        setShown((prev) => (prev.includes(lang) ? prev : [lang, ...prev]));
        if (targetLanguage) {
          setYoutubeTranslatedLanguages((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        }
        setOpenPanels((prev) => (prev.subtitles ? prev : { ...prev, subtitles: true }));
        logSubtitlePopulation("Interception populated tracks state", {
          lang,
          isTarget: Boolean(targetLanguage),
          cues: json.events?.length,
        });
        if (autoSpeakOnFetch && targetLanguage && isTtsSpeakableLanguage(lang, baseLanguage)) {
          // Auto-enable "Speak" checkbox for the fetched language
          setSpoken((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        }
        if (targetLanguage) {
          speakFetchedLanguageName(lang, {
            method: "interception",
            cuesCount: json.events?.length,
          });
          notifySubtitleFetch(
            "completed",
            buildSubtitleFetchAnnouncement({
              languageName: LANGS.find((l) => l.code === lang)?.name || lang,
              langCode: lang,
              method: "interception",
            }),
            lang,
            LANGS.find((l) => l.code === lang)?.name || lang,
            { method: "interception", cuesCount: json.events?.length },
          );
        }

        const langMeta = LANGS.find((l) => l.code === lang);
        const cuesCount =
          json.events?.filter((ev) => ev.segs?.some((s) => s.utf8?.trim()))?.length || 0;
        setDetectedPlaygroundTracks((prev) => ({
          ...prev,
          [lang]: {
            lang,
            langName: langMeta?.name || lang,
            json,
            rawData: payload.rawData,
            url: payload.url,
            timestamp: Date.now(),
            cuesCount,
          },
        }));
      }
    });
    return () => {
      unregister();
    };
  }, [isAndroid, videoId, autoSpeakOnFetch, baseLanguage, speakFetchedLanguageName]);

  useEffect(() => {
    if (!tracks) return;
    setDetectedPlaygroundTracks((prev) => {
      const updated = { ...prev };
      let hasChanges = false;
      for (const [code, json] of Object.entries(tracks)) {
        if (!updated[code] && json) {
          const langMeta = LANGS.find((l) => l.code === code);
          const cuesCount =
            json.events?.filter((ev) => ev.segs?.some((s) => s.utf8?.trim()))?.length || 0;
          updated[code] = {
            lang: code,
            langName: langMeta?.name || code,
            json,
            rawData: JSON.stringify(json),
            url: "",
            timestamp: Date.now(),
            cuesCount,
          };
          hasChanges = true;
        }
      }
      return hasChanges ? updated : prev;
    });
  }, [tracks]);

  const targetLanguagesKey = useMemo(
    () => targetLanguages.filter(Boolean).join(","),
    [targetLanguages],
  );

  useEffect(() => {
    if (!isAndroid || !observedUrl || !defaultCaptionsLoaded) return;
    let defaultLang = "";
    try {
      defaultLang = new URL(observedUrl).searchParams.get("lang") || "";
    } catch (_e) {
      // ignore malformed URL
    }
    const selected = targetLanguagesKey
      ? Array.from(new Set(targetLanguagesKey.split(",").filter(Boolean)))
      : [];
    const activeVid = videoIdRef.current || "current";
    const pendingToAutoFetch = selected.filter(
      (code) =>
        (!defaultLang || code !== defaultLang) &&
        !tracksRef.current?.[code] &&
        !attemptedRef.current.has(`${observedUrl}|${code}`) &&
        !subtitleRequestQueue.isLangQueuedOrExecuting(activeVid, code),
    );
    if (pendingToAutoFetch.length > 0) {
      setCaptionStatus("Fetching live subtitles for favorite languages…");
      void fetchFavoriteLanguageSubtitles(pendingToAutoFetch, observedUrl);
    }
  }, [
    isAndroid,
    observedUrl,
    defaultCaptionsLoaded,
    targetLanguagesKey,
    fetchFavoriteLanguageSubtitles,
  ]);

  // Keep shown columns and spoken TTS synchronized with favorite languages by default
  const suppressNextShownSpokenAutoSyncRef = useRef(false);
  const processedDefaultFavsRef = useRef<Set<string> | null>(null);
  if (!processedDefaultFavsRef.current) {
    processedDefaultFavsRef.current = new Set([
      ...favoriteLanguages,
      ...targetLanguages,
      ...shown,
      ...spoken,
    ]);
  }
  useEffect(() => {
    if (suppressNextShownSpokenAutoSyncRef.current) {
      suppressNextShownSpokenAutoSyncRef.current = false;
      return;
    }
    const processedSet =
      processedDefaultFavsRef.current ??
      (processedDefaultFavsRef.current = new Set([...favoriteLanguages, ...targetLanguages]));
    const allFavs = Array.from(new Set([...favoriteLanguages, ...targetLanguages]));
    const newFavsToDefault = allFavs.filter((lang) => !processedSet.has(lang));
    if (newFavsToDefault.length > 0) {
      newFavsToDefault.forEach((l) => processedSet.add(l));
    }

    setShown((prevShown) => {
      const missingInShown = targetLanguages.filter((l) => !prevShown.includes(l));
      const toAdd = Array.from(new Set([...missingInShown, ...newFavsToDefault]));
      if (toAdd.length === 0) return prevShown;
      const next = Array.from(new Set([...prevShown, ...toAdd]));
      if (prevShown.length === next.length && prevShown.every((c, i) => c === next[i])) {
        return prevShown;
      }
      return next;
    });

    if (newFavsToDefault.length > 0) {
      setSpoken((prevSpoken) => {
        const next = Array.from(new Set([...prevSpoken, ...newFavsToDefault]));
        if (prevSpoken.length === next.length && prevSpoken.every((c, i) => c === next[i])) {
          return prevSpoken;
        }
        return next;
      });
    }
  }, [targetLanguages, favoriteLanguages]);

  useEffect(() => {
    if (themeWasSelectedRef.current) return;
    const saved = window.localStorage.getItem("parallel-subtitles-theme");
    if (saved === "light" || saved === "dark" || saved === "dark-blue") {
      setTheme(saved);
    } else {
      setTheme("dark-blue");
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.remove("dark", "dark-blue");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else if (theme === "dark-blue") {
      document.documentElement.classList.add("dark", "dark-blue");
    }
    window.localStorage.setItem("parallel-subtitles-theme", theme);
  }, [theme]);

  useEffect(() => {
    setIsHydrated(true);
    // Sync client-persisted preferences post-hydration to eliminate SSR mismatches
    const isAndroidEnvironment =
      Boolean(nativeShell()) ||
      new URLSearchParams(window.location.search).get("android") === "true";
    if (isAndroidEnvironment) {
      setIsAndroid(true);
      setSubtitlesLimit(10);
      setSubtitlesPage(1);
    }
    const savedLangs = getUserLearningLanguages();
    const activeVid = videoIdRef.current || parseVideoId(window.location.search) || DEMO_VIDEO;
    const videoSaved = loadVideoSettings(activeVid);
    const hasVideoSavedTargets = Boolean(
      videoSaved?.targetLanguages &&
      Array.isArray(videoSaved.targetLanguages) &&
      videoSaved.targetLanguages.length > 0,
    );
    if (savedLangs && savedLangs.length > 0 && !hasVideoSavedTargets) {
      setTargetLanguages((prev) => (prev.length > 0 ? prev : savedLangs));
      if (getShownLanguagesPreference() === null) {
        setShown((prev) => Array.from(new Set([...prev, ...savedLangs])));
      }
      if (getSpokenLanguagesPreference() === null) {
        setSpoken((prev) => Array.from(new Set([...prev, ...savedLangs])));
      }
    }
    setAudioTrackModeState(getAudioTrackMode());
    const persistedAutoScroll = getAutoScrollSetting();
    setAutoFocusState(persistedAutoScroll);
    if (persistedAutoScroll) {
      setDisableScrollingState(false);
      setDisableAutoFocusState(false);
      setDisableScrollingSetting(false);
      setDisableAutoFocusSetting(false);
    }
    if (typeof window !== "undefined") {
      const urlDebug = new URLSearchParams(window.location.search).get("debug");
      if (urlDebug === null && isDeveloperModeEnabled()) {
        setDebugModeState(true);
      }
    }

    // Prevent background pause on visibility changes
    try {
      if (typeof document !== "undefined") {
        Object.defineProperty(document, "hidden", {
          get: () => false,
          configurable: true,
        });
        Object.defineProperty(document, "visibilityState", {
          get: () => "visible",
          configurable: true,
        });
        window.addEventListener("visibilitychange", (e) => e.stopImmediatePropagation(), true);
      }
    } catch (_e) {
      // Ignore in restricted environments
    }
  }, []);

  useEffect(() => {
    const cleanupMedia = initBackgroundMediaManager({
      onPlay: () => {
        unlockTtsAudioPlayback();
        lastPlayOrResumeStartedAtRef.current = Date.now();
        setIsSetupPaused(false);
        if (st.current) {
          st.current.isSetupPaused = false;
        }
        userExplicitlyPausedRef.current = false;
        try {
          player.current?.playVideo?.();
          setIsVideoPlaying(true);
          setPauseReason(null);
        } catch (_err) {
          // ignore playback error
        }
      },
      onPause: () => {
        const now = Date.now();
        const mediaCmdMeta = getLastMediaCommandMeta();
        const msSincePlayOrResume =
          lastPlayOrResumeStartedAtRef.current > 0
            ? now - lastPlayOrResumeStartedAtRef.current
            : null;
        const msSinceTtsFinished =
          lastTtsSectionFinishedAtRef.current > 0
            ? now - lastTtsSectionFinishedAtRef.current
            : null;
        const isVisible =
          typeof document !== "undefined" ? document.visibilityState === "visible" : true;

        logStateMachineAction("MEDIA_SESSION_PAUSE_RECEIVED", {
          videoId: videoIdRef.current,
          source: mediaCmdMeta.source || "unknown",
          msSincePlayOrResume,
          msSinceTtsFinished,
          isVisible,
          isVideoPlaying: isVideoPlayingRef.current,
          busy: busy.current,
          isSetupPaused: Boolean(st.current?.isSetupPaused),
        });

        // Guard against Chromium/Android internal AudioFocus bounces triggered immediately when
        // WebView <video> or Android TextToSpeech starts/resumes playback in the same process.
        const isInResumeWindow =
          (msSincePlayOrResume !== null && msSincePlayOrResume < 1500) ||
          (msSinceTtsFinished !== null && msSinceTtsFinished < 1500);
        const isWebMediaSessionInNativeShell =
          isAndroidRef.current && mediaCmdMeta.source === "web_media_session";
        const isExplicitNativeMediaCmd = mediaCmdMeta.source === "native_media_command";
        const shouldSuppressSpuriousPause =
          !isExplicitNativeMediaCmd &&
          !st.current?.isSetupPaused &&
          ((isInResumeWindow && (isVisible || isWebMediaSessionInNativeShell)) ||
            (isWebMediaSessionInNativeShell &&
              isVideoPlayingRef.current &&
              !userExplicitlyPausedRef.current &&
              !busy.current));

        if (shouldSuppressSpuriousPause) {
          logStateMachineAction("SPURIOUS_MEDIA_PAUSE_IGNORED", {
            videoId: videoIdRef.current,
            source: mediaCmdMeta.source || "unknown",
            msSincePlayOrResume,
            msSinceTtsFinished,
            isVisible,
            reason: isWebMediaSessionInNativeShell
              ? "android_webview_self_focus_loss"
              : "resume_window_focus_bounce",
          });
          try {
            if (!busy.current && !userExplicitlyPausedRef.current) {
              player.current?.playVideo?.();
              setIsVideoPlaying(true);
              setPauseReason(null);
            }
          } catch (_err) {
            // ignore resume attempt error
          }
          return;
        }

        lastPlayOrResumeStartedAtRef.current = 0;
        userExplicitlyPausedRef.current = true;
        try {
          multiVideoPlayerRegistry.pauseAllExcept();
          player.current?.pauseVideo?.();
          setIsVideoPlaying(false);
          setPauseReason("Paused via system media controls");
        } catch (_err) {
          // ignore pause error
        }
        cancelSpeech();
        busy.current = false;
        setSpeakingLang(null);
        setSpeakingRow(-1);
        setSpeechProgress(null);
      },
      onSeek: (seconds: number) => {
        try {
          handleSeekRef.current(seconds);
        } catch (_err) {
          // ignore seek error
        }
      },
      onStop: () => {
        try {
          player.current?.stopVideo?.();
          setIsVideoPlaying(false);
        } catch (_err) {
          // ignore stop error
        }
        cancelSpeech();
        busy.current = false;
        setSpeakingLang(null);
        setSpeakingRow(-1);
        setSpeechProgress(null);
      },
      onNextSection: () => {
        try {
          const p = player.current;
          if (!p?.getCurrentTime) return;
          const currentMs = p.getCurrentTime() * 1000;
          const currentRows = st.current.rows;
          const nextCue = currentRows.find((r) => r.start > currentMs + 500);
          if (nextCue) {
            p.seekTo?.(nextCue.start / 1000, true);
          }
        } catch (_err) {
          // ignore section jump error
        }
      },
      onPrevSection: () => {
        try {
          const p = player.current;
          if (!p?.getCurrentTime) return;
          const currentMs = p.getCurrentTime() * 1000;
          const currentRows = st.current.rows;
          const prevCues = currentRows.filter((r) => r.start < currentMs - 1500);
          const prevCue = prevCues[prevCues.length - 1];
          if (prevCue) {
            p.seekTo?.(prevCue.start / 1000, true);
          } else {
            p.seekTo?.(0, true);
          }
        } catch (_err) {
          // ignore section jump error
        }
      },
    });
    return cleanupMedia;
  }, []);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      !window.speechSynthesis
    ) {
      return;
    }
    const refreshVoices = () => {
      try {
        const raw = window.speechSynthesis.getVoices() || [];
        if (raw.length > 0) {
          const deduped = deduplicateVoices(raw);
          setCachedVoices(deduped);
          setVoices(deduped);
        }
      } catch (_e) {
        // Ignore getVoices errors
      }
    };
    refreshVoices();
    try {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    } catch (_e) {
      // ignore
    }
    try {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
    } catch (_e) {
      // ignore
    }

    const timer1 = setTimeout(refreshVoices, 250);
    const timer2 = setTimeout(refreshVoices, 1000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      try {
        window.speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
      } catch (_e) {
        // ignore
      }
      try {
        if (window.speechSynthesis.onvoiceschanged === refreshVoices) {
          window.speechSynthesis.onvoiceschanged = null;
        }
      } catch (_e) {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    // Fixtures exist only for the demo video and only in the web demo. Never load them
    // on Android (the bridge may be detected after first render) or for any other video.
    if (isAndroid || nativeShell() || videoId !== DEMO_VIDEO) return;
    let cancelled = false;
    Promise.all(
      LANGS.map(async (l) => {
        const fixtureUrl = getFixturesUrl(DEMO_VIDEO, l.code);
        const tracker = trackNetworkRequest(fixtureUrl, "GET", "fetch");
        try {
          const response = await fetch(fixtureUrl);
          let text = "";
          let valid = response.ok;
          if (valid) {
            text = await response.text();
            if (text.trim().startsWith("<")) {
              valid = false;
            }
          }
          let j = valid ? parseJson3(text) : null;
          if (!j) {
            // Resilient fallback to authentic bundled fixture
            const bundled = JSON3_RAW_MAP[l.code] || "";
            if (bundled) {
              j = parseJson3(bundled);
              text = bundled;
            }
          }
          tracker.complete(200, text);
          return j ? ([l.code, j] as const) : null;
        } catch {
          const bundled = JSON3_RAW_MAP[l.code] || "";
          const j = bundled ? parseJson3(bundled) : null;
          tracker.complete(200, bundled);
          return j ? ([l.code, j] as const) : null;
        }
      }),
    ).then((entries) => {
      if (cancelled || nativeShell()) return;
      const validEntries = entries.filter(
        (entry): entry is readonly [string, Json3] => entry !== null,
      );
      const newTracks = Object.fromEntries(validEntries);
      startSubtitlesTransition(() => {
        setTracks((prev) => ({ ...newTracks, ...(prev || {}) }));
        // Automatically show all loaded demo tracks
        setShown((prev) => Array.from(new Set([...prev, ...Object.keys(newTracks)])));
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isAndroid, videoId]);

  const hasPerLangSkipIncomplete = useMemo(
    () => Object.values(languageSkipIncomplete).some((v) => v === true),
    [languageSkipIncomplete],
  );
  const rawRows = useMemo<Row[]>(
    () =>
      tracks && baseLanguage
        ? simpleAlign(tracks, baseLanguage, simpleParserConfig, {
            preserveTrailingComma: hasPerLangSkipIncomplete,
          })
        : [],
    [tracks, baseLanguage, simpleParserConfig, hasPerLangSkipIncomplete],
  );

  const rows = useMemo<Row[]>(() => {
    const cleanedRows = rawRows.map((row) => {
      let changed = false;
      const texts = { ...row.texts };
      for (const [lang, text] of Object.entries(texts)) {
        const cleaned = removeAngleBrackets(text);
        if (cleaned !== text) {
          texts[lang] = cleaned;
          changed = true;
        }
      }
      return changed ? { ...row, texts } : row;
    });
    return mergeOnDemandSubtitleRows(cleanedRows, onDemandTranslations, tracks);
  }, [rawRows, onDemandTranslations, tracks]);

  // Clear on-demand translations when full authentic YouTube subtitles arrive for a language
  useEffect(() => {
    if (!tracks) return;
    Object.keys(tracks).forEach((code) => {
      if (tracks[code]?.events && tracks[code]!.events!.length > 0) {
        clearOnDemandTranslations(videoId, code);
      }
    });
    setOnDemandTranslations((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.keys(next).forEach((code) => {
        if (findFetchedSubtitleLanguage(tracks, code)) {
          clearOnDemandTranslations(videoId, code);
          delete next[code];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [tracks, videoId]);

  // Translate next X=10 sentences ahead on demand until YouTube timedtext subtitles arrive
  useEffect(() => {
    if (!enableOnDemandTranslation) return;
    if (!videoId || !baseLanguage || !rawRows || rawRows.length === 0) return;

    const pendingLangs = Array.from(
      new Set([...targetLanguages, ...favoriteLanguages, ...spoken, ...shown]),
    )
      .map((item) =>
        typeof item === "string"
          ? item.trim()
          : item &&
              typeof item === "object" &&
              "code" in item &&
              typeof (item as { code?: unknown }).code === "string"
            ? (item as { code: string }).code.trim()
            : "",
      )
      .filter((s): s is string => typeof s === "string" && s.length > 0)
      .filter(
        (code) =>
          code !== baseLanguage &&
          !findFetchedSubtitleLanguage(tracks, code) &&
          isLanguageSpoken(code, spoken),
      );

    if (pendingLangs.length === 0) return;

    const sourceSentences = rawRows.map((r) => r.texts[baseLanguage] || "");
    const startIndex = Math.max(0, active >= 0 ? active : 0);
    const translationGeneration = parserTranslationGeneration.current;

    pendingLangs.forEach((targetLang) => {
      translateSentencesAhead({
        videoId,
        fromLang: baseLanguage,
        toLang: targetLang,
        sentences: sourceSentences,
        startIndex,
        sentencesAhead: onDemandAheadCount,
        isSentenceEligibleForTts: (idx) => {
          const sent = sourceSentences[idx] || "";
          const langMaxWords = getEffectiveLanguageMaxWords(
            targetLang,
            languageMaxWordsRef.current,
            simpleParserConfig.maxWordsPerSentence,
          );
          if (!isSentenceWithinWordLimit(sent, langMaxWords)) {
            return false;
          }
          const langSkipIncomplete = getEffectiveLanguageSkipIncomplete(
            targetLang,
            languageSkipIncompleteRef.current,
            Boolean(simpleParserConfig.skipIncompleteSentences),
          );
          if (langSkipIncomplete && !isCompleteSentence(sent)) {
            return false;
          }
          const ratio = getLanguageTtsRatio(ttsRatios, targetLang);
          const pLang = resolveEffectivePrimaryTtsLang({
            primaryLang: primaryTtsLang,
            spoken,
            baseLanguage,
            blacklist: ttsBlacklist,
          });
          const pRatio = pLang ? getLanguageTtsRatio(ttsRatios, pLang) : 1;
          return isLanguageEligibleForTtsWithRole({
            rowIdx: idx,
            langCode: targetLang,
            ratio,
            primaryLang: pLang,
            primaryRatio: pRatio,
            blacklist: ttsBlacklist,
          });
        },
        onSentenceTranslated: (idx, trans) => {
          if (translationGeneration !== parserTranslationGeneration.current) return;
          if (findFetchedSubtitleLanguage(tracksRef.current, targetLang)) return;
          setOnDemandTranslations((prev) => {
            if (findFetchedSubtitleLanguage(tracksRef.current, targetLang)) return prev;
            const lMap = prev[targetLang] || {};
            if (lMap[idx] === trans) return prev;
            return {
              ...prev,
              [targetLang]: {
                ...lMap,
                [idx]: trans,
              },
            };
          });
        },
      }).catch((err) => {
        console.warn(`[OnDemandTranslation] Error translating ahead for ${targetLang}:`, err);
      });
    });
  }, [
    enableOnDemandTranslation,
    videoId,
    baseLanguage,
    rawRows,
    active,
    targetLanguages,
    favoriteLanguages,
    spoken,
    shown,
    tracks,
    onDemandAheadCount,
    ttsRatios,
    primaryTtsLang,
    ttsBlacklist,
    simpleParserConfig.maxWordsPerSentence,
    simpleParserConfig.skipIncompleteSentences,
  ]);

  const activeCatalog = useMemo(() => {
    if (!isAndroid) return LANGS;
    const activeCodes = new Set([
      ...targetLanguages,
      ...shown,
      ...spoken,
      baseLanguage,
      ...(tracks ? Object.keys(tracks) : []),
    ]);
    const seen = new Set<string>();
    return Array.from(activeCodes)
      .map(getLanguageMeta)
      .filter((meta) => {
        if (!meta?.code || seen.has(meta.code)) return false;
        seen.add(meta.code);
        return true;
      });
  }, [isAndroid, targetLanguages, shown, spoken, baseLanguage, tracks]);

  useEffect(() => {
    setLanguageOrder((prev) => {
      const targetSet = new Set([...targetLanguages, ...favoriteLanguages]);
      const remaining = prev.filter((c) => !targetSet.has(c));
      const next = [...Array.from(targetSet), ...remaining];
      if (prev.length === next.length && prev.every((c, i) => c === next[i])) return prev;
      return next;
    });
  }, [targetLanguages, favoriteLanguages]);

  // Register live application state provider for diagnostic reports and troubleshooting exports
  useEffect(() => {
    registerAppStateProvider(() => {
      let playerStateNum: number | undefined;
      let playerCurrentSec: number | undefined;
      try {
        playerStateNum = player.current?.getPlayerState?.();
        playerCurrentSec = player.current?.getCurrentTime?.();
      } catch {
        // ignore iframe access error
      }
      return {
        videoId,
        mode: workflowMode,
        stage: workflowMode === "beginner" ? beginnerActiveTab : currentAccordionStage,
        isVideoPlaying,
        pauseReason,
        playerState: playerStateNum,
        currentTime: playerCurrentSec,
        baseLanguage,
        targetLanguages,
        favoriteLanguages,
        loadedTracks: Object.keys(tracks || {}),
        rowsCount: rows?.length || 0,
        speakingRow,
        speakingLang,
        isZeroKnowledgeActive: Object.values(zeroKnowledgeMap || {}).some(Boolean),
        zeroKnowledgeLanguages: Object.entries(zeroKnowledgeMap || {})
          .filter(([, v]) => v)
          .map(([k]) => k),
        wordTranslationLanguage: wordTranslationLang || "",
        effectiveWordTranslationLanguage: resolveEffectiveWordTranslationLanguage(
          baseLanguage,
          wordTranslationLang,
        ),
        isAudioTrackMode: audioTrackMode,
        ttsConfig: {
          isTtsPlayEnabled,
          pauseMode,
          sectionOrder,
          spoken,
          rates,
          ttsRatios,
          ttsVolumes,
          ttsBlacklist,
          useAlternativeTts: typeof window !== "undefined" ? getUseAlternativeTts() : false,
          alternativeTtsMode:
            typeof window !== "undefined" ? getAlternativeTtsMode() : "fallback_only",
          ttsFallbackOrder:
            typeof window !== "undefined" ? getTtsFallbackOrder() : DEFAULT_TTS_FALLBACK_ORDER,
          ttsOnDemandAheadCount: TTS_SERVICE_ON_DEMAND_AHEAD_COUNT,
          lovableTtsProvider: typeof window !== "undefined" ? getLovableTtsProvider() : "auto",
          alternativeTtsAnonymous:
            typeof window !== "undefined" ? getAlternativeTtsAnonymousMode() : false,
          isBackgroundAudioEnabled: backgroundAudioEnabled,
        },
        lastTtsAttempt: getLastAlternativeTtsAttemptMeta(),
        timestamp: new Date().toISOString(),
      };
    });
  }, [
    videoId,
    workflowMode,
    beginnerActiveTab,
    currentAccordionStage,
    isVideoPlaying,
    pauseReason,
    baseLanguage,
    targetLanguages,
    favoriteLanguages,
    tracks,
    rows,
    speakingRow,
    speakingLang,
    zeroKnowledgeMap,
    wordTranslationLang,
    audioTrackMode,
    isTtsPlayEnabled,
    pauseMode,
    sectionOrder,
    spoken,
    rates,
    ttsRatios,
    ttsVolumes,
    ttsBlacklist,
    backgroundAudioEnabled,
  ]);

  // Main screen presents favorite languages and intercepted tracks for show/hide, speech toggles, ordering, and per-language TTS controls
  const orderedLangs = useMemo(() => {
    // Collect all active language codes across selections and loaded state
    const activeLanguageCodes = new Set<string>([
      ...targetLanguages,
      ...favoriteLanguages,
      ...shown,
      ...spoken,
      ...(baseLanguage ? [baseLanguage] : []),
      ...(tracks ? Object.keys(tracks) : []),
      ...Object.keys(onDemandTranslations),
      ...(isAndroid ? [] : LANGS.map((l) => l.code)),
    ]);

    const list = languageOrder
      .filter((code) => activeLanguageCodes.has(code))
      .map((code) => getLanguageMeta(code));

    // Append any active languages not yet present in languageOrder
    activeLanguageCodes.forEach((code) => {
      if (!list.some((l) => l.code === code)) {
        list.push(getLanguageMeta(code));
      }
    });

    // Keep clicked / selected favorite languages strictly on top and guarantee strictly unique codes
    const selected = list.filter((l) => targetLanguages.includes(l.code));
    const unselected = list.filter((l) => !targetLanguages.includes(l.code));
    const seenCodes = new Set<string>();
    return [...selected, ...unselected].filter((l) => {
      if (!l || !l.code || seenCodes.has(l.code)) return false;
      seenCodes.add(l.code);
      return true;
    });
  }, [
    isAndroid,
    languageOrder,
    targetLanguages,
    favoriteLanguages,
    shown,
    spoken,
    baseLanguage,
    tracks,
    onDemandTranslations,
  ]);
  const st = useRef({
    rows,
    spoken,
    rates,
    ttsRatios,
    ttsLanguageOrders,
    primaryTtsLang,
    voiceSelections,
    pauseMode,
    orderedLangs,
    audioTrackMode,
    sectionOrder,
    isSetupPaused,
    isTtsPlayEnabled,
    baseLanguage,
    wordTranslationLanguage: wordTranslationLang,
    ttsBlacklist,
    ttsVolumes,
  });
  st.current = {
    rows,
    spoken,
    rates,
    ttsRatios,
    ttsLanguageOrders,
    primaryTtsLang,
    voiceSelections,
    pauseMode,
    orderedLangs,
    audioTrackMode,
    sectionOrder,
    isSetupPaused,
    isTtsPlayEnabled,
    baseLanguage,
    wordTranslationLanguage: wordTranslationLang,
    ttsBlacklist,
    ttsVolumes,
  };

  const [useAlternativePlayerView, setUseAlternativePlayerView] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        return localStorage.getItem("subtitle_sync_alternative_player_view") === "true";
      } catch {
        return false;
      }
    }
    return false;
  });
  const useAlternativePlayerViewRef = useRef(useAlternativePlayerView);
  useAlternativePlayerViewRef.current = useAlternativePlayerView;

  const handleToggleAlternativePlayerView = useCallback(() => {
    setUseAlternativePlayerView((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("subtitle_sync_alternative_player_view", String(next));
        } catch {
          // ignore storage error
        }
      }
      return next;
    });
  }, []);

  const [showWordBalloonLearningView, setShowWordBalloonLearningView] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const stageParam = params.get("stage");
        if (stageParam === "5" || stageParam === "learning") {
          return true;
        }
        // Clear any stale learning-view persistence so Video stage never boots stuck in Word Game
        localStorage.setItem("subtitle_sync_word_balloon_learning_view", "false");
      } catch {
        return false;
      }
    }
    return false;
  });

  const showWordBalloonLearningViewRef = useRef<boolean>(showWordBalloonLearningView);
  useEffect(() => {
    showWordBalloonLearningViewRef.current = showWordBalloonLearningView;
  }, [showWordBalloonLearningView]);

  const handleToggleWordBalloonLearningView = useCallback(() => {
    setShowWordBalloonLearningView((prev) => {
      const next = !prev;
      if (next) {
        pauseBothVideoAndTts();
      }
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("subtitle_sync_word_balloon_learning_view", String(next));
        } catch {
          // ignore storage error
        }
      }
      return next;
    });
  }, [pauseBothVideoAndTts]);

  // Ensure video is paused immediately when entering Word Balloon Learning Game or Stage 5
  useEffect(() => {
    if (showWordBalloonLearningView || currentAccordionStage === 5) {
      pauseBothVideoAndTts();
    }
  }, [showWordBalloonLearningView, currentAccordionStage, pauseBothVideoAndTts]);

  const [isVideoFullscreen, setIsVideoFullscreen] = useState<boolean>(false);
  const [showCanvasBalloonGame, setShowCanvasBalloonGame] = useState<boolean>(false);

  useEffect(() => {
    if (!debugMode && showCanvasBalloonGame) {
      setShowCanvasBalloonGame(false);
    }
  }, [debugMode, showCanvasBalloonGame]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = Boolean(
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement ||
        (document as unknown as { mozFullScreenElement?: Element }).mozFullScreenElement ||
        (document as unknown as { msFullscreenElement?: Element }).msFullscreenElement,
      );
      setIsVideoFullscreen(isFs);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const isFs = Boolean(
      document.fullscreenElement ||
      (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement ||
      (document as unknown as { mozFullScreenElement?: Element }).mozFullScreenElement ||
      (document as unknown as { msFullscreenElement?: Element }).msFullscreenElement,
    );

    if (!isFs) {
      const candidates = [
        workflowMode === "beginner"
          ? document.getElementById("beginner-player-slot-container")
          : document.getElementById("video-player-fullscreen-container"),
        document.getElementById("video-player-fullscreen-container"),
        document.getElementById("beginner-player-slot-container"),
      ].filter((el): el is HTMLElement => Boolean(el));
      const target =
        candidates.find((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }) ||
        candidates[0] ||
        document.documentElement;
      if (target.requestFullscreen) {
        target.requestFullscreen().catch(() => {});
      } else if (
        (target as unknown as { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen
      ) {
        (target as unknown as { webkitRequestFullscreen: () => void }).webkitRequestFullscreen();
      } else if (
        (target as unknown as { mozRequestFullScreen?: () => void }).mozRequestFullScreen
      ) {
        (target as unknown as { mozRequestFullScreen: () => void }).mozRequestFullScreen();
      } else if ((target as unknown as { msRequestFullscreen?: () => void }).msRequestFullscreen) {
        (target as unknown as { msRequestFullscreen: () => void }).msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (
        (document as unknown as { webkitExitFullscreen?: () => void }).webkitExitFullscreen
      ) {
        (document as unknown as { webkitExitFullscreen: () => void }).webkitExitFullscreen();
      } else if (
        (document as unknown as { mozCancelFullScreen?: () => void }).mozCancelFullScreen
      ) {
        (document as unknown as { mozCancelFullScreen: () => void }).mozCancelFullScreen();
      } else if ((document as unknown as { msExitFullscreen?: () => void }).msExitFullscreen) {
        (document as unknown as { msExitFullscreen: () => void }).msExitFullscreen();
      }
    }
  }, [workflowMode]);

  const [selectedAlternativeTtsLang, setSelectedAlternativeTtsLang] = useState<string>("");

  const currentTtsPlayLang = useMemo(() => {
    if (speakingLang) return speakingLang;
    if (selectedAlternativeTtsLang) return selectedAlternativeTtsLang;
    if (primaryTtsLangState && primaryTtsLangState !== baseLanguage) return primaryTtsLangState;
    const nonBase = targetLanguages.find((l) => l !== baseLanguage);
    if (nonBase) return nonBase;
    return targetLanguages[0] || (baseLanguage === "es" ? "en" : "es");
  }, [
    speakingLang,
    selectedAlternativeTtsLang,
    primaryTtsLangState,
    baseLanguage,
    targetLanguages,
  ]);

  const currentTtsPlayLangName = useMemo(() => {
    const norm = currentTtsPlayLang === "iw" ? "he" : currentTtsPlayLang;
    return LANGS.find((l) => l.code === norm)?.name || norm.toUpperCase();
  }, [currentTtsPlayLang]);

  const baseLanguageName = useMemo(() => {
    const norm = baseLanguage === "iw" ? "he" : baseLanguage;
    return LANGS.find((l) => l.code === norm)?.name || norm.toUpperCase();
  }, [baseLanguage]);

  const currentAlternativeSentence = useMemo(() => {
    const rowIdx = speakingRow >= 0 ? speakingRow : active >= 0 ? active : rows.length > 0 ? 0 : -1;
    if (rowIdx >= 0 && rows[rowIdx]?.texts) {
      return rows[rowIdx].texts[baseLanguage] || Object.values(rows[rowIdx].texts)[0] || "";
    }
    return "";
  }, [speakingRow, active, rows, baseLanguage]);

  const currentAlternativeTranslation = useMemo(() => {
    const rowIdx = speakingRow >= 0 ? speakingRow : active >= 0 ? active : rows.length > 0 ? 0 : -1;
    if (rowIdx >= 0 && rows[rowIdx]?.texts) {
      return rows[rowIdx].texts[currentTtsPlayLang] || "";
    }
    return "";
  }, [speakingRow, active, rows, currentTtsPlayLang]);

  const availableAlternativeTtsLanguages = useMemo(() => {
    const trackCodes = tracks ? Object.keys(tracks) : [];
    const allCodes = Array.from(
      new Set(
        [
          currentTtsPlayLang,
          ...targetLanguages,
          ...defaultSubtitleLanguages,
          ...trackCodes,
          ...favoriteLanguages,
        ].filter((c) => Boolean(c) && c !== baseLanguage),
      ),
    );
    if (allCodes.length === 0 && targetLanguages.length > 0) {
      allCodes.push(...targetLanguages);
    }
    return allCodes.map((code) => {
      const norm = code === "iw" ? "he" : code;
      return {
        code,
        name: LANGS.find((l) => l.code === norm)?.name || norm.toUpperCase(),
      };
    });
  }, [
    currentTtsPlayLang,
    targetLanguages,
    defaultSubtitleLanguages,
    tracks,
    favoriteLanguages,
    baseLanguage,
  ]);

  historyContextRef.current = {
    videoId: videoId || "",
    videoTitle: topScreenTitle || videoId || "",
    videoTimeSec: playbackCurrentTime || 0,
    baseLanguage: baseLanguage || "en",
    wordTranslationLanguage: wordTranslationLang || "",
    activeRow: active,
    rows,
  };

  const handleCancelAlternativeSpeech = useCallback(() => {
    cancelSpeech();
  }, []);

  const listeningGamePlaybackControlsRef = useRef<ListeningGamePlaybackControls | null>(null);
  const pendingListeningPlayRef = useRef<boolean>(false);
  const [listeningGamePlaybackState, setListeningGamePlaybackState] =
    useState<ListeningGamePlaybackState>({
      isPlaying: false,
      list: null,
      selectedList: "words",
      current: null,
      total: null,
      hasItems: false,
    });

  const isListeningGameActiveInView =
    workflowMode === "beginner"
      ? Boolean(showWordBalloonLearningView && beginnerActiveTab === "video")
      : Boolean(
          activeTopTab === "viewer" && (showWordBalloonLearningView || currentAccordionStage === 5),
        );

  const handleRegisterListeningPlaybackControls = useCallback(
    (controls: ListeningGamePlaybackControls | null) => {
      listeningGamePlaybackControlsRef.current = controls;
      if (controls && pendingListeningPlayRef.current) {
        pendingListeningPlayRef.current = false;
        setTimeout(() => {
          listeningGamePlaybackControlsRef.current?.play();
        }, 0);
      }
    },
    [],
  );

  const handlePlayListeningGameFromFloating = useCallback(() => {
    unlockTtsAudioPlayback();
    setIsSetupPaused(false);
    if (st.current) {
      st.current.isSetupPaused = false;
    }
    if (isVideoPlaying) {
      pauseBothVideoAndTts();
    }

    if (isListeningGameActiveInView && listeningGamePlaybackControlsRef.current) {
      pendingListeningPlayRef.current = false;
      listeningGamePlaybackControlsRef.current.play();
      return;
    }

    pendingListeningPlayRef.current = true;
    setShowWordBalloonLearningView(true);
    try {
      localStorage.setItem("subtitle_sync_word_balloon_learning_view", "true");
    } catch {
      // ignore storage error
    }
    if (workflowMode === "expert") {
      setActiveTopTab("viewer");
      setShowOtherSettingsAccordions(false);
      setCurrentAccordionStage(5);
      setOpenPanels((prev) => ({ ...prev, player: true }));
    } else {
      setBeginnerActiveTab("video");
    }

    if (listeningGamePlaybackControlsRef.current) {
      pendingListeningPlayRef.current = false;
      setTimeout(() => {
        listeningGamePlaybackControlsRef.current?.play();
      }, 30);
    }
  }, [isListeningGameActiveInView, isVideoPlaying, pauseBothVideoAndTts, workflowMode]);

  const handleStopListeningGameFromFloating = useCallback(() => {
    pendingListeningPlayRef.current = false;
    listeningGamePlaybackControlsRef.current?.stop();
    cancelSpeech();
  }, []);

  const handleToggleListeningGameFromFloating = useCallback(() => {
    if (listeningGamePlaybackState.isPlaying) {
      handleStopListeningGameFromFloating();
    } else {
      handlePlayListeningGameFromFloating();
    }
  }, [
    handlePlayListeningGameFromFloating,
    handleStopListeningGameFromFloating,
    listeningGamePlaybackState.isPlaying,
  ]);

  const handleLoadSampleSubtitlesForGame = useCallback(() => {
    const validEntries = Object.entries(JSON3_RAW_MAP)
      .map(([code, raw]) => {
        const j = parseJson3(raw);
        return j ? ([code, j] as const) : null;
      })
      .filter((entry): entry is [string, Json3] => entry !== null);
    if (validEntries.length > 0) {
      setTracks(Object.fromEntries(validEntries));
      setObservedUrl("https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=en&fmt=json3");
    }
  }, []);

  const handleSpeakTextFromAlternativeView = useCallback(
    (textToSpeak: string, langCode: string, options?: { rateOverride?: number }): Promise<void> => {
      if (!textToSpeak || !textToSpeak.trim()) return Promise.resolve();
      unlockTtsAudioPlayback();
      const langMeta = (isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS).find(
        (l) => l.code === langCode,
      );
      const ttsLang = langMeta?.tts || langCode;
      const rate =
        typeof options?.rateOverride === "number" && Number.isFinite(options.rateOverride)
          ? Math.max(0.25, Math.min(2.5, options.rateOverride))
          : (rates[langCode] ?? 1.0);
      const voice = voiceSelections[langCode] ?? "";
      const volume = getLanguageTtsVolume(ttsVolumes, langCode);
      const rowIdx =
        speakingRow >= 0 ? speakingRow : active >= 0 ? active : rows.length > 0 ? 0 : -1;
      const rowObj = rowIdx >= 0 ? rows[rowIdx] : undefined;
      const baseSentence =
        rowObj?.texts?.[baseLanguage] || currentAlternativeSentence || textToSpeak;
      const resolvedTranslationLang =
        langCode === baseLanguage ? currentTtsPlayLang || langCode : langCode;
      const resolvedTranslationText =
        langCode === baseLanguage
          ? currentAlternativeTranslation || rowObj?.texts?.[resolvedTranslationLang] || textToSpeak
          : textToSpeak;
      recordTtsPlayHistory({
        videoId,
        videoTitle: topScreenTitle,
        videoTimeSec: player.current?.getCurrentTime?.() ?? playbackCurrentTime ?? 0,
        rowIndex: rowIdx,
        sentence: baseSentence,
        playedText: textToSpeak,
        spokenLang: langCode,
        baseLang: baseLanguage,
        translationText: resolvedTranslationText,
        translationLang: resolvedTranslationLang,
        ttsProvider: getActiveTtsProviderLabel(),
        source: "learning_or_alternative_view",
      });
      return speak(textToSpeak, ttsLang, rate, voice, rowIdx, setSpeechProgress, volume, {
        progressLang: langCode,
        sentenceText:
          rowObj?.texts?.[langCode] ??
          (langCode === baseLanguage ? currentAlternativeSentence : currentAlternativeTranslation),
      });
    },
    [
      speakingRow,
      active,
      rates,
      voiceSelections,
      isAndroid,
      ttsVolumes,
      rows,
      baseLanguage,
      currentAlternativeSentence,
      currentAlternativeTranslation,
      currentTtsPlayLang,
      videoId,
      topScreenTitle,
      playbackCurrentTime,
    ],
  );

  const handleCycleUserTtsRate = useCallback(
    (langCode: string) => {
      const steps = [0.8, 1.0, 1.2, 1.5];
      const current = rates[langCode] ?? 1.0;
      const nextRate = steps.find((step) => step > current + 0.05) ?? steps[0];
      recordUserInteraction(Date.now());
      setRates((prev) => ({ ...prev, [langCode]: nextRate }));
      saveTtsRatePreference(langCode, nextRate);
      if (videoId) {
        saveVideoSettings(videoId, { ttsRates: { [langCode]: nextRate } });
      }
    },
    [rates, videoId],
  );

  const handleToggleUserLearningLanguage = useCallback(
    (langCode: string) => {
      const exists = targetLanguages.includes(langCode);
      if (exists && targetLanguages.length <= 1) {
        return;
      }
      const next = exists
        ? targetLanguages.filter((c) => c !== langCode)
        : [...targetLanguages, langCode];
      handleTargetLanguagesChange(next);
      if (exists) {
        if (selectedAlternativeTtsLang === langCode) {
          setSelectedAlternativeTtsLang(next[0] || baseLanguage || "en");
        }
      } else {
        setSelectedAlternativeTtsLang(langCode);
      }
    },
    [targetLanguages, selectedAlternativeTtsLang, baseLanguage],
  );

  const runStartupTtsCheck = useCallback(
    async (options?: { retryNative?: boolean; unDismiss?: boolean }) => {
      if (typeof window === "undefined") return;
      if (options?.unDismiss) {
        setTtsAlertDismissed(false);
      }
      setIsCheckingStartupTts(true);
      try {
        warmUpDeviceTts();
        if (options?.retryNative && window.AndroidNativeShell?.retryTtsInitialization) {
          try {
            window.AndroidNativeShell.retryTtsInitialization();
          } catch {
            // ignore bridge error
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 650));
        }
        const nativeErr =
          typeof window.AndroidNativeShell?.getTtsLastInitError === "function"
            ? window.AndroidNativeShell.getTtsLastInitError()
            : "";
        setTtsInitError(nativeErr && nativeErr.trim().length > 0 ? nativeErr.trim() : null);

        const report = await scanSelectedLanguagesTts({
          baseLanguage: baseLanguage || "en",
          primaryTtsLang,
          targetLanguages,
          spokenLanguages: spoken,
          rates,
          voiceSelections,
          blacklistedLanguages: ttsBlacklist,
          isAndroidHint: isAndroid,
          useAlternativeTts: useAlternativeTtsState,
          alternativeTtsMode: alternativeTtsModeState,
        });
        setTtsScanReport(report);
        if (report.engineReady !== false) {
          setTtsInitError(null);
        }
      } catch {
        // non-blocking startup check
      } finally {
        setIsCheckingStartupTts(false);
      }
    },
    [
      baseLanguage,
      primaryTtsLang,
      targetLanguages,
      spoken,
      rates,
      voiceSelections,
      ttsBlacklist,
      isAndroid,
      useAlternativeTtsState,
      alternativeTtsModeState,
    ],
  );

  const handleFloatingPlayVideo = useCallback(() => {
    unlockTtsAudioPlayback();
    const reEnabledFeatures: string[] = [];

    // 1. Re-enable app features required for TTS-Play to work
    if (!isTtsPlayEnabled || !st.current.isTtsPlayEnabled) {
      setIsTtsPlayEnabled(true);
      st.current.isTtsPlayEnabled = true;
      const curSettings = loadAppSettings();
      saveAppSettings({ ...curSettings, autoPlayTTS: true });
      reEnabledFeatures.push("ttsPlay");
    }
    if (!pauseMode || !st.current.pauseMode) {
      setPauseMode(true);
      st.current.pauseMode = true;
      reEnabledFeatures.push("pauseMode");
    }
    if (audioTrackMode || st.current.audioTrackMode) {
      setAudioTrackModeState(false);
      setAudioTrackMode(false);
      st.current.audioTrackMode = false;
      reEnabledFeatures.push("disabledAudioTrackMode");
    }
    if (isSetupPaused || st.current.isSetupPaused) {
      setIsSetupPaused(false);
      st.current.isSetupPaused = false;
      setupPauseActivatedAtRef.current = 0;
      reEnabledFeatures.push("clearedSetupPause");
    }
    if (showWordBalloonLearningViewRef.current) {
      showWordBalloonLearningViewRef.current = false;
      setShowWordBalloonLearningView(false);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("subtitle_sync_word_balloon_learning_view", "false");
        } catch {
          // ignore storage error
        }
      }
      reEnabledFeatures.push("exitedWordBalloon");
    }
    activeTopTabRef.current = "viewer";
    userExplicitlyPausedRef.current = false;
    isPausedForTtsRef.current = false;
    busy.current = false;

    // 2. Ensure the subtitles table is updated from the latest tracks & parser settings
    const latestTracks = tracksRef.current;
    const trackKeys = latestTracks
      ? Object.keys(latestTracks).filter((k) => Boolean(latestTracks[k]?.events?.length))
      : [];
    const effectiveBaseLanguage =
      baseLanguage || st.current.baseLanguage || (trackKeys.length > 0 ? trackKeys[0] : "") || "";
    if (effectiveBaseLanguage && !st.current.baseLanguage) {
      st.current.baseLanguage = effectiveBaseLanguage;
    }

    let freshRows = st.current.rows || rows;
    if (latestTracks && effectiveBaseLanguage && trackKeys.length > 0) {
      const aligned = simpleAlign(latestTracks, effectiveBaseLanguage, simpleParserConfig, {
        preserveTrailingComma: hasPerLangSkipIncomplete,
      });
      const cleaned = aligned.map((row) => {
        let changed = false;
        const texts = { ...row.texts };
        for (const [lang, text] of Object.entries(texts)) {
          const cleanedText = removeAngleBrackets(text);
          if (cleanedText !== text) {
            texts[lang] = cleanedText;
            changed = true;
          }
        }
        return changed ? { ...row, texts } : row;
      });
      freshRows = mergeOnDemandSubtitleRows(cleaned, onDemandTranslations, latestTracks);
      st.current.rows = freshRows;
    }

    const candidateCodes = Array.from(
      new Set([
        ...targetLanguages,
        ...favoriteLanguages,
        ...orderedLangs.map((l) => l.code),
        ...spoken,
        ...trackKeys,
      ]),
    ).filter(Boolean);

    const missingTrackLangs = candidateCodes.filter((code) => {
      if (
        effectiveBaseLanguage &&
        subtitleLanguageIdentity(code) === subtitleLanguageIdentity(effectiveBaseLanguage)
      ) {
        return false;
      }
      if (isLanguageTtsBlacklisted(code, ttsBlacklist)) {
        return false;
      }
      return !latestTracks || !findFetchedSubtitleLanguage(latestTracks, code);
    });

    if (missingTrackLangs.length > 0) {
      if (!enableOnDemandTranslation) {
        setEnableOnDemandTranslationState(true);
        setOnDemandTranslationSetting(true);
        reEnabledFeatures.push("onDemandTranslation");
      }
      void fetchFavoriteLanguageSubtitles(missingTrackLangs);
    } else if (trackKeys.length === 0 && candidateCodes.length > 0) {
      void fetchFavoriteLanguageSubtitles(candidateCodes);
    }

    const loadedShownMissing = Array.from(new Set([...targetLanguages, ...spoken])).filter(
      (code) =>
        code &&
        latestTracks &&
        findFetchedSubtitleLanguage(latestTracks, code) &&
        !shown.some((s) => subtitleLanguageIdentity(s) === subtitleLanguageIdentity(code)),
    );
    if (loadedShownMissing.length > 0) {
      setShown((prev) => Array.from(new Set([...prev, ...loadedShownMissing])));
    }

    // 3. Validate TTS across ALL languages and sync spoken selection
    const validation = validateAllLanguagesForTtsPlay({
      candidateCodes,
      currentSpoken: st.current.spoken || spoken,
      baseLanguage: effectiveBaseLanguage,
      blacklist: st.current.ttsBlacklist || ttsBlacklist,
      hasTextForCode:
        freshRows.length > 0
          ? (code) => freshRows.some((r) => Boolean(subtitleTextForColumn(r, code)?.trim()))
          : undefined,
    });
    if (validation.spokenChanged) {
      setSpoken(validation.nextSpoken);
      st.current.spoken = validation.nextSpoken;
      reEnabledFeatures.push("validatedSpokenLanguages");
    }

    void runStartupTtsCheck({
      retryNative: isAndroid && ttsScanReport?.engineReady === false,
    });

    logStateMachineAction("FLOATING_PLAY_ENSURED_TTS_READY", {
      videoId,
      rowsCount: freshRows.length,
      allLanguagesCount: validation.allCodes.length,
      validLanguages: validation.validCodes,
      missingTextLanguages: validation.missingTextCodes,
      blacklistedLanguages: validation.blacklistedCodes,
      missingTrackLangs,
      reEnabledFeatures,
    });

    handlePlayVideo();
  }, [
    audioTrackMode,
    baseLanguage,
    enableOnDemandTranslation,
    favoriteLanguages,
    fetchFavoriteLanguageSubtitles,
    handlePlayVideo,
    hasPerLangSkipIncomplete,
    isAndroid,
    isSetupPaused,
    isTtsPlayEnabled,
    onDemandTranslations,
    orderedLangs,
    pauseMode,
    rows,
    runStartupTtsCheck,
    shown,
    simpleParserConfig,
    spoken,
    targetLanguages,
    ttsBlacklist,
    ttsScanReport?.engineReady,
    videoId,
  ]);

  const startupTtsCheckRanRef = useRef(false);
  useEffect(() => {
    if (!isHydrated || startupTtsCheckRanRef.current) return;
    startupTtsCheckRanRef.current = true;
    const timer = window.setTimeout(() => {
      void runStartupTtsCheck();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isHydrated, runStartupTtsCheck]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prevHandler = window.onNativeTTSInitStatus;
    window.onNativeTTSInitStatus = (ready, message, engine) => {
      prevHandler?.(ready, message, engine);
      if (ready) {
        setTtsInitError(null);
        void runStartupTtsCheck();
      } else {
        setTtsInitError(message || "Android TextToSpeech initialization failed");
        setTtsAlertDismissed(false);
      }
    };
    const handleVoicesChanged = () => {
      if (
        ttsScanReport &&
        (ttsScanReport.engineReady === false || ttsScanReport.summary.needsAttention > 0)
      ) {
        void runStartupTtsCheck();
      }
    };
    if ("speechSynthesis" in window && window.speechSynthesis?.addEventListener) {
      window.speechSynthesis.addEventListener("voiceschanged", handleVoicesChanged);
    }
    return () => {
      window.onNativeTTSInitStatus = prevHandler;
      if ("speechSynthesis" in window && window.speechSynthesis?.removeEventListener) {
        window.speechSynthesis.removeEventListener("voiceschanged", handleVoicesChanged);
      }
    };
  }, [runStartupTtsCheck, ttsScanReport]);

  const handleReplayHistoryEntry = useCallback(
    (entry: TtsPlayHistoryEntry) => {
      const langMeta = (isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS).find(
        (l) => l.code === entry.spokenLang,
      );
      const ttsLang = langMeta?.tts || entry.spokenLang;
      const rate = rates[entry.spokenLang] ?? 1.0;
      const voice = voiceSelections[entry.spokenLang] ?? "";
      const volume = getLanguageTtsVolume(ttsVolumes, entry.spokenLang);
      void speak(
        entry.playedText || entry.sentence,
        ttsLang,
        rate,
        voice,
        entry.rowIndex >= 0 ? entry.rowIndex : -1,
        setSpeechProgress,
        volume,
        { progressLang: entry.spokenLang, sentenceText: entry.sentence },
      );
    },
    [isAndroid, rates, voiceSelections, ttsVolumes],
  );

  const selectLibraryVideoRef = useRef(handleSelectLibraryVideo);
  selectLibraryVideoRef.current = handleSelectLibraryVideo;

  const handleNavigateToHistoryVideo = useCallback(
    (targetVideoId: string, timeSec: number) => {
      if (targetVideoId && targetVideoId !== videoId) {
        selectLibraryVideoRef.current(targetVideoId);
        if (Number.isFinite(timeSec) && timeSec > 0) {
          setTimeout(() => {
            handleSeek(timeSec);
          }, 600);
        }
      } else if (Number.isFinite(timeSec)) {
        handleSeek(timeSec);
      }
      if (workflowMode === "expert") {
        setShowOtherSettingsAccordions(false);
        setShowWordBalloonLearningView(false);
        setCurrentAccordionStage(3);
        setOpenPanels((prev) => ({ ...prev, player: true }));
      }
    },
    [videoId, workflowMode, handleSeek],
  );

  const playerEl = useRef<HTMLDivElement>(null);
  const [playerContainerNode, setPlayerContainerNode] = useState<HTMLDivElement | null>(null);
  const handlePlayerRef = useCallback((el: HTMLDivElement | null) => {
    (playerEl as React.MutableRefObject<HTMLDivElement | null>).current = el;
    setPlayerContainerNode((prev) => (prev === el ? prev : el));
  }, []);
  const player = useRef<YTPlayer | null>(null);
  const activePlayerVideoIdRef = useRef<string>("");
  const activePlayerHostElRef = useRef<HTMLDivElement | null>(null);
  const playerRestoreSnapshot = useRef<{
    videoId: string;
    seconds: number;
    wasPlaying: boolean;
  } | null>(null);
  const busy = useRef(false);
  const lastRow = useRef(-1);
  const lastMs = useRef(0);
  const playbackSeekEpochRef = useRef(0);
  const pendingSeekTargetRef = useRef<PendingSeekTarget | null>(null);
  const lastTickWallTimeRef = useRef(0);
  const playedTtsRecords = useRef<Set<string>>(new Set());
  const playedTtsRecordsRevision = useRef<Map<string, number>>(new Map());
  const ttsEligibilityRevisionRef = useRef(0);
  const seenOnDemandKeysRef = useRef<Set<string>>(new Set());
  const hasMountedEligibilityRevRef = useRef(false);
  const playedTtsLanguageRecords = useRef<Map<string, Set<string>>>(new Map());
  const handledTtsFirstSections = useRef<Set<string>>(new Set());
  const handledVideoFirstSections = useRef<Set<string>>(new Set());
  const triggerImmediateCurrentRowTtsRef = useRef<
    | ((
        preferredRowIdx?: number,
        options?: {
          ttsFirstOnly?: boolean;
          resumeAfter?: boolean;
          onNoImmediateTts?: () => void;
        },
      ) => Promise<void>)
    | null
  >(null);
  const [playedRecordsCount, setPlayedRecordsCount] = useState(0);

  // Quiet grace period for programmatic caption activation before showing "Captions Required" notification
  const [captionsAlertGraceActive, setCaptionsAlertGraceActive] = useState<boolean>(true);

  const triggerProgrammaticCaptions = useCallback(
    (preferredLang?: string) => {
      const targetLang =
        preferredLang ||
        baseLanguage ||
        (defaultSubtitleLanguages.length > 0 ? defaultSubtitleLanguages[0] : "") ||
        (favoriteLanguages.length > 0 ? favoriteLanguages[0] : "") ||
        "en";
      try {
        const p = player.current || multiVideoPlayerRegistry.get("primary");
        if (p) {
          (p as unknown as { loadModule?: (mod: string) => void }).loadModule?.("captions");
          p.setOption?.("captions", "track", { languageCode: targetLang });
          logInterception("Programmatically triggered caption track before alert fallback", {
            videoId,
            targetLang,
          });
        }
      } catch (err: unknown) {
        logError("Interception", "Programmatic caption activation error", {
          videoId,
          error: String(err),
        });
      }
    },
    [baseLanguage, defaultSubtitleLanguages, favoriteLanguages, videoId],
  );

  useEffect(() => {
    // When videoId changes, or when entering Stage 1, start the quiet grace window and trigger captions
    setCaptionsAlertGraceActive(true);
    triggerProgrammaticCaptions();

    const timer = setTimeout(() => {
      setCaptionsAlertGraceActive(false);
    }, 3500);

    return () => clearTimeout(timer);
  }, [videoId, currentAccordionStage, triggerProgrammaticCaptions]);

  const resetTtsPlaybackProgress = useCallback((sectionId?: string) => {
    if (sectionId) {
      playedTtsRecords.current.delete(sectionId);
      playedTtsRecordsRevision.current.delete(sectionId);
      playedTtsLanguageRecords.current.delete(sectionId);
      handledTtsFirstSections.current.delete(sectionId);
      handledVideoFirstSections.current.delete(sectionId);
    } else {
      playedTtsRecords.current.clear();
      playedTtsRecordsRevision.current.clear();
      playedTtsLanguageRecords.current.clear();
      handledTtsFirstSections.current.clear();
      handledVideoFirstSections.current.clear();
      seenOnDemandKeysRef.current.clear();
    }
    setPlayedRecordsCount(playedTtsRecords.current.size);
  }, []);

  useEffect(() => {
    resetTtsPlaybackProgress();
  }, [videoId, resetTtsPlaybackProgress]);

  useEffect(() => {
    if (!hasMountedEligibilityRevRef.current) {
      hasMountedEligibilityRevRef.current = true;
      return;
    }
    ttsEligibilityRevisionRef.current += 1;
    handledTtsFirstSections.current.clear();
    handledVideoFirstSections.current.clear();
  }, [
    rows,
    spoken,
    targetLanguages,
    baseLanguage,
    primaryTtsLang,
    ttsRatios,
    ttsBlacklist,
    sectionOrder,
    ttsLanguageOrders,
    wordTranslationLang,
    zeroKnowledgeMap,
    languageMaxWords,
    languageSkipIncomplete,
    simpleParserConfig.maxWordsPerSentence,
    simpleParserConfig.skipIncompleteSentences,
    isTtsPlayEnabled,
    pauseMode,
    tracks,
  ]);

  useEffect(() => {
    const currentRows = st.current.rows;
    if (!currentRows || currentRows.length === 0) return;
    let releasedAny = false;
    for (const [lang, rowMap] of Object.entries(onDemandTranslations || {})) {
      if (!rowMap) continue;
      for (const [rowIdxStr, translatedText] of Object.entries(rowMap)) {
        if (!translatedText || !translatedText.trim()) continue;
        const key = `${lang}:${rowIdxStr}`;
        if (seenOnDemandKeysRef.current.has(key)) continue;
        seenOnDemandKeysRef.current.add(key);
        const row = currentRows[Number(rowIdxStr)];
        if (!row) continue;
        const sid = getPlaybackSectionId(row);
        if (!sid) continue;
        handledTtsFirstSections.current.delete(sid);
        handledVideoFirstSections.current.delete(sid);
        playedTtsRecordsRevision.current.delete(sid);
        releasedAny = true;
      }
    }
    if (releasedAny) {
      ttsEligibilityRevisionRef.current += 1;
    }
  }, [onDemandTranslations]);

  const handleSwitchToViewerAtTime = useCallback(
    (timeSec: number) => {
      setActiveTopTab("viewer");
      if (typeof timeSec === "number" && !isNaN(timeSec) && timeSec >= 0) {
        if (player.current && typeof player.current.seekTo === "function") {
          try {
            player.current.seekTo(timeSec, true);
          } catch {
            // ignore seek error
          }
        }
        const targetMs = timeSec * 1000;
        const matchingRowIdx = rows.findIndex((r) => r.start <= targetMs && targetMs <= r.end);
        if (matchingRowIdx >= 0) {
          setActive(matchingRowIdx);
        }
      }
    },
    [rows],
  );

  const handleApplyPunctuatedBaseTrack = useCallback(
    (punctuatedJson3: Json3, relySolelyOnPunctuation = false) => {
      const activeBase = baseLanguage || "en";
      startSubtitlesTransition(() => {
        setTracks((prev) => ({
          ...(prev || {}),
          [activeBase]: punctuatedJson3,
        }));
        setShown((prev) => (prev.includes(activeBase) ? prev : [...prev, activeBase]));
      });
      if (relySolelyOnPunctuation) {
        setSelectedCriteria(["sentence"]);
        try {
          localStorage.setItem(
            STORAGE_KEYS.PARSER_CRITERIA_STORAGE_KEY,
            JSON.stringify(["sentence"]),
          );
        } catch {
          // ignore
        }
      }
      if (videoId) {
        saveCachedRawJson3(videoId, activeBase, JSON.stringify(punctuatedJson3));
      }
      notifySubtitleFetch(
        "completed",
        relySolelyOnPunctuation
          ? `Applied AI-punctuated subtitles to ${activeBase} & relying solely on punctuation!`
          : `Applied AI-punctuated subtitles to ${activeBase}!`,
        activeBase,
      );
      setActiveTopTab("viewer");
    },
    [baseLanguage, videoId],
  );

  const hasCachedAi = useMemo(
    () => Boolean(videoId && hasCachedAiSubtitles(videoId, baseLanguage || "en")),
    [videoId, baseLanguage],
  );

  const handleLoadCachedAiFromViewer = useCallback(() => {
    if (!videoId) return;
    const cached = getCachedAiSubtitles(videoId, baseLanguage || "en");
    if (cached?.punctuatedJson3) {
      handleApplyPunctuatedBaseTrack(cached.punctuatedJson3, false);
    }
  }, [videoId, baseLanguage, handleApplyPunctuatedBaseTrack]);

  const handleWebDemoLoadVideoAndSubtitles = useCallback(
    ({
      videoId: newVideoId,
      tracks: newTracks,
      observedUrl: newObservedUrl,
      youtubeTranslatedLanguages: translatedLangs,
    }: {
      videoId: string;
      tracks: Record<string, Json3>;
      observedUrl?: string;
      youtubeTranslatedLanguages?: string[];
    }) => {
      startSubtitlesTransition(() => {
        const isDifferentVideo = Boolean(newVideoId && newVideoId !== videoId);
        if (isDifferentVideo) {
          setActive(-1);
          setSpeakingLang(null);
          setSpeakingRow(-1);
          setSpeechProgress(null);
          cancelSpeech();
          resetTtsPlaybackProgress();
          setSubtitlesPage(1);
          setOnDemandTranslations({});
          setDetectedPlaygroundTracks({});
          setYoutubeTranslatedLanguages([]);
          setCurrentAccordionStage(1);
          if (typeof window !== "undefined") {
            const currentSearch = new URLSearchParams(window.location.search);
            if (currentSearch.get("v") !== newVideoId) {
              currentSearch.set("v", newVideoId);
              window.history.pushState(
                { videoId: newVideoId },
                "",
                `${window.location.pathname}?${currentSearch.toString()}${window.location.hash}`,
              );
            }
          }
          if (Object.keys(newTracks || {}).length > 0) {
            preloadedTracksVideoIdRef.current = newVideoId;
          }
          setVideoId(newVideoId);
          setVideoInput(newVideoId);
        }

        if (newObservedUrl) {
          setObservedUrl(newObservedUrl);
        } else if (isDifferentVideo) {
          setObservedUrl("");
        }

        const trackLangs = Object.keys(newTracks || {});
        if (trackLangs.length > 0) {
          const { kingOfCommaLang: webDemoKing } = resolveKingOfComma(newTracks, trackLangs);
          const detectedBase =
            generateMotherTongueFromKingOfComma(webDemoKing, trackLangs[0]) || trackLangs[0];
          setManualBaseOverrideVideoId("");
          setBaseLanguage(detectedBase);
          setMotherTongueLanguage(detectedBase, true);
          setDefaultCaptionsLoaded(true);
          setTracks(newTracks);
          setShown(trackLangs);
          setTargetLanguages(trackLangs);
          if (newVideoId) {
            saveVideoSettings(newVideoId, { targetLanguages: trackLangs });
          }
          setUserLearningLanguages(trackLangs);
          setTargetLanguagesPreference(trackLangs);
          setSpoken(trackLangs);
          setYoutubeTranslatedLanguages(
            translatedLangs && translatedLangs.length > 0 ? translatedLangs : [],
          );
          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
        } else if (isDifferentVideo) {
          setDefaultCaptionsLoaded(false);
          setTracks(null);
          setShown([]);
          setTargetLanguages([]);
          setSpoken([]);
          setYoutubeTranslatedLanguages([]);
        }
      });
    },
    [setBaseLanguage, videoId],
  );

  const handleSaveLanguageTrackFromModal = useCallback(
    (lang: string, track: Json3, url?: string) => {
      startSubtitlesTransition(() => {
        setTracks((prev) => ({
          ...(prev || {}),
          [lang]: track,
        }));
        setShown((prev) => (prev.includes(lang) ? prev : [...prev, lang]));
        setTargetLanguages((prev) => {
          const next = prev.includes(lang) ? prev : [...prev, lang];
          if (videoId) {
            saveVideoSettings(videoId, { targetLanguages: next });
          }
          setUserLearningLanguages(next);
          setTargetLanguagesPreference(next);
          return next;
        });
        if (url && typeof window !== "undefined") {
          setObservedUrl(url);
        }
      });
    },
    [videoId],
  );

  useEffect(() => {
    const init = () => {
      if (!playerEl.current) return;
      // Prevent flickering: if a player is already mounted inside this exact container for the same videoId
      // (including while YT.Player is still initializing before onReady), do not destroy/recreate it.
      if (
        player.current &&
        activePlayerHostElRef.current === playerEl.current &&
        activePlayerVideoIdRef.current === videoId &&
        playerEl.current.childElementCount > 0
      ) {
        return;
      }
      if (player.current && typeof player.current.getPlayerState === "function") {
        try {
          const curVid = player.current.getVideoData?.()?.video_id;
          const iframe = player.current.getIframe?.();
          const isAttached = Boolean(iframe && playerEl.current.contains(iframe));
          if (isAttached) {
            if (curVid === videoId) {
              activePlayerVideoIdRef.current = videoId;
              activePlayerHostElRef.current = playerEl.current;
              return;
            }
            if (typeof player.current.loadVideoById === "function") {
              const startSec = pendingStartSecondsRef.current;
              activePlayerVideoIdRef.current = videoId;
              activePlayerHostElRef.current = playerEl.current;
              if (startSec && startSec > 0) {
                player.current.loadVideoById({ videoId, startSeconds: Math.floor(startSec) });
                setPlaybackCurrentTime(startSec);
                pendingStartSecondsRef.current = undefined;
              } else {
                player.current.loadVideoById(videoId);
              }
              return;
            }
          }
        } catch {
          // ignore error and re-init
        }
      }
      if (player.current) {
        try {
          multiVideoPlayerRegistry.unregister("primary");
          player.current.destroy?.();
        } catch {
          // ignore
        }
        player.current = null;
      }
      playerEl.current.innerHTML = "";
      const host = document.createElement("div");
      host.className = "h-full w-full";
      playerEl.current.appendChild(host);
      activePlayerVideoIdRef.current = videoId;
      activePlayerHostElRef.current = playerEl.current;
      isPrimaryPlayerReadyRef.current = false;
      const restoreSnapshot = playerRestoreSnapshot.current;
      playerRestoreSnapshot.current = null;
      // Ensure interceptor queue and bridges are active before creating player iframe
      setupEarlyCaptionInterceptor();
      logInterception("Initializing YouTube Player iframe element", {
        videoId,
        isInterceptorReady: isCaptionInterceptorReady(),
      });
      if (!window.YT?.Player) return;
      player.current = new window.YT.Player(host, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          rel: 0,
          autoplay:
            isAndroid || pendingPlayRequestedRef.current || restoreSnapshot?.wasPlaying ? 1 : 0,
          cc_load_policy: 1,
          fs: 0,
          playsinline: 1,
          origin: window.location.origin,
          ...(pendingStartSecondsRef.current && pendingStartSecondsRef.current > 0
            ? { start: Math.floor(pendingStartSecondsRef.current) }
            : {}),
        },
        events: {
          onReady: () => {
            isPrimaryPlayerReadyRef.current = true;
            if (player.current) {
              multiVideoPlayerRegistry.register("primary", player.current);
              try {
                const dur = player.current.getDuration?.() ?? 0;
                if (dur > 0) setPlaybackDuration(dur);
                const rate = player.current.getPlaybackRate?.() ?? 1.0;
                if (rate > 0) setPlaybackRate(rate);
                const state = player.current.getPlayerState?.();
                setIsVideoPlaying(state === 1);
                if (restoreSnapshot?.videoId === videoId) {
                  const restoreSeconds = Math.max(0, restoreSnapshot.seconds);
                  if (restoreSeconds > 0) player.current.seekTo(restoreSeconds, true);
                  if (restoreSnapshot.wasPlaying || pendingPlayRequestedRef.current) {
                    player.current.playVideo();
                    setIsVideoPlaying(true);
                  } else {
                    player.current.pauseVideo();
                  }
                  setPlaybackCurrentTime(restoreSeconds);
                  setIsVideoPlaying(restoreSnapshot.wasPlaying || pendingPlayRequestedRef.current);
                } else if (pendingStartSecondsRef.current && pendingStartSecondsRef.current > 0) {
                  const startSec = Math.floor(pendingStartSecondsRef.current);
                  player.current.seekTo(startSec, true);
                  setPlaybackCurrentTime(startSec);
                  pendingStartSecondsRef.current = undefined;
                  if (pendingPlayRequestedRef.current) {
                    player.current.playVideo();
                    setIsVideoPlaying(true);
                  }
                } else if (pendingPlayRequestedRef.current) {
                  player.current.playVideo();
                  setIsVideoPlaying(true);
                }
                pendingPlayRequestedRef.current = false;
                const enriched = enrichMetadataWithPlayer(videoId, player.current);
                if (enriched) setVideoMetadata({ ...enriched });
                triggerProgrammaticCaptions();
              } catch {
                // ignore
              }
            }
          },
          onStateChange: (event: { data: number }) => {
            logStateMachineAction("PLAYER_STATE_CHANGED", {
              videoId,
              playerState: event.data,
            });
            if (event.data === 1) {
              lastPlayRequestAtRef.current = 0;
              lastPlayOrResumeStartedAtRef.current = Date.now();
              userExplicitlyPausedRef.current = false;
              isPausedForTtsRef.current = false;
              if (st.current.isSetupPaused && Date.now() - setupPauseActivatedAtRef.current > 400) {
                setIsSetupPaused(false);
                st.current.isSetupPaused = false;
              }
              setIsVideoPlaying(true);
              setPauseReason(null);
            } else if (event.data === 2) {
              const now = Date.now();
              lastPlayRequestAtRef.current = 0;
              const isRecentProgrammaticPause = now - programmaticPauseTimestampRef.current < 1500;
              const msSincePlayOrResume =
                lastPlayOrResumeStartedAtRef.current > 0
                  ? now - lastPlayOrResumeStartedAtRef.current
                  : null;
              const msSinceTtsFinished =
                lastTtsSectionFinishedAtRef.current > 0
                  ? now - lastTtsSectionFinishedAtRef.current
                  : null;
              const isImmediateResumeBounce =
                !isRecentProgrammaticPause &&
                !userExplicitlyPausedRef.current &&
                !st.current?.isSetupPaused &&
                !busy.current &&
                !isPausedForTtsRef.current &&
                ((msSincePlayOrResume !== null && msSincePlayOrResume < 650) ||
                  (msSinceTtsFinished !== null && msSinceTtsFinished < 650));

              if (
                !isRecentProgrammaticPause &&
                !userExplicitlyPausedRef.current &&
                !st.current?.isSetupPaused &&
                !busy.current &&
                !isPausedForTtsRef.current &&
                ((msSincePlayOrResume !== null && msSincePlayOrResume < 2000) ||
                  (msSinceTtsFinished !== null && msSinceTtsFinished < 2000))
              ) {
                logStateMachineAction("UNEXPECTED_PLAYER_PAUSE", {
                  videoId,
                  msSincePlayOrResume,
                  msSinceTtsFinished,
                  autoRecovered: isImmediateResumeBounce,
                });
              }

              if (isImmediateResumeBounce) {
                try {
                  player.current?.playVideo?.();
                  setIsVideoPlaying(true);
                  setPauseReason(null);
                } catch {
                  // ignore auto-recover play error
                }
                return;
              }

              setIsVideoPlaying(false);
              if (!busy.current && !isPausedForTtsRef.current && !isRecentProgrammaticPause) {
                lastPlayOrResumeStartedAtRef.current = 0;
                userExplicitlyPausedRef.current = true;
                setPauseReason((prev) => prev || "Paused by user");
                cancelSpeech();
                setSpeakingLang(null);
                setSpeakingRow(-1);
                setSpeechProgress(null);
              }
            } else if (event.data === 0) {
              lastPlayRequestAtRef.current = 0;
              lastPlayOrResumeStartedAtRef.current = 0;
              userExplicitlyPausedRef.current = true;
              setIsVideoPlaying(false);
              setPauseReason("Video playback completed");
              cancelSpeech();
              busy.current = false;
              setSpeakingLang(null);
              setSpeakingRow(-1);
              setSpeechProgress(null);
            } else if (event.data === -1) {
              // Unstarted / buffering state: do NOT mark userExplicitlyPausedRef as true,
              // and preserve optimistic playing state briefly after a user play request.
              const isWithinStartupGrace =
                !userExplicitlyPausedRef.current &&
                !st.current.isSetupPaused &&
                Date.now() - lastPlayRequestAtRef.current < 1800;
              if (!isWithinStartupGrace) {
                setIsVideoPlaying(false);
              }
            }
          },
          onApiChange: () => {
            try {
              const track = player.current?.getOption?.("captions", "track") as
                { languageCode?: string } | undefined;
              if (track?.languageCode) {
                handlePlayerCaptionToggled(track.languageCode);
              } else if (track && Object.keys(track).length === 0) {
                activePlayerCaptionLangRef.current = "";
                setActivePlayerCaptionLang("");
              }
            } catch {
              // ignore
            }
          },
          onError: (event: { data: number }) => {
            logError("State Machine", "YouTube player reported an error", {
              videoId,
              errorCode: event.data,
            });
          },
        },
      });
      if (player.current) {
        multiVideoPlayerRegistry.register("primary", player.current);
      }
    };
    initPlayerRef.current = init;
    if (window.YT?.Player) {
      init();
    } else {
      window.onYouTubeIframeAPIReady = init;
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement("script");
        s.src = "https://www.youtube.com/iframe_api";
        document.body.appendChild(s);
      }
    }
    const getEligibleLangs = (rowIdx: number, requestedOrder?: SectionOrder) => {
      if (!st.current.isTtsPlayEnabled) return [];
      const {
        rows,
        spoken,
        ttsRatios: currentTtsRatios,
        primaryTtsLang: currentPrimaryTtsLang,
        orderedLangs,
        audioTrackMode: isAudioTrackMode,
        baseLanguage: currentBaseLanguage,
        ttsBlacklist: currentTtsBlacklist,
      } = st.current;
      const effectivePrimary = resolveEffectivePrimaryTtsLang({
        primaryLang: currentPrimaryTtsLang,
        spoken,
        baseLanguage: currentBaseLanguage,
        blacklist: currentTtsBlacklist,
      });
      const primaryRatio = effectivePrimary
        ? getLanguageTtsRatio(currentTtsRatios, effectivePrimary)
        : 1;
      const targetRow = rowIdx >= 0 ? rows[rowIdx] : undefined;
      if (
        !targetRow ||
        isSectionExhaustedAtRevision(
          getPlaybackSectionId(targetRow),
          playedTtsRecords.current,
          playedTtsRecordsRevision.current,
          ttsEligibilityRevisionRef.current,
        )
      ) {
        return [];
      }
      const baseText = (subtitleTextForColumn(targetRow, currentBaseLanguage) || "").trim();
      const subtitlesSourceLang = currentBaseLanguage || "en";
      const effectiveWordBaseLang = resolveEffectiveWordTranslationLanguage(
        subtitlesSourceLang,
        st.current.wordTranslationLanguage,
      );
      const useAltTts = typeof window !== "undefined" && getUseAlternativeTts();
      const fallbackOrder =
        typeof window !== "undefined" ? getTtsFallbackOrder() : DEFAULT_TTS_FALLBACK_ORDER;
      const canFallbackToTts3 = useAltTts || fallbackOrder !== "native_only";
      const hasAndroidBridge =
        typeof window !== "undefined" && Boolean(window.AndroidNativeShell?.speak);
      const hasWebSpeech =
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        Boolean(window.speechSynthesis);
      const hasSpeakableSelection = hasSpeakableTtsSelection(
        orderedLangs.map((language) => language.code),
        spoken,
        currentBaseLanguage,
        currentTtsBlacklist,
      );
      const sourceWordCount = baseText ? countWords(baseText) : 0;
      let eligibleLanguages = orderedLangs.filter((l) => {
        const langText = (subtitleTextForColumn(targetRow, l.code) || "").trim();
        const evaluatedText = langText || baseText;
        const langMaxWords = getEffectiveLanguageMaxWords(
          l.code,
          languageMaxWordsRef.current,
          maxTtsWordsRef.current,
        );
        if (langMaxWords > 0) {
          const withinWords = baseText
            ? sourceWordCount <= langMaxWords
            : isSentenceWithinWordLimit(evaluatedText, langMaxWords);
          if (!withinWords) return false;
        }
        const langSkipIncomplete = getEffectiveLanguageSkipIncomplete(
          l.code,
          languageSkipIncompleteRef.current,
          skipIncompleteRef.current,
        );
        if (langSkipIncomplete && !isCompleteSentence(evaluatedText)) return false;
        if (
          !isRowLanguageSpeakableForTts({
            targetSentence: langText || targetRow.texts?.[l.code],
            baseSentence:
              subtitleTextForColumn(targetRow, effectiveWordBaseLang) ||
              targetRow.texts?.[effectiveWordBaseLang],
            fallbackBaseSentence:
              subtitleTextForColumn(targetRow, subtitlesSourceLang) ||
              targetRow.texts?.[subtitlesSourceLang],
            isZeroKnowledge: getZeroKnowledgeInLang(l.code),
            isAudioTrackMode,
            canFallbackToTts3,
            hasAndroidBridge,
            hasWebSpeech,
          })
        ) {
          return false;
        }

        return (
          !isLanguageTtsBlacklisted(l.code, currentTtsBlacklist) &&
          isTtsSpeakableLanguage(l.code, currentBaseLanguage, currentTtsBlacklist) &&
          isLanguageSpoken(l.code, spoken) &&
          isLanguageEligibleForTtsWithRole({
            rowIdx,
            langCode: l.code,
            ratio: getLanguageTtsRatio(currentTtsRatios, l.code),
            primaryLang: effectivePrimary,
            primaryRatio,
            blacklist: currentTtsBlacklist,
          })
        );
      });
      if (eligibleLanguages.length === 0 && isAudioTrackMode && spoken.length === 0) {
        const fallbackLang =
          orderedLangs.find(
            (l) =>
              l.code === currentBaseLanguage &&
              !isLanguageTtsBlacklisted(l.code, currentTtsBlacklist),
          ) || orderedLangs.find((l) => !isLanguageTtsBlacklisted(l.code, currentTtsBlacklist));
        if (fallbackLang) {
          eligibleLanguages = [fallbackLang];
        }
      }
      // In beginner mode or default playback, use the first available target subtitle when none are selected.
      if (eligibleLanguages.length === 0 && !hasSpeakableSelection && orderedLangs.length > 0) {
        const isCandidateFallbackSpeakable = (l: (typeof orderedLangs)[number]) =>
          !isLanguageTtsBlacklisted(l.code, currentTtsBlacklist) &&
          isRowLanguageSpeakableForTts({
            targetSentence: targetRow.texts?.[l.code],
            baseSentence: targetRow.texts?.[effectiveWordBaseLang],
            fallbackBaseSentence: targetRow.texts?.[subtitlesSourceLang],
            isZeroKnowledge: getZeroKnowledgeInLang(l.code),
            isAudioTrackMode,
            canFallbackToTts3,
            hasAndroidBridge,
            hasWebSpeech,
          });
        const fallbackLang =
          orderedLangs.find(
            (l) => l.code !== currentBaseLanguage && isCandidateFallbackSpeakable(l),
          ) || orderedLangs.find((l) => isCandidateFallbackSpeakable(l));
        if (
          fallbackLang &&
          isSubtitleInstanceEligibleForTTS(
            rowIdx,
            getLanguageTtsRatio(currentTtsRatios, fallbackLang.code),
          )
        ) {
          eligibleLanguages = [fallbackLang];
          const recoveredSpoken = Array.from(new Set([...spoken, fallbackLang.code]));
          setSpoken(recoveredSpoken);
          st.current.spoken = recoveredSpoken;
        }
      }
      const sectionId = getPlaybackSectionId(rows[rowIdx]!);
      const alreadySpoken = playedTtsLanguageRecords.current.get(sectionId) ?? new Set<string>();
      const pendingLanguages = eligibleLanguages.filter(
        (language) => !hasSpokenLanguageEntry(alreadySpoken, language.code),
      );
      if (!requestedOrder) return pendingLanguages;
      const orderGroups = partitionTtsLanguagesByOrder(
        pendingLanguages,
        st.current.ttsLanguageOrders,
        st.current.sectionOrder,
      );
      return requestedOrder === "tts-first" ? orderGroups.ttsFirst : orderGroups.videoFirst;
    };

    const prefetchRowTtsAudio = (targetRowIdx: number) => {
      if (!st.current.isTtsPlayEnabled || st.current.audioTrackMode) return;
      if (!isTtsServiceActivelyUsed()) return;
      const { rows } = st.current;
      if (targetRowIdx < 0 || targetRowIdx >= rows.length) return;
      const candidateLangs = getEligibleLangs(targetRowIdx);
      if (candidateLangs.length === 0) return;
      const provider = typeof window !== "undefined" ? getLovableTtsProvider() : "auto";
      const isAnonymous = typeof window !== "undefined" ? getAlternativeTtsAnonymousMode() : false;
      for (const l of candidateLangs) {
        if (getZeroKnowledgeInLang(l.code)) continue;
        const text = (subtitleTextForColumn(rows[targetRowIdx]!, l.code) || "").trim();
        if (!text) continue;
        void prefetchAlternativeTtsAudio(text, l.tts, {
          provider: provider || "auto",
          isAnonymous,
          auditSource: "playback",
        });
      }
    };

    const prefetchTtsServiceOnDemandAhead = (
      startRowIdx: number,
      maxSentences: number = TTS_SERVICE_ON_DEMAND_AHEAD_COUNT,
    ) => {
      if (!st.current.isTtsPlayEnabled || st.current.audioTrackMode) return;
      if (!isTtsServiceActivelyUsed()) return;
      const { rows } = st.current;
      if (startRowIdx < 0 || startRowIdx >= rows.length) return;
      if (maxSentences <= 1) {
        prefetchRowTtsAudio(startRowIdx);
        return;
      }
      const provider = typeof window !== "undefined" ? getLovableTtsProvider() : "auto";
      const isAnonymous = typeof window !== "undefined" ? getAlternativeTtsAnonymousMode() : false;
      const items: TtsServiceOnDemandRequestItem[] = [];
      for (let r = startRowIdx; r < rows.length && items.length < maxSentences; r += 1) {
        const candidateLangs = getEligibleLangs(r);
        for (const l of candidateLangs) {
          if (items.length >= maxSentences) break;
          if (getZeroKnowledgeInLang(l.code)) continue;
          const text = (subtitleTextForColumn(rows[r]!, l.code) || "").trim();
          if (!text) continue;
          items.push({
            text,
            lang: l.tts,
            options: {
              provider: provider || "auto",
              isAnonymous,
              auditSource: "playback",
            },
          });
        }
      }
      if (items.length > 0) {
        void requestTtsServiceOnDemandBatch(items, maxSentences);
      }
    };

    const speakRow = async (
      rowIdx: number,
      requestedOrder: SectionOrder,
      runEpoch: number,
      preparedPlan?: PreparedRowSpeechPlan<(typeof st.current.orderedLangs)[number]>,
    ) => {
      const {
        rows,
        spoken,
        rates,
        ttsRatios: currentTtsRatios,
        primaryTtsLang: currentPrimaryTtsLang,
        voiceSelections,
        audioTrackMode: isAudioTrackMode,
        baseLanguage: currentBaseLanguage,
        wordTranslationLanguage: currentWordTranslationLanguage,
        ttsBlacklist: currentTtsBlacklist,
      } = st.current;
      const effectivePrimary = resolveEffectivePrimaryTtsLang({
        primaryLang: currentPrimaryTtsLang,
        spoken,
        baseLanguage: currentBaseLanguage,
        blacklist: currentTtsBlacklist,
      });
      const primaryRatio = effectivePrimary
        ? getLanguageTtsRatio(currentTtsRatios, effectivePrimary)
        : 1;
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      const targetRow = rowIdx >= 0 ? rows[rowIdx] : undefined;
      if (
        !targetRow ||
        isSectionExhaustedAtRevision(
          getPlaybackSectionId(targetRow),
          playedTtsRecords.current,
          playedTtsRecordsRevision.current,
          ttsEligibilityRevisionRef.current,
        )
      ) {
        return;
      }
      const langs = preparedPlan
        ? preparedPlan.playableLangs
        : getEligibleLangs(rowIdx, requestedOrder);
      if (langs.length === 0) return;
      // On active TTS service usage, prefetch up to X=7 upcoming eligible sentences on demand
      if (!isAudioTrackMode && isTtsServiceActivelyUsed()) {
        prefetchTtsServiceOnDemandAhead(rowIdx, TTS_SERVICE_ON_DEMAND_AHEAD_COUNT);
      }
      const sectionId = getPlaybackSectionId(targetRow);
      const spokenLanguages = playedTtsLanguageRecords.current.get(sectionId) ?? new Set<string>();
      playedTtsLanguageRecords.current.set(sectionId, spokenLanguages);
      const sectionStartedAt = Date.now();
      logStateMachineAction("TTS_SECTION_STARTED", {
        videoId,
        sectionId,
        rowIndex: rowIdx,
        languages: langs.map((language) => language.code),
        fallbackOrder:
          typeof window !== "undefined" ? getTtsFallbackOrder() : DEFAULT_TTS_FALLBACK_ORDER,
        useAltTts: typeof window !== "undefined" ? getUseAlternativeTts() : false,
      });
      try {
        const rowPickedBaseWordsByStrategy = new Map<PickWordStrategy, string>();
        const rowPickedFallbackWordsByStrategy = new Map<PickWordStrategy, string>();
        let lastSpokenWordSource: string | null = null;
        for (const l of langs) {
          if (!busy.current || playbackSeekEpochRef.current !== runEpoch) break;
          if (isLanguageTtsBlacklisted(l.code, currentTtsBlacklist)) {
            logStateMachineAction("TTS_BLACKLIST_SKIPPED", {
              videoId,
              rowIndex: rowIdx,
              langCode: l.code,
            });
            continue;
          }
          const ratio = getLanguageTtsRatio(currentTtsRatios, l.code);
          const isEligible = isLanguageEligibleForTtsWithRole({
            rowIdx,
            langCode: l.code,
            ratio,
            primaryLang: effectivePrimary,
            primaryRatio,
            blacklist: currentTtsBlacklist,
          });
          if (!isEligible) {
            logStateMachineAction("TTS_RATIO_SKIPPED", {
              videoId,
              rowIndex: rowIdx,
              langCode: l.code,
              ratio,
            });
            continue;
          }
          setSpeakingLang(l.code);
          setSpeakingRow(rowIdx);
          try {
            if (isAudioTrackMode && p) {
              lastSpokenWordSource = null;
              await executeMultiVideoSegmentSync({
                registry: multiVideoPlayerRegistry,
                primaryPlayer: p,
                languageCode: l.code,
                startMs: rows[rowIdx]?.start ?? 0,
                endMs: rows[rowIdx]?.end ?? 0,
                checkCancelled: () => !busy.current,
                onProgress: (prog) => {
                  setSpeechProgress({
                    row: rowIdx,
                    lang: l.code,
                    start: 0,
                    end: Math.round(prog.percent ?? 0),
                  });
                },
              });
            } else {
              const rawText = subtitleTextForColumn(rows[rowIdx]!, l.code) || "";
              const isZeroKnowledge = getZeroKnowledgeInLang(l.code);
              if (isZeroKnowledge) {
                const preResolved = preparedPlan?.wordEntriesByLang.get(l.code);
                const strategy = preResolved?.strategy ?? getPickWordStrategy(l.code);
                const subtitlesSourceLang = currentBaseLanguage || "en";
                const effectiveBaseLang =
                  preResolved?.effectiveBaseLang ??
                  resolveEffectiveWordTranslationLanguage(
                    subtitlesSourceLang,
                    currentWordTranslationLanguage,
                  );
                const baseSentenceText =
                  preResolved?.baseSentenceText ??
                  subtitleTextForColumn(rows[rowIdx]!, effectiveBaseLang) ??
                  "";
                const fallbackSourceSentenceText =
                  preResolved?.fallbackSourceSentenceText ??
                  subtitleTextForColumn(rows[rowIdx]!, subtitlesSourceLang) ??
                  "";
                let resolvedPair = preResolved?.resolvedPair;
                let utterances = preResolved?.utterances;
                let nextLastSpokenSourceWord = preResolved?.nextLastSpokenSourceWord ?? null;
                if (!resolvedPair || !utterances) {
                  let prepickedBaseWord = rowPickedBaseWordsByStrategy.get(strategy);
                  if (!prepickedBaseWord && baseSentenceText.trim().length > 0) {
                    prepickedBaseWord = pickWordFromSentence(baseSentenceText, strategy);
                    if (prepickedBaseWord) {
                      rowPickedBaseWordsByStrategy.set(strategy, prepickedBaseWord);
                    }
                  }
                  let prepickedFallbackWord = rowPickedFallbackWordsByStrategy.get(strategy);
                  if (
                    !prepickedBaseWord &&
                    !prepickedFallbackWord &&
                    fallbackSourceSentenceText.trim().length > 0 &&
                    subtitlesSourceLang.toLowerCase() !== effectiveBaseLang.toLowerCase()
                  ) {
                    prepickedFallbackWord = pickWordFromSentence(
                      fallbackSourceSentenceText,
                      strategy,
                    );
                    if (prepickedFallbackWord) {
                      rowPickedFallbackWordsByStrategy.set(strategy, prepickedFallbackWord);
                    }
                  }
                  resolvedPair = await resolveZeroKnowledgeWordTranslation({
                    baseSentence: baseSentenceText,
                    targetSentence: rawText,
                    baseLang: effectiveBaseLang,
                    targetLang: l.code,
                    strategy,
                    prepickedBaseWord,
                    fallbackBaseSentence: fallbackSourceSentenceText,
                    fallbackBaseLang: subtitlesSourceLang,
                    prepickedFallbackWord,
                    translateFn: getWordTranslation,
                  });
                  if (!busy.current || playbackSeekEpochRef.current !== runEpoch) break;

                  const built = buildWordTranslationUtterances(resolvedPair, lastSpokenWordSource);
                  utterances = built.utterances;
                  nextLastSpokenSourceWord = built.nextLastSpokenSourceWord;
                }
                if (utterances.length === 0) {
                  continue;
                }
                const sourceUtterance = utterances.find((u) => u.role === "source_word");
                const translationUtterance = utterances.find((u) => u.role === "translation");
                const pickedWord = resolvedPair.sourceWord || resolvedPair.translatedWord;
                const wordTranslation = resolvedPair.translatedWord;

                logStateMachineAction("ZERO_KNOWLEDGE_WORD_SPOKEN", {
                  videoId,
                  rowIndex: rowIdx,
                  langCode: l.code,
                  sourceLang: resolvedPair.sourceLang,
                  targetLang: resolvedPair.targetLang,
                  pickedWord,
                  translation: wordTranslation,
                  pronouncedSourceWord: Boolean(sourceUtterance),
                  strategy,
                });

                recordTtsPlayHistory({
                  videoId,
                  videoTitle: historyContextRef.current.videoTitle,
                  videoTimeSec: p?.getCurrentTime?.() ?? (rows[rowIdx]?.start ?? 0) / 1000,
                  rowIndex: rowIdx,
                  sentence: baseSentenceText || fallbackSourceSentenceText || rawText,
                  playedText: formatWordTranslationHistoryText(resolvedPair) || rawText,
                  spokenLang: l.code,
                  baseLang: effectiveBaseLang,
                  translationText: wordTranslation || rawText,
                  translationLang: l.code,
                  ttsProvider: getActiveTtsProviderLabel(),
                  source: "zero_knowledge",
                });

                // 1. Pronounce the source/base word BEFORE pronouncing its translation(s)
                if (sourceUtterance && busy.current && playbackSeekEpochRef.current === runEpoch) {
                  setSpeakingLang(sourceUtterance.lang);
                  const baseTtsMeta = (isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS).find(
                    (x) => x.code === sourceUtterance.lang,
                  );
                  const baseTtsLang = baseTtsMeta?.tts || sourceUtterance.lang || "en";
                  const baseRate = rates[sourceUtterance.lang] ?? 1.0;
                  const baseVoice = voiceSelections[sourceUtterance.lang] ?? "";
                  const baseVol = getLanguageTtsVolume(
                    st.current.ttsVolumes || ttsVolumes,
                    sourceUtterance.lang,
                  );
                  const speakWordPromise = speak(
                    sourceUtterance.text,
                    baseTtsLang,
                    baseRate,
                    baseVoice,
                    rowIdx,
                    setSpeechProgress,
                    baseVol,
                    {
                      progressLang: sourceUtterance.lang,
                      sentenceText:
                        subtitleTextForColumn(rows[rowIdx]!, sourceUtterance.lang) ||
                        baseSentenceText,
                    },
                  );
                  const wordSpeed = Math.max(0.25, baseRate || 1.0);
                  const wordWaitMs = Math.max(
                    12000,
                    (sourceUtterance.text.length / 3) * (1000 / wordSpeed) + 6000,
                  );
                  await Promise.race([
                    speakWordPromise,
                    new Promise<void>((resolve) => setTimeout(resolve, wordWaitMs)),
                  ]);
                }

                // 2. Pronounce the translated word in the target language
                if (
                  translationUtterance &&
                  busy.current &&
                  playbackSeekEpochRef.current === runEpoch
                ) {
                  if (sourceUtterance) {
                    await new Promise<void>((resolve) => setTimeout(resolve, 250));
                    if (!busy.current || playbackSeekEpochRef.current !== runEpoch) break;
                  }
                  setSpeakingLang(l.code);
                  const transRate = rates[l.code] ?? 1.0;
                  const transVol = getLanguageTtsVolume(
                    st.current.ttsVolumes || ttsVolumes,
                    l.code,
                  );
                  const speakTransPromise = speak(
                    translationUtterance.text,
                    l.tts,
                    transRate,
                    voiceSelections[l.code] ?? "",
                    rowIdx,
                    setSpeechProgress,
                    transVol,
                    {
                      progressLang: l.code,
                      sentenceText: rawText,
                    },
                  );
                  const transSpeed = Math.max(0.25, transRate || 1.0);
                  const transWaitMs = Math.max(
                    12000,
                    (translationUtterance.text.length / 3) * (1000 / transSpeed) + 6000,
                  );
                  await Promise.race([
                    speakTransPromise,
                    new Promise<void>((resolve) => setTimeout(resolve, transWaitMs)),
                  ]);
                }

                if (busy.current && playbackSeekEpochRef.current === runEpoch) {
                  lastSpokenWordSource = nextLastSpokenSourceWord;
                }
              } else {
                if (!hasSpeakableTtsText(rawText)) {
                  continue;
                }
                lastSpokenWordSource = null;
                recordTtsPlayHistory({
                  videoId,
                  videoTitle: historyContextRef.current.videoTitle,
                  videoTimeSec: p?.getCurrentTime?.() ?? (rows[rowIdx]?.start ?? 0) / 1000,
                  rowIndex: rowIdx,
                  sentence: subtitleTextForColumn(rows[rowIdx]!, currentBaseLanguage) || rawText,
                  playedText: rawText,
                  spokenLang: l.code,
                  baseLang: currentBaseLanguage,
                  translationText: rawText,
                  translationLang: l.code,
                  ttsProvider: getActiveTtsProviderLabel(),
                  source: "auto_playback",
                });
                const rowVol = getLanguageTtsVolume(st.current.ttsVolumes || ttsVolumes, l.code);
                const speakPromise = speak(
                  rawText,
                  l.tts,
                  rates[l.code] ?? 1.0,
                  voiceSelections[l.code] ?? "",
                  rowIdx,
                  setSpeechProgress,
                  rowVol,
                  { progressLang: l.code },
                );
                const textSpeed = Math.max(0.25, rates[l.code] ?? 1.0);
                const textWaitMs = Math.max(
                  16000,
                  (rawText.length / 3) * (1000 / textSpeed) + 8000,
                );
                await Promise.race([
                  speakPromise,
                  new Promise<void>((resolve) => setTimeout(resolve, textWaitMs)),
                ]);
              }
            }
          } catch (err) {
            console.warn(`[TTS] Speak error for ${l.code} at row ${rowIdx}:`, err);
          }
          if (busy.current && playbackSeekEpochRef.current === runEpoch) {
            spokenLanguages.add(l.code);
          }
        }
        if (isAudioTrackMode) {
          multiVideoPlayerRegistry.pauseAllExcept("primary");
          multiVideoPlayerRegistry.unmuteOnly("primary");
        }
        if (playbackSeekEpochRef.current === runEpoch && getEligibleLangs(rowIdx).length === 0) {
          playedTtsRecords.current.add(sectionId);
          playedTtsRecordsRevision.current.set(sectionId, ttsEligibilityRevisionRef.current);
          setPlayedRecordsCount(playedTtsRecords.current.size);
        }
      } catch (error) {
        logError("State Machine", "TTS section playback failed", {
          videoId,
          sectionId,
          rowIndex: rowIdx,
          error: error instanceof Error ? error.message : String(error),
        });
      } finally {
        const sectionDurationMs = Date.now() - sectionStartedAt;
        const wasSectionCancelled = !busy.current || playbackSeekEpochRef.current !== runEpoch;
        if (!wasSectionCancelled) {
          lastTtsSectionFinishedAtRef.current = Date.now();
        }
        logStateMachineAction("TTS_SECTION_FINISHED", {
          videoId,
          sectionId,
          rowIndex: rowIdx,
          languages: langs.map((l) => l.code),
          durationMs: sectionDurationMs,
          cancelled: wasSectionCancelled,
        });
        if (playbackSeekEpochRef.current === runEpoch) {
          setSpeakingLang(null);
          setSpeakingRow(-1);
          setSpeechProgress(null);
        }
      }
    };

    const safelyResumePrimaryVideo = (resumeTargetSec?: number) => {
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      if (!p) return;
      clearPlayKickTimers();
      lastPlayRequestAtRef.current = Date.now();
      lastPlayOrResumeStartedAtRef.current = Date.now();
      multiVideoPlayerRegistry.unmuteOnly("primary");
      userExplicitlyPausedRef.current = false;
      isPausedForTtsRef.current = false;
      programmaticPauseTimestampRef.current = 0;
      try {
        if (typeof resumeTargetSec === "number" && Number.isFinite(resumeTargetSec)) {
          pendingSeekTargetRef.current = {
            targetSec: resumeTargetSec,
            requestedAt: Date.now(),
          };
          p.seekTo(resumeTargetSec, true);
        }
        p.playVideo();
        setIsVideoPlaying(true);
        setPauseReason(null);
      } catch (err) {
        console.warn("[PlaybackCoordinator] playVideo error:", err);
      }
      // First kick at 80ms: Ensure player actually resumed
      const resumeKick1 = setTimeout(() => {
        try {
          if (
            !busy.current &&
            !userExplicitlyPausedRef.current &&
            !st.current?.isSetupPaused &&
            p.getPlayerState?.() !== 1
          ) {
            p.playVideo?.();
            setIsVideoPlaying(true);
          }
        } catch {
          // ignore
        }
      }, 80);
      // Second kick at 240ms: In case of delay or state transition
      const resumeKick2 = setTimeout(() => {
        try {
          if (
            !busy.current &&
            !userExplicitlyPausedRef.current &&
            !st.current?.isSetupPaused &&
            p.getPlayerState?.() !== 1
          ) {
            p.playVideo?.();
            setIsVideoPlaying(true);
          }
        } catch {
          // ignore
        }
      }, 240);
      playKickTimersRef.current.push(resumeKick1, resumeKick2);
    };

    const preparePlayableLangsBeforePause = async (
      rowIdx: number,
      candidateLangs: (typeof st.current.orderedLangs)[number][],
      runEpoch: number,
    ): Promise<PreparedRowSpeechPlan<(typeof st.current.orderedLangs)[number]> | null> => {
      if (candidateLangs.length === 0) return null;
      const rowObj = st.current.rows[rowIdx];
      if (!rowObj) return null;
      const needsAsyncWordResolution =
        !st.current.audioTrackMode && candidateLangs.some((l) => getZeroKnowledgeInLang(l.code));
      if (!needsAsyncWordResolution) {
        return {
          hasPlayableOutput: true,
          playableLangs: candidateLangs,
          wordEntriesByLang: new Map(),
        };
      }
      return prepareRowSpeechPlan({
        langs: candidateLangs,
        rowTexts: rowObj.texts,
        subtitlesSourceLang: st.current.baseLanguage || "en",
        wordTranslationLanguage: st.current.wordTranslationLanguage,
        isAudioTrackMode: st.current.audioTrackMode,
        isZeroKnowledgeLang: (code) => getZeroKnowledgeInLang(code),
        getStrategy: (code) => getPickWordStrategy(code),
        resolveEffectiveBaseLang: resolveEffectiveWordTranslationLanguage,
        isCancelled: () =>
          !busy.current ||
          playbackSeekEpochRef.current !== runEpoch ||
          !st.current.isTtsPlayEnabled ||
          st.current.isSetupPaused ||
          userExplicitlyPausedRef.current,
      });
    };

    triggerImmediateCurrentRowTtsRef.current = async (preferredRowIdx, options) => {
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      const ttsFirstOnly = Boolean(options?.ttsFirstOnly);
      const shouldResumeAfter = Boolean(options?.resumeAfter);
      const fallbackToPlay = () => {
        options?.onNoImmediateTts?.();
      };
      if (!st.current.isTtsPlayEnabled || !st.current.pauseMode || st.current.isSetupPaused) {
        fallbackToPlay();
        return;
      }
      if (activeTopTabRef.current === "playground" || showWordBalloonLearningViewRef.current) {
        fallbackToPlay();
        return;
      }
      const curRows = st.current.rows;
      if (!curRows || curRows.length === 0) {
        fallbackToPlay();
        return;
      }
      if (busy.current) return;

      const rawSec = p?.getCurrentTime?.();
      const curMs =
        typeof rawSec === "number" && Number.isFinite(rawSec) ? rawSec * 1000 : lastMs.current;
      const idxFromTime = findRowIndexAtTimeMs(curRows, curMs);
      const targetIdx =
        idxFromTime >= 0
          ? idxFromTime
          : typeof preferredRowIdx === "number" &&
              preferredRowIdx >= 0 &&
              preferredRowIdx < curRows.length
            ? preferredRowIdx
            : lastRow.current >= 0 && lastRow.current < curRows.length
              ? lastRow.current
              : 0;
      const targetRow = curRows[targetIdx];
      if (!targetRow) {
        fallbackToPlay();
        return;
      }
      const sectionId = getPlaybackSectionId(targetRow);
      if (!sectionId) {
        fallbackToPlay();
        return;
      }

      const ttsFirstLangs = getEligibleLangs(targetIdx, "tts-first");
      const videoFirstLangs = ttsFirstOnly ? [] : getEligibleLangs(targetIdx, "video-first");
      if (ttsFirstLangs.length === 0 && videoFirstLangs.length === 0) {
        fallbackToPlay();
        return;
      }

      const wasVideoPlaying =
        shouldResumeAfter || p?.getPlayerState?.() === 1 || isVideoPlayingRef.current;
      const runEpoch = playbackSeekEpochRef.current;
      if (ttsFirstLangs.length > 0) {
        handledTtsFirstSections.current.add(sectionId);
      }
      if (videoFirstLangs.length > 0) {
        handledVideoFirstSections.current.add(sectionId);
      }
      busy.current = true;
      const preparedTtsFirst = await preparePlayableLangsBeforePause(
        targetIdx,
        ttsFirstLangs,
        runEpoch,
      );
      const preparedVideoFirst = await preparePlayableLangsBeforePause(
        targetIdx,
        videoFirstLangs,
        runEpoch,
      );
      const allPlayable = [
        ...(preparedTtsFirst?.playableLangs ?? []),
        ...(preparedVideoFirst?.playableLangs ?? []),
      ];
      if (
        allPlayable.length === 0 ||
        !busy.current ||
        playbackSeekEpochRef.current !== runEpoch ||
        !st.current.isTtsPlayEnabled ||
        st.current.isSetupPaused ||
        userExplicitlyPausedRef.current
      ) {
        if (
          !busy.current ||
          playbackSeekEpochRef.current !== runEpoch ||
          !st.current.isTtsPlayEnabled ||
          st.current.isSetupPaused ||
          userExplicitlyPausedRef.current
        ) {
          if (ttsFirstLangs.length > 0) handledTtsFirstSections.current.delete(sectionId);
          if (videoFirstLangs.length > 0) handledVideoFirstSections.current.delete(sectionId);
        }
        if (playbackSeekEpochRef.current === runEpoch) {
          busy.current = false;
          isPausedForTtsRef.current = false;
          setPauseReason(null);
          if (
            allPlayable.length === 0 &&
            shouldResumeAfter &&
            !st.current.isSetupPaused &&
            !userExplicitlyPausedRef.current
          ) {
            safelyResumePrimaryVideo();
          }
        }
        return;
      }

      isPausedForTtsRef.current = true;
      programmaticPauseTimestampRef.current = Date.now();
      setActive(targetIdx);
      lastRow.current = targetIdx;
      const langLabels = allPlayable.map((l) => l.name || l.code).join(", ");
      setPauseReason(`Speaking translation (${langLabels})`);
      if (wasVideoPlaying) {
        try {
          p?.pauseVideo?.();
        } catch {
          // ignore
        }
      }
      try {
        if (preparedTtsFirst?.hasPlayableOutput) {
          await speakRow(targetIdx, "tts-first", runEpoch, preparedTtsFirst);
        }
        if (
          preparedVideoFirst?.hasPlayableOutput &&
          busy.current &&
          playbackSeekEpochRef.current === runEpoch &&
          st.current.isTtsPlayEnabled &&
          !st.current.isSetupPaused
        ) {
          await speakRow(targetIdx, "video-first", runEpoch, preparedVideoFirst);
        }
      } catch (err) {
        console.warn("[TTS] Error during immediate TTS-Play speech:", err);
      }
      const wasCancelled = !busy.current || playbackSeekEpochRef.current !== runEpoch;
      if (playbackSeekEpochRef.current === runEpoch) {
        setPauseReason(null);
        busy.current = false;
        isPausedForTtsRef.current = false;
      }
      if (
        shouldAbortQueuedSectionResume({
          runEpoch,
          currentEpoch: playbackSeekEpochRef.current,
          wasCancelled,
          isSetupPaused: st.current.isSetupPaused,
          userExplicitlyPaused: userExplicitlyPausedRef.current,
        })
      ) {
        return;
      }
      if (wasVideoPlaying) {
        safelyResumePrimaryVideo();
      }
    };

    const iv = setInterval(async () => {
      if (
        (!player.current || playerEl.current?.childElementCount === 0) &&
        playerEl.current &&
        window.YT?.Player
      ) {
        init();
      }
      const p = player.current;
      if (pendingPlayRequestedRef.current && isPrimaryPlayerReadyRef.current && p?.playVideo) {
        pendingPlayRequestedRef.current = false;
        try {
          p.playVideo();
          setIsVideoPlaying(true);
        } catch {
          // ignore
        }
      }
      if (!p?.getCurrentTime || st.current.isSetupPaused) return;
      if (activeTopTabRef.current === "playground" || showWordBalloonLearningViewRef.current)
        return;

      const tickNow = Date.now();
      const rawPlayerSec = p.getCurrentTime();
      if (isAwaitingPendingSeek(rawPlayerSec, pendingSeekTargetRef.current, tickNow)) {
        lastTickWallTimeRef.current = tickNow;
        return;
      }
      const settledPlayerSec =
        pendingSeekTargetRef.current &&
        rawPlayerSec < pendingSeekTargetRef.current.targetSec &&
        pendingSeekTargetRef.current.targetSec - rawPlayerSec <= 0.15
          ? pendingSeekTargetRef.current.targetSec
          : rawPlayerSec;
      if (pendingSeekTargetRef.current) {
        pendingSeekTargetRef.current = null;
      }

      const ms = settledPlayerSec * 1000;
      const wallElapsedMs =
        lastTickWallTimeRef.current > 0 ? tickNow - lastTickWallTimeRef.current : 150;
      lastTickWallTimeRef.current = tickNow;

      const activeSpeakingRowObj =
        speakingRowRef.current >= 0 ? (st.current.rows[speakingRowRef.current] ?? null) : null;
      const didManualSeek = detectManualProgressBarSeek({
        ms,
        lastMs: lastMs.current,
        wallElapsedMs,
        playbackRate: playbackRateRef.current,
        isBusyForTts: busy.current,
        isAudioTrackMode: st.current.audioTrackMode,
        activeSpeakingRow: activeSpeakingRowObj,
      });

      if (busy.current) {
        if (didManualSeek) {
          // User moved the YouTube progress bar while TTS-play was active:
          // abort current TTS section so completion never snaps back to the old queue.
          playbackSeekEpochRef.current += 1;
          cancelSpeech();
          busy.current = false;
          isPausedForTtsRef.current = false;
          programmaticPauseTimestampRef.current = 0;
          setSpeakingLang(null);
          setSpeakingRow(-1);
          setSpeechProgress(null);
          setPauseReason(null);
          handledTtsFirstSections.current.clear();
          handledVideoFirstSections.current.clear();
          lastMs.current = ms;
          const nextTimeSec = ms / 1000;
          setPlaybackCurrentTime((prev) =>
            useAlternativePlayerViewRef.current
              ? nextTimeSec
              : Math.floor(prev) === Math.floor(nextTimeSec)
                ? prev
                : Math.floor(nextTimeSec),
          );
          const soughtIdx = findRowIndexAtTimeMs(st.current.rows, ms);
          lastRow.current = soughtIdx;
          setActive(soughtIdx);
          if (soughtIdx >= 0 && st.current.rows[soughtIdx]) {
            resetTtsPlaybackProgress(getPlaybackSectionId(st.current.rows[soughtIdx]!));
          }
          if (!userExplicitlyPausedRef.current) {
            try {
              if (p.getPlayerState?.() !== 1) {
                p.playVideo?.();
              }
              setIsVideoPlaying(true);
            } catch {
              // ignore
            }
          }
        }
        lastMs.current = ms;
        return;
      }

      setPlaybackCurrentTime(ms / 1000);
      try {
        const curState = p.getPlayerState?.();
        const curPlaying = curState === 1;
        const isWithinStartupGrace =
          !userExplicitlyPausedRef.current &&
          !st.current.isSetupPaused &&
          ((Date.now() - lastPlayRequestAtRef.current < 1800 && curState !== 2 && curState !== 0) ||
            (curState === 3 && isVideoPlayingRef.current));
        if (curPlaying || !isWithinStartupGrace) {
          setIsVideoPlaying((prev) => (prev !== curPlaying ? curPlaying : prev));
        }
        const dur = p.getDuration?.() ?? 0;
        if (dur > 0) {
          setPlaybackDuration((prev) => (prev !== dur ? dur : prev));
        }
      } catch {
        // ignore
      }
      try {
        const curTrack = p.getOption?.("captions", "track") as
          { languageCode?: string } | undefined;
        if (
          curTrack?.languageCode &&
          curTrack.languageCode !== activePlayerCaptionLangRef.current
        ) {
          handlePlayerCaptionToggled(curTrack.languageCode);
        }
      } catch {
        // ignore
      }
      // Detect user manually seeking or scrubbing across playback timeline
      if (didManualSeek) {
        handledTtsFirstSections.current.clear();
        handledVideoFirstSections.current.clear();
        const soughtIdx = findRowIndexAtTimeMs(st.current.rows, ms);
        lastRow.current = soughtIdx;
        setActive(soughtIdx);
      }
      lastMs.current = ms;

      // Sync background media metadata & playback progress
      const curStateNum = p.getPlayerState ? p.getPlayerState() : undefined;
      const isResumingOrBuffering =
        !userExplicitlyPausedRef.current &&
        !st.current.isSetupPaused &&
        (curStateNum === 3 ||
          (lastPlayOrResumeStartedAtRef.current > 0 &&
            Date.now() - lastPlayOrResumeStartedAtRef.current < 2500));
      const curPlaying =
        (curStateNum !== undefined ? curStateNum === 1 : isVideoPlayingRef.current) ||
        isResumingOrBuffering ||
        Boolean(speakingLangRef.current) ||
        busy.current;

      try {
        const title =
          (p.getVideoData && p.getVideoData()?.title) ||
          (videoId ? `YouTube (${videoId})` : "YouTube Video");
        const curSec = ms / 1000;
        const durSec = p.getDuration ? p.getDuration() : 0;
        syncMediaMetadata({
          title,
          artist:
            targetLanguagesRef.current && targetLanguagesRef.current.length > 0
              ? `Subtitles: ${targetLanguagesRef.current.join(", ")}`
              : "Parallel Subtitles",
          isPlaying: curPlaying,
          positionSec: curSec,
          durationSec: durSec,
        });
      } catch (_err) {
        // ignore media sync error
      }

      if (!curPlaying && !speakingLangRef.current && !busy.current) {
        // Paused and not speaking: zero-processing for row evaluations & speech synthesis triggers
        return;
      }

      const { rows, pauseMode } = st.current;
      const idx = rows.findIndex((r) => ms >= r.start && ms < r.end);
      setActive(idx);
      const prev = lastRow.current;
      lastRow.current = idx;

      if (pauseMode && st.current.isTtsPlayEnabled) {
        if (idx >= 0) {
          prefetchTtsServiceOnDemandAhead(idx, TTS_SERVICE_ON_DEMAND_AHEAD_COUNT);
        }
        // 1. Before Video (tts-first): check if active row has speech-first languages to speak on arrival
        const activeRowObj = idx >= 0 ? rows[idx] : undefined;
        const sectionId = activeRowObj ? getPlaybackSectionId(activeRowObj) : "";
        if (
          activeRowObj &&
          sectionId &&
          !isSectionExhaustedAtRevision(
            sectionId,
            playedTtsRecords.current,
            playedTtsRecordsRevision.current,
            ttsEligibilityRevisionRef.current,
          ) &&
          !handledTtsFirstSections.current.has(sectionId)
        ) {
          const eligibleLangs = getEligibleLangs(idx, "tts-first");

          if (eligibleLangs.length > 0) {
            const runEpoch = playbackSeekEpochRef.current;
            handledTtsFirstSections.current.add(sectionId);
            busy.current = true;
            const preparedPlan = await preparePlayableLangsBeforePause(
              idx,
              eligibleLangs,
              runEpoch,
            );
            if (
              playbackSeekEpochRef.current !== runEpoch ||
              st.current.isSetupPaused ||
              userExplicitlyPausedRef.current
            ) {
              handledTtsFirstSections.current.delete(sectionId);
              if (playbackSeekEpochRef.current === runEpoch) {
                busy.current = false;
                isPausedForTtsRef.current = false;
                setPauseReason(null);
              }
              return;
            }
            if (!preparedPlan?.hasPlayableOutput || !busy.current || !st.current.isTtsPlayEnabled) {
              if (!busy.current || !st.current.isTtsPlayEnabled) {
                handledTtsFirstSections.current.delete(sectionId);
              }
              busy.current = false;
              isPausedForTtsRef.current = false;
              setPauseReason(null);
            } else {
              isPausedForTtsRef.current = true;
              programmaticPauseTimestampRef.current = Date.now();
              const langLabels = preparedPlan.playableLangs.map((l) => l.name || l.code).join(", ");
              setPauseReason(`Waiting for speech synthesis (${langLabels}) before playing`);
              try {
                p.pauseVideo();
              } catch {
                // ignore
              }
              try {
                await speakRow(idx, "tts-first", runEpoch, preparedPlan);
              } catch (err) {
                console.warn("[TTS] Error during tts-first speech:", err);
              }
              const wasCancelled = !busy.current || playbackSeekEpochRef.current !== runEpoch;
              if (playbackSeekEpochRef.current === runEpoch) {
                setPauseReason(null);
                busy.current = false;
                isPausedForTtsRef.current = false;
              }
              if (
                shouldAbortQueuedSectionResume({
                  runEpoch,
                  currentEpoch: playbackSeekEpochRef.current,
                  wasCancelled,
                  isSetupPaused: st.current.isSetupPaused,
                  userExplicitlyPaused: userExplicitlyPausedRef.current,
                })
              ) {
                if (wasCancelled || st.current.isSetupPaused || userExplicitlyPausedRef.current)
                  return;
              }
              const livePlayerSec = p.getCurrentTime?.();
              if (
                typeof livePlayerSec === "number" &&
                Number.isFinite(livePlayerSec) &&
                !isAwaitingPendingSeek(livePlayerSec, pendingSeekTargetRef.current, Date.now()) &&
                Math.abs(livePlayerSec * 1000 - lastMs.current) > 1500
              ) {
                const liveMs = livePlayerSec * 1000;
                const liveIdx = findRowIndexAtTimeMs(rows, liveMs);
                lastMs.current = liveMs;
                lastRow.current = liveIdx;
                setActive(liveIdx);
                setPlaybackCurrentTime(livePlayerSec);
                safelyResumePrimaryVideo();
                return;
              }
              const targetSec = (rows[idx]?.start ?? 0) / 1000;
              lastMs.current = targetSec * 1000;
              safelyResumePrimaryVideo(targetSec);
            }
          }
        }

        // 2. After Video (video-first): crossed the end of a section while playing → pause and speak it
        const candidateRow =
          !didManualSeek &&
          prev >= 0 &&
          prev < rows.length &&
          rows[prev] &&
          ms >= rows[prev].start &&
          (idx === -1 || idx > prev || ms >= rows[prev].end - 80)
            ? prev
            : -1;
        const candidateSectionId =
          candidateRow >= 0 && rows[candidateRow] ? getPlaybackSectionId(rows[candidateRow]!) : "";
        if (
          candidateRow >= 0 &&
          candidateSectionId &&
          !isSectionExhaustedAtRevision(
            candidateSectionId,
            playedTtsRecords.current,
            playedTtsRecordsRevision.current,
            ttsEligibilityRevisionRef.current,
          ) &&
          !handledVideoFirstSections.current.has(candidateSectionId)
        ) {
          const eligibleLangs = getEligibleLangs(candidateRow, "video-first");
          if (eligibleLangs.length > 0) {
            const runEpoch = playbackSeekEpochRef.current;
            handledVideoFirstSections.current.add(candidateSectionId);
            busy.current = true;
            const preparedPlan = await preparePlayableLangsBeforePause(
              candidateRow,
              eligibleLangs,
              runEpoch,
            );
            if (
              !preparedPlan?.hasPlayableOutput ||
              !busy.current ||
              playbackSeekEpochRef.current !== runEpoch ||
              !st.current.isTtsPlayEnabled ||
              st.current.isSetupPaused ||
              userExplicitlyPausedRef.current
            ) {
              if (
                !busy.current ||
                playbackSeekEpochRef.current !== runEpoch ||
                !st.current.isTtsPlayEnabled ||
                st.current.isSetupPaused ||
                userExplicitlyPausedRef.current
              ) {
                handledVideoFirstSections.current.delete(candidateSectionId);
              }
              if (playbackSeekEpochRef.current === runEpoch) {
                busy.current = false;
                isPausedForTtsRef.current = false;
                setPauseReason(null);
              }
              return;
            }
            isPausedForTtsRef.current = true;
            programmaticPauseTimestampRef.current = Date.now();
            const langLabels = preparedPlan.playableLangs.map((l) => l.name || l.code).join(", ");
            setPauseReason(`Section complete: speaking translation (${langLabels})`);
            try {
              p.pauseVideo();
            } catch {
              // ignore
            }
            try {
              await speakRow(candidateRow, "video-first", runEpoch, preparedPlan);
            } catch (err) {
              console.warn("[TTS] Error during video-first speech:", err);
            }
            const wasCancelled = !busy.current || playbackSeekEpochRef.current !== runEpoch;
            if (playbackSeekEpochRef.current === runEpoch) {
              setPauseReason(null);
              busy.current = false;
              isPausedForTtsRef.current = false;
            }
            if (
              shouldAbortQueuedSectionResume({
                runEpoch,
                currentEpoch: playbackSeekEpochRef.current,
                wasCancelled,
                isSetupPaused: st.current.isSetupPaused,
                userExplicitlyPaused: userExplicitlyPausedRef.current,
              })
            ) {
              if (wasCancelled || st.current.isSetupPaused || userExplicitlyPausedRef.current)
                return;
            }
            const livePlayerSec = p.getCurrentTime?.();
            if (
              typeof livePlayerSec === "number" &&
              Number.isFinite(livePlayerSec) &&
              !isAwaitingPendingSeek(livePlayerSec, pendingSeekTargetRef.current, Date.now()) &&
              Math.abs(livePlayerSec * 1000 - lastMs.current) > 1500
            ) {
              const liveMs = livePlayerSec * 1000;
              const liveIdx = findRowIndexAtTimeMs(rows, liveMs);
              lastMs.current = liveMs;
              lastRow.current = liveIdx;
              setActive(liveIdx);
              setPlaybackCurrentTime(livePlayerSec);
              safelyResumePrimaryVideo();
              return;
            }
            const nextRowIdx = candidateRow + 1;
            if (nextRowIdx < rows.length && rows[nextRowIdx]) {
              const nextRow = rows[nextRowIdx];
              const resumeTarget = nextRow.start / 1000;
              lastMs.current = resumeTarget * 1000;
              lastRow.current = nextRowIdx;
              setActive(nextRowIdx);
              safelyResumePrimaryVideo(resumeTarget);
            } else {
              // End of subtitle track reached: resume normal playback until natural end
              safelyResumePrimaryVideo();
            }
          }
        }
      }
    }, 150);
    return () => {
      initPlayerRef.current = null;
      triggerImmediateCurrentRowTtsRef.current = null;
      isPrimaryPlayerReadyRef.current = false;
      clearPlayKickTimers();
      clearInterval(iv);
      cancelSpeech();
      multiVideoPlayerRegistry.unregister("primary");
      if (player.current) {
        const seconds = player.current.getCurrentTime?.();
        if (typeof seconds === "number" && Number.isFinite(seconds)) {
          playerRestoreSnapshot.current = {
            videoId,
            seconds,
            wasPlaying: player.current.getPlayerState?.() === 1 || isVideoPlayingRef.current,
          };
        }
      }
      player.current?.destroy?.();
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, isAndroid, workflowMode, playerContainerNode]);

  // Mount and manage dedicated video player instances for each language with speak/audio enabled
  useEffect(() => {
    if (!audioTrackMode) return;
    for (const inst of videoInstances) {
      if (inst.isPrimary) continue;
      const host = secondaryPlayerHosts.current.get(inst.id);
      if (host && !secondaryPlayers.current.has(inst.id)) {
        host.innerHTML = "";
        const child = document.createElement("div");
        child.className = "h-full w-full";
        host.appendChild(child);
        let secPlayer: YTPlayerLike | null = null;
        if (window.YT?.Player) {
          secPlayer = new window.YT.Player(child, {
            videoId,
            playerVars: {
              rel: 0,
              autoplay: 0,
              cc_load_policy: 0,
              fs: 0,
              playsinline: 1,
              origin: window.location.origin,
            },
            events: {
              onReady: () => {
                try {
                  secPlayer?.mute?.();
                } catch {
                  // ignore
                }
              },
            },
          });
        }
        if (secPlayer) {
          secondaryPlayers.current.set(inst.id, secPlayer);
          multiVideoPlayerRegistry.register(inst.id, secPlayer);
        }
      }
    }
  }, [audioTrackMode, videoInstances, videoId]);

  // Keep swiper active index synced to active speaking language when repeating with audio track
  useEffect(() => {
    if (!audioTrackMode) return;
    if (speakingLang) {
      const idx = videoInstances.findIndex((inst) => inst.languageCode === speakingLang);
      if (idx >= 0) setActiveSwiperIndex(idx);
    } else {
      setActiveSwiperIndex(0);
    }
  }, [speakingLang, audioTrackMode, videoInstances]);

  // Track user interaction with the page to prevent automated scrolling from interrupting user actions
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onUserInteraction = (evt: Event) => {
      if (Date.now() < autoScrollToggleBypassUntilRef.current) return;
      const target = evt.target as HTMLElement | null;
      if (
        target?.closest?.(
          "[data-testid='floating-draggable-pause-container'], [data-testid='floating-controls-container'], #auto-scroll-toggle, [data-testid='video-overlay-play-pause-btn'], [data-testid='video-playback-controls'], [data-testid='video-display-controls'], [data-row]",
        )
      ) {
        return;
      }
      recordUserInteraction(Date.now());
      if (userInteractionResumeTimerRef.current) {
        clearTimeout(userInteractionResumeTimerRef.current);
      }
      userInteractionResumeTimerRef.current = setTimeout(() => {
        userInteractionResumeTimerRef.current = null;
        setAutoScrollCooldownEpoch((prev) => prev + 1);
      }, AUTO_SCROLL_COOLDOWN_MS + 50);
    };

    const events = [
      "mousedown",
      "mouseup",
      "click",
      "keydown",
      "wheel",
      "touchstart",
      "pointerdown",
      "scroll",
    ] as const;

    events.forEach((evt) => {
      window.addEventListener(evt, onUserInteraction, { passive: true });
    });

    return () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, onUserInteraction);
      });
      if (userInteractionResumeTimerRef.current) {
        clearTimeout(userInteractionResumeTimerRef.current);
        userInteractionResumeTimerRef.current = null;
      }
    };
  }, []);

  // Dedicated handler to auto-scroll to position ONLY when clicking the dedicated button
  const handleScrollToActivePosition = useCallback(() => {
    recordUserInteraction(Date.now());
    const targetRowIdx = speakingRow >= 0 ? speakingRow : active;
    if (targetRowIdx < 0) return;
    const panel = document.getElementById("subtitles-table-panel");
    const rowEl = (panel?.querySelector(`[data-row="${targetRowIdx}"]`) ||
      document.querySelector(`[data-row="${targetRowIdx}"]`)) as HTMLElement | null;
    if (panel && rowEl) {
      const panelRect = panel.getBoundingClientRect();
      const rowRect = rowEl.getBoundingClientRect();
      const theadHeight =
        (panel.querySelector("thead") as HTMLElement | null)?.getBoundingClientRect().height ?? 0;
      const visibleHeight = Math.max(rowRect.height, panel.clientHeight - theadHeight);
      const desiredTopInPanel = theadHeight + (visibleHeight - rowRect.height) / 2;
      panel.scrollTo({
        top: Math.max(0, panel.scrollTop + rowRect.top - panelRect.top - desiredTopInPanel),
        behavior: "auto",
      });
    } else if (rowEl) {
      rowEl.scrollIntoView({ block: "center", behavior: "auto" });
    }
  }, [active, speakingRow]);

  useLayoutEffect(() => {
    if (disableScrolling || !autoFocus || isSetupPaused) return;
    const targetRowIdx = speakingRow >= 0 ? speakingRow : active;
    if (targetRowIdx < 0) return;

    const scrollPanelToTargetRow = () => {
      // Never auto-scroll or shift focus away while user is actively editing a visible text/number/select field
      const activeEl =
        typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
      const activeInputType =
        activeEl && activeEl.tagName === "INPUT"
          ? ((activeEl as HTMLInputElement).type || "text").toLowerCase()
          : "";
      const isVisibleFocusedEl = Boolean(
        activeEl &&
        activeEl !== document.body &&
        activeEl !== document.documentElement &&
        activeEl.getClientRects().length > 0,
      );
      const isFormInputFocused = Boolean(
        isVisibleFocusedEl &&
        activeEl &&
        ((activeEl.tagName === "INPUT" &&
          !["checkbox", "radio", "button", "submit", "reset", "range"].includes(activeInputType)) ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.isContentEditable),
      );
      const isInSetupOrSettingsFocus = Boolean(
        isFormInputFocused &&
        activeEl?.closest?.(
          '#stage-2-learning-goals-card, #language-boxes-grid, [data-testid="learning-goals-filters-panel"], [data-testid="settings-accordion-panel"], [data-testid="beginner-preferences-tab"]',
        ),
      );
      const isUserFocusActive = Boolean(
        isVisibleFocusedEl && (isFormInputFocused || isInSetupOrSettingsFocus),
      );
      if (isUserFocusActive) {
        return;
      }

      // Scroll container inside subtitles panel ONLY, never scroll whole window or steal document focus
      const panels = Array.from(document.querySelectorAll("#subtitles-table-panel")).filter(
        (el): el is HTMLElement => el instanceof HTMLElement,
      );
      const panel =
        panels.find((el) => el.clientHeight > 0 && el.scrollHeight > el.clientHeight) ||
        panels[0] ||
        null;
      const rowEl = panel?.querySelector(`[data-row="${targetRowIdx}"]`) as HTMLElement | null;
      if (panel && rowEl && panel.clientHeight > 0 && panel.scrollHeight > panel.clientHeight) {
        const panelRect = panel.getBoundingClientRect();
        const rowRect = rowEl.getBoundingClientRect();
        const rowThead = rowEl.closest("table")?.querySelector("thead") as HTMLElement | null;
        const theadHeight =
          (
            rowThead ?? (panel.querySelector("thead") as HTMLElement | null)
          )?.getBoundingClientRect().height ?? 0;
        const visibleHeight = Math.max(rowRect.height, panel.clientHeight - theadHeight);
        const desiredTopInPanel = theadHeight + (visibleHeight - rowRect.height) / 2;
        panel.scrollTo({
          top: Math.max(0, panel.scrollTop + rowRect.top - panelRect.top - desiredTopInPanel),
          behavior: "auto",
        });
      }
    };

    // If user recently touched/scrolled/typed, hold for the remaining 5-second cooldown and then resume
    if (!isAutoScrollAllowed()) {
      const elapsed = Date.now() - getLastUserInteractionTimestamp();
      const remainingMs = Math.max(50, AUTO_SCROLL_COOLDOWN_MS - elapsed + 25);
      const timer = setTimeout(() => {
        if (!disableScrolling && autoFocus && !isSetupPaused && isAutoScrollAllowed()) {
          scrollPanelToTargetRow();
        }
      }, remainingMs);
      return () => clearTimeout(timer);
    }

    scrollPanelToTargetRow();
  }, [
    active,
    speakingRow,
    autoFocus,
    disableScrolling,
    isSetupPaused,
    currentAccordionStage,
    beginnerActiveTab,
    workflowMode,
    rows.length,
    subtitlesPage,
    subtitlesLimit,
    tableDisplayMode,
    criteriaMatchAction,
    languageMaxWords,
    languageSkipIncomplete,
    autoScrollCooldownEpoch,
  ]);

  const seek = useCallback(
    (r: Row, i: number) => {
      const targetSec = r.start / 1000;
      playbackSeekEpochRef.current += 1;
      pendingSeekTargetRef.current = {
        targetSec,
        requestedAt: Date.now(),
      };
      lastTickWallTimeRef.current = Date.now();
      cancelSpeech();
      busy.current = false;
      isPausedForTtsRef.current = false;
      userExplicitlyPausedRef.current = false;
      setPauseReason(null);
      setIsVideoPlaying(true);
      lastRow.current = i;
      resetTtsPlaybackProgress(getPlaybackSectionId(r));
      lastMs.current = r.start;
      setActive(i);
      setPlaybackCurrentTime(targetSec);
      if (workflowMode === "beginner" && beginnerActiveTab !== "video") {
        setBeginnerActiveTab("video");
      }
      pendingPlayRequestedRef.current = true;
      handlePlayVideo();
      const p = player.current || multiVideoPlayerRegistry.get("primary");
      p?.seekTo(targetSec, true);
      p?.playVideo();
    },
    [workflowMode, beginnerActiveTab, handlePlayVideo, resetTtsPlaybackProgress],
  );

  const toggle = (list: string[], set: (v: string[]) => void, c: string) =>
    set(list.includes(c) ? list.filter((x) => x !== c) : [...list, c]);

  const moveLanguage = (code: string, direction: -1 | 1) => {
    setLanguageOrder((current) => {
      const baseList = current.includes(code)
        ? current
        : Array.from(new Set([...current, ...targetLanguagesRef.current, code]));
      const index = baseList.indexOf(code);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= baseList.length) return baseList;
      const copy = [...baseList];
      [copy[index], copy[next]] = [copy[next]!, copy[index]!];
      saveLanguageOrderPreference(copy);
      return copy;
    });

    setTargetLanguages((current) => {
      if (!current.includes(code)) return current;
      const index = current.indexOf(code);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[next]] = [copy[next]!, copy[index]!];
      setUserLearningLanguages(copy);
      return copy;
    });
  };

  const movePanel = (id: PanelId, direction: -1 | 1) => {
    setPanelOrder((current) => {
      const index = current.indexOf(id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= current.length) return current;
      const copy = [...current];
      const adjacent = copy[next];
      if (!adjacent) return current;
      copy[index] = adjacent;
      copy[next] = id;
      return copy;
    });
  };

  const cols = useMemo(() => {
    if (!tracks || Object.keys(tracks).length === 0) {
      return [];
    }
    const list: Array<{
      code: string;
      name: string;
      tts: string;
      isYouTubeTranslated?: boolean;
    }> = [];
    const addedLanguageKeys = new Set<string>();
    const translatedSet = new Set(youtubeTranslatedLanguages.map((lang) => lang.toLowerCase()));

    const hasTrackCues = (t: Json3 | undefined): boolean => {
      if (!t) return false;
      if (typeof t.length === "number" && t.length > 0) return true;
      if (Array.isArray(t.events) && t.events.length > 0) return true;
      if (Array.isArray(t) && (t as unknown[]).length > 0) return true;
      return false;
    };

    const hasOnDemandCues = (code: string): boolean => {
      const m = onDemandTranslations[code];
      return Boolean(m && Object.keys(m).length > 0);
    };

    const determineColumnSource = (code: string) => {
      const hasRealTrack = findFetchedSubtitleLanguage(tracks, code);
      const hasOnDemand = hasOnDemandCues(code);
      return {
        isYouTubeOrJson: Boolean(hasRealTrack),
        isOnDemandTranslation: Boolean(!hasRealTrack && hasOnDemand),
      };
    };

    const withTranslationBadge = (meta: { code: string; name: string; tts: string }) => {
      const trackCode = findFetchedSubtitleLanguage(tracks, meta.code);
      const columnMeta = trackCode ? getLanguageMeta(trackCode) : meta;
      const source = determineColumnSource(columnMeta.code);
      return {
        ...columnMeta,
        isYouTubeTranslated:
          translatedSet.has(columnMeta.code.toLowerCase()) ||
          translatedSet.has(meta.code.toLowerCase()),
        isYouTubeOrJson: source.isYouTubeOrJson,
        isOnDemandTranslation: source.isOnDemandTranslation,
      };
    };
    const addColumn = (column: ReturnType<typeof withTranslationBadge>) => {
      addUniqueSubtitleColumn(list, column);
      addedLanguageKeys.add(subtitleLanguageIdentity(column.code));
    };

    // 1. If baseLanguage from video captions exists in tracks, display it first
    // Spec: verify base track cues (tracks[baseLanguage].length > 0 || hasTrackCues)
    if (baseLanguage && tracks?.[baseLanguage] && hasTrackCues(tracks[baseLanguage])) {
      addColumn(withTranslationBadge(getLanguageMeta(baseLanguage)));
    }

    // 2. Add all ordered languages that are shown in the table
    // Spec: include any shown languages from targetLanguages, favoriteLanguages, loaded tracks (tracks[l.code].length > 0 || hasTrackCues), or on-demand translations
    for (const l of orderedLangs) {
      if (
        !addedLanguageKeys.has(subtitleLanguageIdentity(l.code)) &&
        shown.includes(l.code) &&
        (targetLanguages.includes(l.code) ||
          favoriteLanguages.includes(l.code) ||
          (tracks ? Boolean(tracks[l.code]) : true) ||
          hasOnDemandCues(l.code))
      ) {
        addColumn(withTranslationBadge(l));
      }
    }

    // 3. Fallback: add any remaining tracks present in shown
    // Spec: verify fallback track cues (tracks[code]?.length > 0 || hasTrackCues)
    if (tracks) {
      for (const code of Object.keys(tracks)) {
        if (
          !addedLanguageKeys.has(subtitleLanguageIdentity(code)) &&
          shown.includes(code) &&
          hasTrackCues(tracks[code])
        ) {
          addColumn(withTranslationBadge(getLanguageMeta(code)));
        }
      }
    }

    // 4. Ultimate fallback: if no columns matched shown filter yet tracks exist with cues, include them
    if (list.length === 0 && tracks) {
      for (const code of Object.keys(tracks)) {
        if (!addedLanguageKeys.has(subtitleLanguageIdentity(code)) && hasTrackCues(tracks[code])) {
          addColumn(withTranslationBadge(getLanguageMeta(code)));
        }
      }
    }

    return list;
  }, [
    tracks,
    baseLanguage,
    orderedLangs,
    shown,
    targetLanguages,
    favoriteLanguages,
    onDemandTranslations,
    youtubeTranslatedLanguages,
  ]);

  // Ensure leftmost column acts as default language and is added to favorite languages
  const lastAppliedLeftmostRef = useRef<string>("");
  useEffect(() => {
    const leftMost = cols[0]?.code || baseLanguage;
    if (!leftMost) return;
    if (lastAppliedLeftmostRef.current === leftMost && favoriteLanguages.includes(leftMost)) return;
    if (!favoriteLanguages.includes(leftMost)) {
      lastAppliedLeftmostRef.current = leftMost;
      setFavoriteLanguagesState((prev) => {
        if (prev.includes(leftMost)) return prev;
        const nextFavs = [leftMost, ...prev];
        setFavoriteLanguages(nextFavs);
        return nextFavs;
      });
    } else {
      lastAppliedLeftmostRef.current = leftMost;
    }
  }, [cols, baseLanguage, favoriteLanguages]);

  const hasAnySubtitles = useMemo(() => {
    if (defaultCaptionsLoaded) return true;
    if (!tracks || Object.keys(tracks).length === 0) return false;
    return Object.values(tracks).some((track) => {
      const cues = Array.isArray(track) ? track : track?.events || [];
      return (
        (Array.isArray(cues) && cues.length > 0) ||
        (Array.isArray(track?.events) && track.events.length > 0)
      );
    });
  }, [defaultCaptionsLoaded, tracks]);

  const hasLegitimateSubtitles = useMemo(() => {
    return hasAnySubtitles;
  }, [hasAnySubtitles]);

  const detectedLanguagesList = useMemo(() => {
    const langs = new Set<string>();
    if (tracks) {
      Object.entries(tracks).forEach(([code, track]) => {
        const cues = Array.isArray(track) ? track : track?.events || [];
        if (cues.length > 0) {
          langs.add(code);
        }
      });
    }
    if (detectedPlaygroundTracks) {
      Object.keys(detectedPlaygroundTracks).forEach((code) => langs.add(code));
    }
    return Array.from(langs);
  }, [tracks, detectedPlaygroundTracks]);

  const fetchedSubtitleLanguages = useMemo(() => {
    const langs = new Set<string>();
    if (tracks) {
      Object.entries(tracks).forEach(([code, track]) => {
        const cues = Array.isArray(track) ? track : track?.events || [];
        if (cues.length > 0) {
          langs.add(code);
        }
      });
    }
    return Array.from(langs);
  }, [tracks]);

  const detectedSubtitleCount = detectedLanguagesList.length;

  useEffect(() => {
    if (hasLegitimateSubtitles) {
      setOpenPanels((current) => (current.subtitles ? current : { ...current, subtitles: true }));
    }
  }, [hasLegitimateSubtitles]);

  const missingFavoriteLanguages = useMemo(() => {
    return targetLanguages.filter((code) => !tracks?.[code]);
  }, [targetLanguages, tracks]);

  const allFavoritesAligned = useMemo(() => {
    return targetLanguages.length > 0 && missingFavoriteLanguages.length === 0;
  }, [targetLanguages, missingFavoriteLanguages]);

  const languagesToFetchNext = useMemo(() => {
    return targetLanguages.filter(
      (code) =>
        (!tracks?.[code] || failedLangs.includes(code)) && (!baseLanguage || code !== baseLanguage),
    );
  }, [targetLanguages, tracks, failedLangs, baseLanguage]);

  const activeFailedToFetch = useMemo(() => {
    return targetLanguages.filter((code) => failedLangs.includes(code));
  }, [targetLanguages, failedLangs]);

  const displayedRows = useMemo(() => {
    if (isAndroid && subtitlesLimit > 0) {
      const start = (subtitlesPage - 1) * subtitlesLimit;
      return rows.slice(start, start + subtitlesLimit);
    }
    return rows;
  }, [rows, isAndroid, subtitlesLimit, subtitlesPage]);

  useEffect(() => {
    const currentActive = speakingRow >= 0 ? speakingRow : active;
    if (isAndroid && autoFocus && !isSetupPaused && currentActive >= 0 && subtitlesLimit > 0) {
      const targetPage = Math.floor(currentActive / subtitlesLimit) + 1;
      if (targetPage !== subtitlesPage) {
        setSubtitlesPage(targetPage);
      }
    }
  }, [active, speakingRow, isSetupPaused, autoFocus, isAndroid, subtitlesLimit, subtitlesPage]);

  const specialCharactersRemovalSampleCues =
    tracks && baseLanguage && tracks[baseLanguage]?.events
      ? tracks[baseLanguage].events.slice(0, 5).map((event) => ({
          text: (event?.segs || []).map((segment) => segment?.utf8 || "").join(""),
          start: (event?.tStartMs || 0) / 1000,
          duration: (event?.dDurationMs || 0) / 1000,
        }))
      : [];
  const specialCharactersRemovalPanel = (
    <SpecialCharactersRemovalPanel
      stripSpeakerBrackets={stripSpeakerBrackets}
      onStripSpeakerBracketsChange={(enabled) => {
        setStripSpeakerBrackets(enabled);
        setStripSpeakerBracketsSetting(enabled);
      }}
      removeChars={removeChars}
      onRemoveCharsChange={(chars) => {
        setRemoveChars(chars);
        setRemoveCharsSetting(chars);
      }}
      sampleCues={specialCharactersRemovalSampleCues}
      onResetDefaults={() => {
        setStripSpeakerBrackets(true);
        setStripSpeakerBracketsSetting(true);
        setRemoveChars([">", ">>"]);
        setRemoveCharsSetting([">", ">>"]);
      }}
    />
  );

  const parserPanelContent = (
    <div className="space-y-4">
      {/* Interactive Timing & Punctuation Splitting Lab (Hidden by default in Fast Mode) */}
      {timingLabEnabled && (
        <ParserTimingLab
          tracks={tracks}
          baseLanguage={baseLanguage}
          selectedCriteria={selectedCriteria}
          criteriaSettings={criteriaSettings}
          onApplyCriteria={handleApplyPreset}
          onUpdateGroupSettings={handleUpdateGroupSettings}
        />
      )}

      {/* Presets Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
            Alignment Presets
          </span>
          <span className="text-xs text-muted-foreground">Quick combinations</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PARSER_PRESETS.map((preset) => {
            const isPresetActive =
              preset.criteria.length === selectedCriteria.length &&
              preset.criteria.every((c) => selectedCriteria.includes(c));
            return (
              <Button
                key={preset.id}
                type="button"
                size="sm"
                variant={isPresetActive ? "default" : "outline"}
                className="h-7 text-xs px-2.5"
                onClick={() => handleApplyPreset(preset.criteria, preset.id)}
                title={preset.desc}
              >
                {preset.name}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Accumulative Criteria Section */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-semibold text-foreground uppercase tracking-wider">
              Accumulative Division Criteria (Multi-Select)
            </label>
            <button
              type="button"
              data-testid="help-btn-criteria-overview"
              onClick={() =>
                setExpandedHelp((prev) => ({
                  ...prev,
                  overview: !prev.overview,
                }))
              }
              className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
              title="More info"
              aria-label="More info about division criteria"
            >
              ?
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <span className="text-xs font-medium text-primary">
              {selectedCriteria.length} criteria active
            </span>
            <Button
              type="button"
              variant={allPunctuationEnabled ? "default" : "outline"}
              size="sm"
              aria-pressed={allPunctuationEnabled}
              data-testid="criteria-check-all-punctuation-btn"
              className="h-6 text-[11px] px-2 gap-1"
              onClick={handleCheckAllPunctuation}
              title="Check on all punctuation splitting options"
            >
              <CheckCheck className="h-3 w-3" />
              <span>All punctuation</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 text-[11px] px-2 text-muted-foreground hover:text-foreground"
              onClick={handleResetGroupSettings}
              title="Reset all criteria inner settings to default"
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Reset settings
            </Button>
          </div>
        </div>
        {expandedHelp.overview && (
          <p
            data-testid="help-text-criteria-overview"
            className="text-xs text-muted-foreground mb-3 bg-muted/20 p-2 rounded border border-border/40"
          >
            Select multiple criteria accumulatively to divide subtitles into separated, translatable
            sections of related sentences and cohesive context.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PARSER_CRITERIA.map((crit) => {
            const isChecked = selectedCriteria.includes(crit.id);
            const isExpanded = expandedSettingsGroup === crit.id;
            const isHelpOpen = Boolean(expandedHelp[crit.id]);
            return (
              <div
                key={crit.id}
                className={`rounded-lg border transition-all ${
                  isChecked
                    ? "border-primary/60 bg-primary/5 text-foreground shadow-xs"
                    : "border-border/70 hover:border-border hover:bg-muted/40 text-muted-foreground"
                }`}
              >
                <div
                  onClick={() => handleToggleCriterion(crit.id)}
                  className="p-2.5 cursor-pointer flex items-start gap-2.5"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleCriterion(crit.id)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${crit.name} criterion`}
                    data-testid={`toggle-parser-criterion-${crit.id}`}
                    className="mt-0.5 rounded border-muted-foreground/40 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-xs font-semibold ${isChecked ? "text-foreground" : "text-foreground/80"}`}
                        >
                          {crit.name}
                        </span>
                        <Badge
                          variant={isChecked ? "default" : "outline"}
                          className="text-[10px] h-4 px-1.5 py-0 font-normal"
                        >
                          {crit.badge}
                        </Badge>
                        <button
                          type="button"
                          data-testid={`help-btn-${crit.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedHelp((prev) => ({
                              ...prev,
                              [crit.id]: !prev[crit.id],
                            }));
                          }}
                          className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
                          title="More info"
                          aria-label={`More info about ${crit.name}`}
                        >
                          ?
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedSettingsGroup(isExpanded ? null : crit.id);
                        }}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                          isExpanded
                            ? "bg-primary text-primary-foreground font-medium"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                        title="Toggle inner settings for this criteria group"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Settings</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                    {isHelpOpen && (
                      <p
                        data-testid={`help-text-${crit.id}`}
                        className="text-[11px] leading-tight text-muted-foreground mt-1 bg-muted/30 p-1.5 rounded border border-border/40"
                      >
                        {crit.desc}
                      </p>
                    )}
                  </div>
                </div>

                {/* Inner Settings Panel for this Group */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="px-2.5 pb-2.5 pt-1 border-t border-border/40 space-y-2 bg-background/50 rounded-b-lg"
                  >
                    {crit.id === "sentence" && (
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={criteriaSettings.sentence.includeCommas}
                            onChange={(e) =>
                              handleUpdateGroupSettings("sentence", {
                                includeCommas: e.target.checked,
                              })
                            }
                            className="rounded border-border text-primary h-3.5 w-3.5"
                          />
                          <span className="text-[11px]">
                            Split on secondary clauses (commas, semicolons, colons)
                          </span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={criteriaSettings.sentence.splitIntraCue}
                            onChange={(e) =>
                              handleUpdateGroupSettings("sentence", {
                                splitIntraCue: e.target.checked,
                              })
                            }
                            className="rounded border-border text-primary h-3.5 w-3.5"
                          />
                          <span className="text-[11px]">Split sentences inside a subtitle cue</span>
                        </label>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground">
                            Minimum words per sentence:
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={criteriaSettings.sentence.minWords}
                            onChange={(e) =>
                              handleUpdateGroupSettings("sentence", {
                                minWords: Math.max(1, parseInt(e.target.value) || 1),
                              })
                            }
                            className="w-16 text-xs bg-background border border-border rounded px-1.5 py-0.5 text-right font-mono"
                          />
                        </div>
                      </div>
                    )}

                    {crit.id === "pause" && (
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-muted-foreground">Minimum pause:</span>
                            <span className="font-semibold text-primary">
                              {criteriaSettings.pause.minPauseMs} ms
                            </span>
                          </div>
                          <input
                            type="range"
                            min={100}
                            max={2000}
                            step={50}
                            value={criteriaSettings.pause.minPauseMs}
                            onChange={(e) =>
                              handleUpdateGroupSettings("pause", {
                                minPauseMs: parseInt(e.target.value),
                              })
                            }
                            className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-muted-foreground">Snap tolerance:</span>
                            <span className="font-semibold text-primary">
                              {criteriaSettings.pause.snapToleranceMs} ms
                            </span>
                          </div>
                          <input
                            type="range"
                            min={200}
                            max={3000}
                            step={100}
                            value={criteriaSettings.pause.snapToleranceMs}
                            onChange={(e) =>
                              handleUpdateGroupSettings("pause", {
                                snapToleranceMs: parseInt(e.target.value),
                              })
                            }
                            className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                        </div>
                      </div>
                    )}

                    {crit.id === "window" && (
                      <div className="space-y-2">
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-muted-foreground">Minimum section length:</span>
                            <span className="font-semibold text-primary">
                              {(criteriaSettings.window.minSectionMs / 1000).toFixed(1)} s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={800}
                            max={4000}
                            step={200}
                            value={criteriaSettings.window.minSectionMs}
                            onChange={(e) =>
                              handleUpdateGroupSettings("window", {
                                minSectionMs: parseInt(e.target.value),
                              })
                            }
                            className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-muted-foreground">Maximum section length:</span>
                            <span className="font-semibold text-primary">
                              {(criteriaSettings.window.maxSectionMs / 1000).toFixed(0)} s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={6000}
                            max={24000}
                            step={1000}
                            value={criteriaSettings.window.maxSectionMs}
                            onChange={(e) =>
                              handleUpdateGroupSettings("window", {
                                maxSectionMs: parseInt(e.target.value),
                              })
                            }
                            className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Status & Summary */}
      <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-muted-foreground">
        <div>
          Sections:{" "}
          <span className="font-semibold text-foreground">{rows.length} translatable sections</span>{" "}
          · Timing base:{" "}
          <span className="font-semibold text-foreground">
            {baseLanguage ? getLanguageMeta(baseLanguage).name : "None (waiting for captions)"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
          <button
            type="button"
            data-testid="help-btn-parser-summary"
            onClick={() =>
              setExpandedHelp((prev) => ({
                ...prev,
                summary: !prev.summary,
              }))
            }
            className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
            title="More info"
            aria-label="More info about parser status"
          >
            ?
          </button>
          {expandedHelp.summary && (
            <span data-testid="help-text-parser-summary">
              Cuts accumulate at sentence marks, breath pauses & alignment consensus
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid="app-root-container"
      data-android={isAndroid ? "true" : undefined}
      data-bg-diversity={bgDiversity ? "enabled" : "disabled"}
      className={`min-h-screen w-full max-w-full overflow-x-hidden text-foreground transition-all duration-300 ${
        bgDiversity && appSurfaceMode === "developer"
          ? "bg-gradient-to-br from-slate-950 via-indigo-950/40 to-slate-900 bg-fixed selection:bg-purple-500/30"
          : "bg-background"
      }`}
    >
      {appSurfaceMode === "user" ? (
        <UserModeView
          surfaceMode={appSurfaceMode}
          onSurfaceModeChange={handleSurfaceModeChange}
          videoId={videoId}
          videoTitle={topScreenTitle}
          videoAuthor={videoMetadata?.authorName}
          playerSlot={<div ref={handlePlayerRef} className="h-full w-full" />}
          isVideoPlaying={isVideoPlaying}
          currentTimeSec={playbackCurrentTime}
          durationSec={playbackDuration}
          onTogglePlay={handleTogglePlay}
          onSeekSec={handleSeek}
          onPrevSentence={handlePrevSection}
          onNextSentence={handleNextSection}
          onReplaySentence={handleReplaySection}
          rows={rows}
          activeRowIndex={active}
          baseLanguage={baseLanguage}
          baseLanguageName={baseLanguageName}
          activeTargetLanguage={currentTtsPlayLang}
          activeTargetLanguageName={currentTtsPlayLangName}
          availableTargetLanguages={availableAlternativeTtsLanguages}
          allLanguageCatalog={SUPPORTED_LANGUAGES_CATALOG}
          selectedTargetLanguages={targetLanguages}
          onSelectActiveTargetLanguage={(langCode) => {
            setSelectedAlternativeTtsLang(langCode);
            if (!targetLanguages.includes(langCode)) {
              handleTargetLanguagesChange([...targetLanguages, langCode]);
            }
          }}
          onToggleLearningLanguage={handleToggleUserLearningLanguage}
          speechProgress={speechProgress}
          speakingLang={speakingLang}
          speakingRow={speakingRow}
          isTtsPlayEnabled={isTtsPlayEnabled}
          onToggleTtsPlay={handleFloatingToggleTtsPlay}
          activeTtsRate={rates[currentTtsPlayLang] ?? 1.0}
          onCycleTtsRate={handleCycleUserTtsRate}
          onSpeakText={handleSpeakTextFromAlternativeView}
          libraryVideos={loadVideoLibrary()}
          onSelectVideo={handleSelectLibraryVideo}
          onLoadDemoSubtitles={
            videoId === "L2Ryrr6txwA" ? handleLoadSampleSubtitlesForGame : undefined
          }
          theme={theme}
          onToggleTheme={() => {
            themeWasSelectedRef.current = true;
            setTheme((prev) => (prev === "light" ? "dark-blue" : "light"));
          }}
          languageGoals={{
            activeCompositionId: activeRatioCompositionId,
            compositions: storedCompositions,
            onSelectComposition: handleSelectRatioComposition,
            onSaveProfile: handleSaveComposition,
            onUpdateProfile: handleUpdateRatioComposition,
            onDuplicateProfile: handleDuplicateRatioComposition,
            onDeleteProfile: handleDeleteRatioComposition,
            baseLanguage,
            baseLanguageName,
            primaryTtsLang,
            targetLanguages,
            languageOrder,
            onMoveLanguage: moveLanguage,
            ttsRatios,
            onTtsRatioChange: (langCode, ratio) => {
              setTtsRatios((current) => ({ ...current, [langCode]: ratio }));
              saveTtsRatioPreference(langCode, ratio);
              if (videoId) {
                saveVideoSettings(videoId, { ttsRatios: { [langCode]: ratio } });
              }
            },
            ttsRates: rates,
            onTtsRateChange: (langCode, rate) => {
              recordUserInteraction(Date.now());
              setRates((current) => ({ ...current, [langCode]: rate }));
              saveTtsRatePreference(langCode, rate);
              if (videoId) {
                saveVideoSettings(videoId, { ttsRates: { [langCode]: rate } });
              }
            },
            ttsVolumes,
            onTtsVolumeChange: (langCode, volume) => {
              setTtsVolumes((current) => ({ ...current, [langCode]: volume }));
              saveTtsVolumePreference(langCode, volume);
              if (videoId) {
                saveVideoSettings(videoId, { ttsVolumes: { [langCode]: volume } });
              }
            },
            ttsBlacklist,
            onToggleTtsBlacklist: handleToggleTtsBlacklist,
            zeroKnowledgeMap,
            onToggleZeroKnowledge: handleToggleZeroKnowledge,
            getWordPickStrategy: getPickWordStrategy,
            onSetWordPickStrategy: handleSetPickWordStrategy,
            wordTranslationLang,
            onWordTranslationLangChange: handleSetWordTranslationLang,
            maxWordsPerSentence: simpleParserConfig.maxWordsPerSentence ?? 10,
            onMaxWordsPerSentenceChange: (val) => {
              handleSimpleParserConfigChange({
                ...simpleParserConfig,
                maxWordsPerSentence: val,
              });
            },
            skipIncompleteSentences: Boolean(simpleParserConfig.skipIncompleteSentences),
            onSkipIncompleteSentencesChange: (val) => {
              handleSimpleParserConfigChange({
                ...simpleParserConfig,
                skipIncompleteSentences: val,
              });
            },
            languageMaxWords,
            onLanguageMaxWordsChange: handleLanguageMaxWordsChange,
            languageSkipIncomplete,
            onLanguageSkipIncompleteChange: handleLanguageSkipIncompleteChange,
            onResetAllLanguageCriteria: handleResetAllLanguageCriteria,
            criteriaMatchAction,
            onCriteriaMatchActionChange: handleCriteriaMatchActionChange,
            rows,
          }}
          ttsStatusAlert={
            !ttsAlertDismissed ? (
              <TtsStartupStatusAlert
                report={ttsScanReport}
                initError={ttsInitError}
                isChecking={isCheckingStartupTts}
                onRetry={() => void runStartupTtsCheck({ retryNative: true, unDismiss: true })}
                onOpenDetails={() => setTtsValidationModalOpen(true)}
                onDismiss={() => setTtsAlertDismissed(true)}
              />
            ) : null
          }
          ttsQueue={{
            spokenLanguages: spoken,
            primaryTtsLang,
            ttsRatios,
            ttsBlacklist,
            maxWordsPerSentence: simpleParserConfig.maxWordsPerSentence ?? 10,
            skipIncompleteSentences: Boolean(simpleParserConfig.skipIncompleteSentences),
            languageMaxWords,
            languageSkipIncomplete,
          }}
        />
      ) : (
        <>
          <header
            className="sticky top-0 z-40 flex flex-wrap items-center gap-3 sm:gap-4 border-b border-border/70 bg-background/85 backdrop-blur-md px-4 py-3 sm:px-6 shadow-2xs transition-colors"
            data-app-hydrated={isHydrated ? "true" : undefined}
          >
            <div className="mr-auto flex flex-col gap-1.5 min-w-0 max-w-full sm:max-w-3xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary/80">
                  Parallel Subtitles
                </span>
                <a
                  href={ALL_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="header-app-version-badge"
                  className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] font-mono font-medium text-primary hover:bg-primary/20 transition-colors shrink-0"
                  title={`${APP_VERSION_DESCRIPTION} (Commit #${APP_COMMIT_ID})`}
                >
                  <span>v{APP_VERSION}</span>
                  <ExternalLink className="h-2.5 w-2.5 opacity-70" />
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleWorkflowModeChange(workflowMode === "beginner" ? "expert" : "beginner")
                  }
                  className={`hidden h-6 px-2 text-[11px] font-medium rounded-full border items-center gap-1 transition-all shrink-0 ${
                    workflowMode === "beginner"
                      ? "bg-emerald-950/40 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/50"
                      : "bg-indigo-950/40 text-indigo-300 border-indigo-700/60 hover:bg-indigo-900/50"
                  }`}
                  data-testid="header-mode-toggle"
                  title={
                    workflowMode === "beginner"
                      ? "Switch to Advanced Studio (Full Controls)"
                      : "Switch to Beginner Mode (Deprecated)"
                  }
                >
                  {workflowMode === "beginner" ? (
                    <>
                      <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
                      <span>To Advanced Studio</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3 w-3 text-indigo-400" />
                      <span>Beginner Mode (Deprecated)</span>
                    </>
                  )}
                </Button>
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <h1
                  className="font-display text-lg sm:text-xl font-bold leading-snug tracking-tight text-foreground truncate max-w-full"
                  data-testid="top-screen-video-title"
                  title={topScreenTitle}
                >
                  {topScreenTitle}
                </h1>
                <span className="sr-only" data-testid="header-active-video-id">
                  video {videoId}
                </span>
                <p
                  data-testid="top-screen-video-description"
                  className="text-xs text-muted-foreground line-clamp-1 leading-relaxed"
                  title={topScreenDescription}
                >
                  {topScreenDescription}
                </p>
              </div>
            </div>

            {workflowMode === "expert" && isDeveloperMode && (
              <div
                id="top-tabs-nav"
                data-testid="top-tabs-nav"
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden" : "flex"
                } flex-wrap max-w-full items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm`}
                role="tablist"
                aria-label="App Navigation Tabs"
              >
                <button
                  id="tab-playground"
                  data-testid="tab-playground"
                  role="tab"
                  aria-selected={activeTopTab === "playground"}
                  type="button"
                  onClick={() => {
                    setActiveTopTab((prev) => (prev === "playground" ? "viewer" : "playground"));
                  }}
                  data-control-category="experimental"
                  className={`inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 px-3 py-1.5 text-xs font-semibold transition-all ${
                    activeTopTab === "playground"
                      ? "bg-sky-600 text-white shadow-sm"
                      : "bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-200"
                  }`}
                >
                  <Tv className="h-3.5 w-3.5" />
                  <span>Playground</span>
                  {Object.keys(detectedPlaygroundTracks).length > 0 && (
                    <span className="rounded-full bg-primary-foreground/20 px-1.5 py-0.2 text-[10px] font-mono font-bold">
                      {Object.keys(detectedPlaygroundTracks).length}
                    </span>
                  )}
                </button>
                <button
                  id="tab-ai-punctuation"
                  data-testid="tab-ai-punctuation"
                  role="tab"
                  aria-selected={activeTopTab === "ai-punctuation"}
                  type="button"
                  onClick={() => {
                    setActiveTopTab((prev) =>
                      prev === "ai-punctuation" ? "viewer" : "ai-punctuation",
                    );
                  }}
                  data-control-category="experimental"
                  className={`inline-flex items-center gap-1.5 rounded-md border border-sky-500/30 px-3 py-1.5 text-xs font-semibold transition-all ${
                    activeTopTab === "ai-punctuation"
                      ? "bg-sky-600 text-white shadow-sm"
                      : "bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:text-sky-200"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Punctuation</span>
                  {hasCachedAi && (
                    <span
                      data-testid="tab-ai-cached-indicator"
                      className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-mono text-emerald-600 dark:text-emerald-400 font-bold"
                      title="Cached AI subtitles available"
                    >
                      Cached
                    </span>
                  )}
                </button>
                <a
                  id="tab-storybook"
                  data-testid="tab-storybook"
                  href="./storybook"
                  className="inline-flex items-center gap-1.5 rounded-md border border-pink-500/30 px-3 py-1.5 text-xs font-semibold transition-all bg-pink-500/10 text-pink-700 hover:bg-pink-500/20 dark:text-pink-300"
                  title="Open Storybook component isolation workbench"
                >
                  <BookOpen className="h-3.5 w-3.5 text-pink-500" />
                  <span>Storybook</span>
                </a>
                <span
                  data-testid="developer-mode-indicator"
                  data-control-category="experimental"
                  className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-1.5 text-[10px] font-semibold text-sky-800 dark:text-sky-200"
                >
                  Developer mode
                </span>
              </div>
            )}

            {/* Theme Selector Segmented Control with Icons */}
            <div
              className="flex flex-wrap max-w-full items-center gap-0.5 rounded-lg border border-border bg-card p-1 shadow-2xs"
              aria-label="Color theme"
            >
              {(
                [
                  { id: "light", label: "Light", icon: Sun },
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "dark-blue", label: "Midnight", icon: Sparkles },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const isSelected = theme === item.id;
                return (
                  <Button
                    key={item.id}
                    type="button"
                    size="sm"
                    variant={isSelected ? "default" : "ghost"}
                    onClick={() => {
                      themeWasSelectedRef.current = true;
                      setTheme(item.id);
                    }}
                    className={`h-7 px-2 sm:px-2.5 text-xs gap-1.5 capitalize font-medium ${
                      isSelected ? "shadow-xs" : "text-muted-foreground hover:text-foreground"
                    }`}
                    title={`Switch to ${item.label} theme`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </Button>
                );
              })}
            </div>

            {/* Action Toolbar Cluster */}
            <div className="flex flex-wrap max-w-full items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-2xs">
              {isDeveloperMode && debugMode && !isAndroid && (
                <Button
                  id="open-network-inspector-button"
                  data-testid="open-network-inspector-button"
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setNetworkInspectorOpen(true)}
                  className={`${
                    isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                  }h-7 px-2 sm:px-2.5 text-xs gap-1.5 text-foreground hover:bg-muted`}
                  title="Inspect captured network requests"
                >
                  <Activity className="h-3.5 w-3.5 text-blue-500" />
                  <span className="hidden sm:inline">Network</span>
                  <NetworkRequestCountBadge />
                </Button>
              )}
              {isDeveloperMode && debugMode && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  data-testid="open-state-machine-action-logs-button"
                  onClick={() => setActionLogsOpen(true)}
                  aria-label="Open state machine action logs"
                  className={`${
                    isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                  }h-7 px-2 sm:px-2.5 text-xs gap-1.5 text-foreground hover:bg-muted`}
                  title="Inspect timestamped playback actions and errors"
                >
                  <History className="h-3.5 w-3.5 text-sky-500" />
                  <span className="hidden sm:inline">Actions</span>
                </Button>
              )}
              <Button
                id="quick-loader-button"
                data-testid="quick-loader-button header-quick-loader-button"
                type="button"
                size="sm"
                variant={showQuickLoader ? "default" : "ghost"}
                onClick={handleToggleQuickLoader}
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                }h-7 px-2 sm:px-2.5 text-xs gap-1.5 border font-medium ${
                  showQuickLoader
                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50"
                    : "border-sky-500/30 text-sky-700 dark:text-sky-300 hover:bg-sky-500/10"
                }`}
                title="Toggle Quick Subtitles and Video Loader"
              >
                <Zap className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">quick-loader</span>
              </Button>
              <Button
                id="open-apk-release-button"
                data-testid="open-apk-release-button"
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setApkModalOpen(true)}
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                }h-7 px-2 sm:px-2.5 text-xs gap-1.5 border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium`}
                title="Download latest APK release (mostuf2556 & mostuf25561)"
              >
                <Smartphone className="h-3.5 w-3.5 text-emerald-500" />
                <span className="hidden sm:inline">APK</span>
              </Button>
              <Button
                id="header-toggle-autofetch-button"
                data-testid="header-toggle-autofetch-button header-toggle-autofetch-subtitles-button"
                type="button"
                size="sm"
                variant={showAutoFetchSubtitles ? "default" : "ghost"}
                onClick={handleToggleAutoFetchSubtitles}
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                }h-7 px-2 sm:px-2.5 text-xs gap-1.5 border font-medium transition-all ${
                  showAutoFetchSubtitles
                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50 shadow-xs"
                    : "border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
                }`}
                title={
                  showAutoFetchSubtitles
                    ? "Hide Auto-Fetching Subtitles widget"
                    : "Show Auto-Fetching Subtitles widget"
                }
              >
                {showAutoFetchSubtitles ? (
                  <EyeOff className="h-3.5 w-3.5 text-amber-500" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-amber-500" />
                )}
                <span>Auto-Fetch</span>
              </Button>
              <Button
                id="header-toggle-log-button"
                data-testid="header-toggle-log-button"
                type="button"
                size="sm"
                variant={showBottomLogViewer ? "default" : "ghost"}
                onClick={handleToggleBottomLogViewer}
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                }h-7 px-2 sm:px-2.5 text-xs gap-1.5 border font-medium transition-all ${
                  showBottomLogViewer
                    ? "bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/50 shadow-xs"
                    : "border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10"
                }`}
                title={
                  showBottomLogViewer
                    ? "Hide Bottom Activity & State Log"
                    : "Show Bottom Activity & State Log"
                }
              >
                {showBottomLogViewer ? (
                  <EyeOff className="h-3.5 w-3.5 text-indigo-500" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-indigo-500" />
                )}
                <span>Log View</span>
              </Button>
              <Button
                id="header-performance-level-btn"
                data-testid="header-performance-level-btn"
                type="button"
                size="sm"
                variant={showPerformanceGraph ? "default" : "ghost"}
                onClick={() => setShowPerformanceGraph((prev) => !prev)}
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden " : ""
                }h-7 px-2 sm:px-2.5 text-xs gap-1.5 border font-medium transition-all ${
                  showPerformanceGraph
                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/50 shadow-xs"
                    : "border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                }`}
                title="Toggle draggable & resizable live Performance Level graph"
              >
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                <span>Perf Level</span>
              </Button>
              <Button
                id="header-stage4-settings-button"
                data-testid="header-stage4-settings-button"
                type="button"
                size="sm"
                variant={
                  currentAccordionStage === 4 || showOtherSettingsAccordions ? "default" : "ghost"
                }
                onClick={() => {
                  if (currentAccordionStage === 4) {
                    setShowWordBalloonLearningView(false);
                    try {
                      localStorage.setItem("subtitle_sync_word_balloon_learning_view", "false");
                    } catch {
                      // ignore storage error
                    }
                    setCurrentAccordionStage(3);
                    setShowOtherSettingsAccordions(false);
                    setOpenPanels((prev) => ({ ...prev, player: true }));
                  } else {
                    setCurrentAccordionStage(4);
                    setShowOtherSettingsAccordions(true);
                    setOpenPanels((prev) => ({ ...prev, playback: true }));
                  }
                }}
                className="hidden h-7 px-2 sm:px-2.5 text-xs gap-1.5 border border-muted-foreground/30 font-medium"
                title="Stage 4: Settings (Playback, Parser, Chars Removal, Library)"
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
              <Button
                id="header-tts-validation-button"
                data-testid="header-tts-validation-button"
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setTtsValidationModalOpen(true)}
                className="h-7 px-2 sm:px-2.5 text-xs gap-1.5 border border-sky-500/30 hover:bg-sky-500/10 text-sky-700 dark:text-sky-300 font-medium"
                data-control-category="daily-usage"
                title="Scan all selected languages in 1 click for TTS voice readiness and Android setup fixes"
              >
                <Volume2 className="h-3.5 w-3.5 text-sky-500" />
                <span>TTS Check</span>
                {ttsScanReport && ttsScanReport.summary.needsAttention > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-mono font-bold text-amber-600 dark:text-amber-300">
                    {ttsScanReport.summary.needsAttention}
                  </span>
                )}
              </Button>
              <Button
                id="open-share-modal-button"
                data-testid="open-share-modal-button"
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShareModalOpen(true)}
                className="h-7 px-2 sm:px-2.5 text-xs gap-1.5 border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
                data-control-category="daily-usage"
                title="Share application state with default subtitles, OpenRouter key, and target language"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Share</span>
              </Button>
              <a
                href="/storybook"
                data-testid="header-storybook-button"
                className={`${
                  isFilteredDevMenus && !devFilteredHeaderExpanded ? "hidden" : "inline-flex"
                } h-7 px-2 sm:px-2.5 text-xs gap-1.5 border border-pink-500/30 hover:bg-pink-500/10 text-pink-700 dark:text-pink-300 font-medium items-center rounded-md transition-colors`}
                title="Open Storybook component isolation workbench"
              >
                <BookOpen className="h-3.5 w-3.5 text-pink-500" />
                <span className="hidden sm:inline">Storybook</span>
              </a>
              {isFilteredDevMenus && (
                <FilteredUnfoldButton
                  inline
                  testId="dev-filtered-header-menus"
                  expanded={devFilteredHeaderExpanded}
                  onToggle={() => setDevFilteredHeaderExpanded((prev) => !prev)}
                  label="More menus"
                  expandedLabel="Hide menus"
                  count={7}
                />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <SurfaceModeToggle mode={appSurfaceMode} onChange={handleSurfaceModeChange} />
              <DeveloperMenuModeToggle
                mode={developerMenuMode}
                onChange={handleDeveloperMenuModeChange}
              />
            </div>
          </header>

          {/* Mode Switcher Header: Toggle between Guided Beginner Mode & Advanced Studio */}
          <ModeSwitcherHeader currentMode={workflowMode} onModeChange={handleWorkflowModeChange} />

          {!ttsAlertDismissed &&
            (ttsInitError ||
              (ttsScanReport &&
                (ttsScanReport.engineReady === false ||
                  ttsScanReport.summary.needsAttention > 0))) && (
              <div className="px-4 sm:px-6 pt-3 max-w-[1600px] mx-auto w-full">
                <TtsStartupStatusAlert
                  report={ttsScanReport}
                  initError={ttsInitError}
                  isChecking={isCheckingStartupTts}
                  onRetry={() => void runStartupTtsCheck({ retryNative: true, unDismiss: true })}
                  onOpenDetails={() => setTtsValidationModalOpen(true)}
                  onDismiss={() => setTtsAlertDismissed(true)}
                />
              </div>
            )}

          {workflowMode === "beginner" ? (
            <div
              className="space-y-4"
              data-testid="deprecated-beginner-container"
              data-deprecated-hidden-marker='className="hidden space-y-4" data-testid="deprecated-beginner-container"'
            >
              <div
                data-testid="beginner-mode-quarantined-banner"
                className="hidden mx-3 mt-3 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-500/20 px-1.5 py-0.5 rounded border border-amber-500/40">
                    Notice: Deprecated
                  </span>
                  <span>
                    Beginner mode is deprecated. The primary, fully supported workflow is the
                    unified progressive pipeline in Advanced Studio.
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="btn-quarantine-to-expert"
                  onClick={() => handleWorkflowModeChange("expert")}
                  className="h-6 px-2 text-[11px] font-medium border-amber-500/40 hover:bg-amber-500/20"
                >
                  To Advanced Studio
                </Button>
              </div>
              <BeginnerFlowContainer
                activeTab={beginnerActiveTab}
                onActiveTabChange={setBeginnerActiveTab}
                url={videoInput || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : "")}
                videoId={videoId}
                isAndroid={isAndroid}
                onUrlChange={(newUrl) => setVideoInput(newUrl)}
                onSubmitUrl={(submittedUrl) => {
                  const parsed = parseVideoId(submittedUrl);
                  const newId = parsed || submittedUrl.trim();
                  handleSelectLibraryVideo(newId, submittedUrl);
                }}
                observedUrl={observedUrl}
                rawTracks={tracks || {}}
                onLoadSampleSubtitles={() => {
                  const validEntries = Object.entries(JSON3_RAW_MAP)
                    .map(([code, raw]) => {
                      const j = parseJson3(raw);
                      return j ? ([code, j] as const) : null;
                    })
                    .filter((entry): entry is [string, Json3] => entry !== null);
                  setTracks(Object.fromEntries(validEntries));
                  setObservedUrl(
                    "https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=en&fmt=json3",
                  );
                }}
                showVideoSubtitles={showVideoSubtitles}
                onToggleVideoSubtitles={handleToggleVideoSubtitles}
                useAlternativePlayerView={useAlternativePlayerView}
                onToggleAlternativePlayerView={handleToggleAlternativePlayerView}
                showWordBalloonLearningView={showWordBalloonLearningView}
                onToggleWordBalloonLearningView={handleToggleWordBalloonLearningView}
                isVideoFullscreen={isVideoFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                allPunctuationEnabled={allPunctuationEnabled}
                onCheckAllPunctuation={handleCheckAllPunctuation}
                playerSlot={
                  <div
                    className="relative h-full w-full group"
                    onMouseEnter={() => setIsPlayerHovered(true)}
                    onMouseLeave={() => setIsPlayerHovered(false)}
                  >
                    <div
                      ref={handlePlayerRef}
                      className={
                        useAlternativePlayerView || showWordBalloonLearningView
                          ? "absolute inset-0 opacity-0 pointer-events-none -z-10"
                          : "h-full w-full"
                      }
                    />
                    {showWordBalloonLearningView ? (
                      <WordBalloonLearningView
                        currentSentence={currentAlternativeSentence}
                        baseLanguage={baseLanguage}
                        baseLanguageName={baseLanguageName}
                        targetLanguage={currentTtsPlayLang || targetLanguages[0] || "he"}
                        targetLanguageName={currentTtsPlayLangName || "Target"}
                        targetTranslation={currentAlternativeTranslation}
                        availableTargetLanguages={availableAlternativeTtsLanguages}
                        onSelectTargetLanguage={setSelectedAlternativeTtsLang}
                        activeRowIndex={active >= 0 ? active : rows.length > 0 ? 0 : -1}
                        totalRows={rows.length}
                        onPrevSentence={handlePrevSection}
                        onNextSentence={handleNextSection}
                        onReplaySentence={handleReplaySection}
                        onCloseLearningView={() => {
                          setShowWordBalloonLearningView(false);
                          try {
                            localStorage.setItem(
                              "subtitle_sync_word_balloon_learning_view",
                              "false",
                            );
                          } catch {
                            // ignore storage error
                          }
                        }}
                        onOpenCanvasGame={() => setShowCanvasBalloonGame(true)}
                        onOpenOpenRouterSettings={handleNavigateToOpenRouterSetup}
                        configuredRates={rates}
                        onSpeakText={handleSpeakTextFromAlternativeView}
                        onStopSpeaking={handleCancelAlternativeSpeech}
                        onLoadSampleSubtitles={handleLoadSampleSubtitlesForGame}
                        subtitleRows={rows}
                        debugMode={debugMode}
                        onListeningPlaybackStateChange={setListeningGamePlaybackState}
                        onRegisterListeningPlaybackControls={
                          handleRegisterListeningPlaybackControls
                        }
                      />
                    ) : useAlternativePlayerView ? (
                      <AlternativeVideoPlayerView
                        currentSentence={currentAlternativeSentence}
                        baseLanguage={baseLanguage}
                        baseLanguageName={baseLanguageName}
                        targetTtsLang={currentTtsPlayLang}
                        targetTtsLangName={currentTtsPlayLangName}
                        targetTranslation={currentAlternativeTranslation}
                        availableTtsLanguages={availableAlternativeTtsLanguages}
                        onSelectTtsLang={setSelectedAlternativeTtsLang}
                        speechProgress={speechProgress}
                        isSpeaking={Boolean(speakingLang)}
                        speakingLang={speakingLang}
                        speakingRow={speakingRow}
                        activeRowIndex={active}
                        totalRows={rows.length}
                        currentTimeSec={playbackCurrentTime}
                        durationSec={playbackDuration}
                        rowStartMs={active >= 0 && rows[active] ? rows[active].start : 0}
                        rowEndMs={active >= 0 && rows[active] ? rows[active].end : 0}
                        isVideoPlaying={isVideoPlaying}
                        onTogglePlay={handleTogglePlay}
                        onPrevSentence={handlePrevSection}
                        onNextSentence={handleNextSection}
                        onReplaySentence={handleReplaySection}
                        onCloseAlternativeView={() => setUseAlternativePlayerView(false)}
                        onSpeakText={handleSpeakTextFromAlternativeView}
                      />
                    ) : (
                      <>
                        <div
                          data-testid="video-overlay-play-pause-container"
                          className={`absolute inset-0 z-40 flex items-center justify-center transition-opacity duration-200 pointer-events-none ${
                            !isVideoPlaying || isPlayerHovered || Boolean(speakingLang)
                              ? "opacity-100"
                              : "opacity-0"
                          }`}
                        >
                          <button
                            type="button"
                            data-testid="video-overlay-play-pause-btn"
                            aria-label={
                              isVideoPlaying || Boolean(speakingLang)
                                ? "Pause playback"
                                : "Play video"
                            }
                            title={
                              isVideoPlaying || Boolean(speakingLang)
                                ? "Pause playback"
                                : "Play video"
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTogglePlay();
                            }}
                            className="pointer-events-auto flex items-center justify-center h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-black/65 hover:bg-black/85 text-white shadow-2xl backdrop-blur-sm border-2 border-white/30 transition-transform active:scale-95 hover:scale-105"
                          >
                            {isVideoPlaying || Boolean(speakingLang) ? (
                              <Pause className="h-8 w-8 sm:h-10 sm:w-10 fill-current" />
                            ) : (
                              <Play className="h-8 w-8 sm:h-10 sm:w-10 fill-current ml-1" />
                            )}
                          </button>
                        </div>
                        {showVideoSubtitles && (
                          <div
                            className="pointer-events-none absolute inset-x-3 top-3 z-50 text-center"
                            aria-live="polite"
                            data-testid="beginner-active-video-subtitle"
                          >
                            <span
                              className="mb-1 inline-block rounded-full bg-foreground/90 px-2.5 py-1 font-semibold text-background shadow-lg"
                              style={{ fontSize: `calc(0.75rem * ${videoSubtitleRatio})` }}
                            >
                              {(() => {
                                const languageCode =
                                  speakingLang && speakingRow >= 0 ? speakingLang : baseLanguage;
                                const normalizedCode = languageCode === "iw" ? "he" : languageCode;
                                return (
                                  LANGS.find((language) => language.code === normalizedCode)
                                    ?.name ?? normalizedCode.toUpperCase()
                                );
                              })()}
                            </span>
                            <p
                              className="inline-block max-w-[92%] rounded-md bg-foreground/90 px-3 py-2 font-medium text-background shadow-lg"
                              style={{ fontSize: `calc(1rem * ${videoSubtitleRatio})` }}
                              dir={speakingLang && RTL.has(speakingLang) ? "rtl" : "ltr"}
                            >
                              {speakingLang && speakingRow >= 0 ? (
                                <HighlightedSubtitle
                                  text={rows[speakingRow]?.texts?.[speakingLang] ?? ""}
                                  progress={
                                    speechProgress?.row === speakingRow &&
                                    doesSpeechProgressMatchLang(speechProgress.lang, speakingLang)
                                      ? speechProgress
                                      : null
                                  }
                                />
                              ) : active >= 0 && rows[active] ? (
                                (rows[active]?.texts?.[baseLanguage] ??
                                Object.values(rows[active]?.texts || {})[0] ??
                                "")
                              ) : (
                                <span className="text-xs opacity-75">Subtitles active</span>
                              )}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                }
                playbackControlsSlot={
                  showWordBalloonLearningView ? null : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <SwitchableDefaultSubtitlesBar
                          videoId={videoId}
                          defaultLanguages={defaultSubtitleLanguages}
                          activeLanguage={baseLanguage}
                          motherTongueLanguage={motherTongueLanguage || baseLanguage}
                          onSelectLanguage={handleSelectDefaultSubtitle}
                          onResetToKingOfComma={handleResetToKingOfComma}
                          tracks={tracks}
                          detectedTracks={detectedPlaygroundTracks}
                          availableCaptionTracks={videoMetadata?.availableCaptionTracks}
                          defaultApiLang={videoMetadata?.defaultSubtitleLang}
                          observedUrl={observedUrl}
                          youtubeTranslatedLanguages={youtubeTranslatedLanguages}
                          networkRequests={timedTextNetworkRequests}
                          activeApiTrackId={activeApiTrackId}
                          onSwitchApiTrack={handleSwitchYouTubeApiTrack}
                          onRefreshApiTracks={handleRefreshYouTubeApiTracks}
                          isRefreshingApiTracks={isRefreshingApiTracks}
                          switchingApiTrackId={switchingApiTrackId}
                          className="flex-1 min-w-0 w-full sm:min-w-[260px]"
                        />
                        <LanguageRatioCompositionSelector
                          activeCompositionId={activeRatioCompositionId}
                          onSelectComposition={handleSelectRatioComposition}
                          onSaveProfile={handleSaveComposition}
                          onUpdateProfile={handleUpdateRatioComposition}
                          onDuplicateProfile={handleDuplicateRatioComposition}
                          onDeleteProfile={handleDeleteRatioComposition}
                          compositions={storedCompositions}
                        />
                      </div>
                      <div className="mb-1.5">
                        <ExperimentalAutomateSubtitlesBar
                          activeLanguage={experimentalSubtitleLang}
                          availableLanguages={tracks ? Object.keys(tracks) : []}
                          onSwitchSubtitleLanguage={handleExperimentalSwitchSubtitleLanguage}
                        />
                      </div>
                      <VideoPlaybackControls
                        isPlaying={isVideoPlaying}
                        currentTimeSec={playbackCurrentTime}
                        durationSec={playbackDuration}
                        playbackRate={playbackRate}
                        activeSectionIndex={active}
                        totalSections={rows.length}
                        isPausedForSpeech={Boolean(speakingLang)}
                        speakingLangName={
                          speakingLang
                            ? (LANGS.find((l) => l.code === speakingLang)?.name ??
                              speakingLang.toUpperCase())
                            : undefined
                        }
                        pauseReason={pauseReason}
                        onTogglePlay={handleTogglePlay}
                        onSeek={handleSeek}
                        onRewind={handleRewind}
                        onFastForward={handleFastForward}
                        onPrevSection={handlePrevSection}
                        onNextSection={handleNextSection}
                        onReplaySection={handleReplaySection}
                        onStop={handleStop}
                        onRateChange={handleRateChange}
                        globalSpeed={rates[baseLanguage || "en"] ?? 1.0}
                        onChangeAllSpeed={handleChangeAllSpeed}
                      />
                      <div className="pt-2">
                        <TtsFallbackOrderSwitch
                          currentOrder={ttsFallbackOrderState}
                          onOrderChange={(newOrder) => {
                            setTtsFallbackOrderState(newOrder);
                            setTtsFallbackOrder(newOrder);
                          }}
                          onNavigateToSetup={handleNavigateToTtsSetup}
                          tts3TokenConfigured={Boolean(openRouterKeyInput || getSpeakApiToken())}
                          tts3Provider={lovableTtsProviderState}
                        />
                      </div>
                      {!isVideoPlaying && pauseReason && (
                        <div
                          data-testid="video-pause-reason-banner"
                          className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 mt-1"
                        >
                          <Info className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="font-semibold">Pause explanation:</span>
                          <span className="truncate">{pauseReason}</span>
                        </div>
                      )}
                    </div>
                  )
                }
                webDemoUrlsSlot={
                  showQuickLoader && !isAndroid ? (
                    <div className="space-y-2">
                      <WebDemoUrlsInput
                        currentVideoId={videoId}
                        observedUrl={observedUrl}
                        onLoadVideoAndSubtitles={handleWebDemoLoadVideoAndSubtitles}
                        className="max-w-2xl mx-auto block"
                      />
                    </div>
                  ) : undefined
                }
                favoriteLanguageCatalog={SUPPORTED_LANGUAGES_CATALOG}
                favoriteLanguages={favoriteLanguages}
                baseLanguage={baseLanguage}
                selectedTargetLanguages={targetLanguages}
                onTargetLanguagesChange={handleTargetLanguagesChange}
                onTtsSpeedChange={(newSpeed) => {
                  setRates((prev) => {
                    const updated = { ...prev };
                    Object.keys(updated).forEach((k) => {
                      updated[k] = newSpeed;
                    });
                    return updated;
                  });
                }}
                onTtsVoiceChange={(voiceURI) => {
                  if (baseLanguage) {
                    setVoiceSelections((prev) => ({ ...prev, [baseLanguage]: voiceURI }));
                  }
                }}
                onSubtitlesRatioChange={(ratio) => {
                  setVideoSubtitleRatio(ratio);
                }}
                onFavoriteLanguagesChange={(newFavs) => {
                  handleUpdateFavoriteLanguages(newFavs);
                }}
                onApplyFavoritesToVideo={handleResetVideoToFavorites}
                onSaveCurrentSelectionAsFavorites={handleSaveCurrentAsFavorites}
                onBaseLangChange={(lang) => {
                  handleSelectDefaultSubtitle(lang);
                  if (!spoken.includes(lang)) {
                    setSpoken((prev) => [...prev, lang]);
                  }
                }}
                onOpenBackupModal={() => setIsSettingsBackupModalOpen(true)}
                ttsServiceControlsSlot={
                  <BeginnerTtsServiceControl
                    service={
                      useAlternativeTtsState && alternativeTtsModeState === "always"
                        ? "google"
                        : "native"
                    }
                    onServiceChange={(service: BeginnerTtsService) => {
                      if (service === "google") {
                        setAlternativeTtsEngineState("lovable");
                        setAlternativeTtsEngine("lovable");
                        setAlternativeTtsModeState("always");
                        setAlternativeTtsMode("always");
                        setLovableTtsProvider("google");
                        setLovableTtsProviderState("google");
                        setUseAlternativeTtsState(true);
                        setUseAlternativeTts(true);
                        return;
                      }
                      setUseAlternativeTtsState(false);
                      setUseAlternativeTts(false);
                    }}
                  />
                }
                perLanguageTtsSettingsSlot={
                  <PerLanguageTtsPreferences
                    languages={orderedLangs.filter(
                      (lang) => favoriteLanguages.includes(lang.code) || spoken.includes(lang.code),
                    )}
                    voices={voices}
                    ratios={ttsRatios}
                    rates={rates}
                    languageOrders={ttsLanguageOrders}
                    defaultOrder={sectionOrder}
                    voiceSelections={voiceSelections}
                    primaryLang={primaryTtsLang}
                    blacklist={ttsBlacklist}
                    onToggleBlacklist={handleToggleTtsBlacklist}
                    onPrimaryLangChange={handlePrimaryTtsLangChange}
                    onRatioChange={(languageCode, ratio) => {
                      setTtsRatios((current) => ({ ...current, [languageCode]: ratio }));
                      saveTtsRatioPreference(languageCode, ratio);
                      if (videoId) {
                        saveVideoSettings(videoId, { ttsRatios: { [languageCode]: ratio } });
                      }
                    }}
                    onRateChange={(languageCode, rate) => {
                      recordUserInteraction(Date.now());
                      setRates((current) => ({ ...current, [languageCode]: rate }));
                      saveTtsRatePreference(languageCode, rate);
                      if (videoId) {
                        saveVideoSettings(videoId, { ttsRates: { [languageCode]: rate } });
                      }
                    }}
                    onVoiceChange={(languageCode, voiceURI) => {
                      setVoiceSelections((current) => {
                        const next = { ...current, [languageCode]: voiceURI };
                        try {
                          localStorage.setItem("yt_tts_voice_selections_v1", JSON.stringify(next));
                        } catch {
                          // ignore storage errors
                        }
                        return next;
                      });
                    }}
                    onOrderChange={handleTtsLanguageOrderChange}
                    onDefaultOrderChange={handleSectionOrderChange}
                    onMoveLanguage={moveLanguage}
                    subtitlesBaseLang={baseLanguage}
                    subtitlesBaseLangName={baseLanguageName}
                    wordTranslationLanguage={wordTranslationLang}
                    onWordTranslationLanguageChange={handleSetWordTranslationLang}
                  />
                }
                onSwitchToAdvanced={() => handleWorkflowModeChange("expert")}
                profileSelectorSlot={
                  <LanguageRatioCompositionSelector
                    activeCompositionId={activeRatioCompositionId}
                    onSelectComposition={handleSelectRatioComposition}
                    onSaveProfile={handleSaveComposition}
                    onUpdateProfile={handleUpdateRatioComposition}
                    onDuplicateProfile={handleDuplicateRatioComposition}
                    onDeleteProfile={handleDeleteRatioComposition}
                    compositions={storedCompositions}
                  />
                }
                activeProfileName={
                  storedCompositions.find((c) => c.id === activeRatioCompositionId)?.name ||
                  "Standard (Even)"
                }
                charsRemovalSlot={
                  <BeginnerCharsRemovalAccordion>
                    {specialCharactersRemovalPanel}
                  </BeginnerCharsRemovalAccordion>
                }
                criticalCaptionsAlertSlot={
                  criticalCaptionsAlertEnabled ? (
                    <CriticalCaptionsAlert
                      videoId={videoId}
                      hasSubtitles={hasAnySubtitles}
                      isVideoPlaying={isVideoPlaying}
                      onRecheck={handleRecheckCaptions}
                      onOpenManualUrlModal={() => setUrlModalLang(baseLanguage || "en")}
                    />
                  ) : null
                }
                subtitlesTableSlot={
                  <SubtitlesTablePanel
                    isAndroid={isAndroid}
                    rows={rows}
                    displayedRows={displayedRows}
                    cols={cols}
                    baseLanguage={baseLanguage}
                    subtitlesLimit={subtitlesLimit}
                    setSubtitlesLimit={setSubtitlesLimit}
                    subtitlesPage={subtitlesPage}
                    setSubtitlesPage={setSubtitlesPage}
                    active={active}
                    speakingRow={speakingRow}
                    allFavoritesAligned={allFavoritesAligned}
                    targetLanguages={targetLanguages}
                    speechProgress={speechProgress}
                    tracks={tracks}
                    onSeek={seek}
                    onSelectBaseLanguage={handleSelectDefaultSubtitle}
                    spokenLangs={spoken}
                    ttsRatios={ttsRatios}
                    primaryTtsLang={primaryTtsLang}
                    hasCachedAi={hasCachedAi}
                    onLoadCachedAiSubtitles={handleLoadCachedAiFromViewer}
                    parserConfig={simpleParserConfig}
                    onParserConfigChange={handleSimpleParserConfigChange}
                    onScrollToActivePosition={handleScrollToActivePosition}
                    onSpeakCue={handleSpeakCue}
                    blacklist={ttsBlacklist}
                    onTablePlay={handlePlayVideo}
                    tableDisplayMode={tableDisplayMode}
                    onTableDisplayModeChange={handleTableDisplayModeChange}
                    criteriaMatchAction={criteriaMatchAction}
                    onCriteriaMatchActionChange={handleCriteriaMatchActionChange}
                    languageMaxWords={languageMaxWords}
                    onLanguageMaxWordsChange={handleLanguageMaxWordsChange}
                    languageSkipIncomplete={languageSkipIncomplete}
                    onLanguageSkipIncompleteChange={handleLanguageSkipIncompleteChange}
                    onResetAllLanguageCriteria={handleResetAllLanguageCriteria}
                  />
                }
                historyStageSlot={
                  debugMode ? (
                    <TtsPlayHistoryPanel
                      currentVideoId={videoId}
                      onReplayEntry={handleReplayHistoryEntry}
                      onNavigateToVideo={handleNavigateToHistoryVideo}
                    />
                  ) : undefined
                }
                disableScrolling={disableScrolling}
                onDisableScrollingChange={onDisableScrollingChange}
                disableAutoFocus={disableAutoFocus}
                onDisableAutoFocusChange={onDisableAutoFocusChange}
                ttsBlacklist={ttsBlacklist}
                onToggleTtsBlacklist={handleToggleTtsBlacklist}
              />
            </div>
          ) : (
            <>
              {activeTopTab === "playground" && (
                <VideoPlayground
                  videoId={videoId}
                  onVideoIdChange={(newId) => {
                    if (newId !== videoId) {
                      setTracks(null);
                      setObservedUrl("");
                      setDefaultCaptionsLoaded(false);
                      setActive(-1);
                      setSpeakingLang(null);
                      setSpeakingRow(-1);
                      setSpeechProgress(null);
                      cancelSpeech();
                    }
                    setVideoId(newId);
                    setVideoInput(newId);
                  }}
                  detectedTracks={detectedPlaygroundTracks}
                  onImportTrack={handleImportTrackFromPlayground}
                  existingTrackLanguages={Object.keys(tracks || {})}
                  defaultLanguages={defaultSubtitleLanguages}
                  activeLanguage={baseLanguage}
                  onSelectDefaultLanguage={handleSelectDefaultSubtitle}
                  onSwitchToViewerTab={() => setActiveTopTab("viewer")}
                  onSwitchToViewerAtTime={handleSwitchToViewerAtTime}
                  isAndroid={isAndroid}
                  observedUrl={observedUrl}
                  availableCaptionTracks={videoMetadata?.availableCaptionTracks}
                  defaultApiLang={videoMetadata?.defaultSubtitleLang}
                  youtubeTranslatedLanguages={youtubeTranslatedLanguages}
                  networkRequests={timedTextNetworkRequests}
                  activeApiTrackId={activeApiTrackId}
                  onSwitchApiTrack={handleSwitchYouTubeApiTrack}
                  onRefreshApiTracks={handleRefreshYouTubeApiTracks}
                  isRefreshingApiTracks={isRefreshingApiTracks}
                  switchingApiTrackId={switchingApiTrackId}
                />
              )}
              {activeTopTab === "ai-punctuation" && (
                <AiSubtitlePunctuationTab
                  rawJson3={tracks && baseLanguage ? tracks[baseLanguage] : null}
                  baseLanguage={baseLanguage || "en"}
                  onApplyPunctuatedTrack={handleApplyPunctuatedBaseTrack}
                  onSwitchToViewer={() => setActiveTopTab("viewer")}
                  videoId={videoId}
                  isSolelyPunctuationActive={
                    selectedCriteria.length === 1 && selectedCriteria[0] === "sentence"
                  }
                  onRevertCriteria={() => setSelectedCriteria(DEFAULT_PARSER_CRITERIA)}
                />
              )}
              <div
                className={
                  activeTopTab === "viewer"
                    ? "contents"
                    : "fixed -left-[9999px] top-0 w-[640px] h-[360px] opacity-0 invisible pointer-events-none overflow-hidden"
                }
                aria-hidden={activeTopTab !== "viewer"}
                data-viewer-background-kept={activeTopTab !== "viewer" ? "true" : "false"}
              >
                {showQuickLoader && (
                  <div
                    id="quick-loader-container"
                    data-testid="quick-loader-container"
                    className="px-4 pt-4 md:px-6 md:pt-6"
                  >
                    {!isAndroid ? (
                      <WebDemoUrlsInput
                        currentVideoId={videoId}
                        observedUrl={observedUrl}
                        onLoadVideoAndSubtitles={handleWebDemoLoadVideoAndSubtitles}
                        className="max-w-2xl mx-auto block"
                      />
                    ) : (
                      <form
                        id="youtube-url-form"
                        className="flex items-center gap-2 max-w-2xl mx-auto rounded-xl border border-border bg-card p-2 shadow-sm"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const id = parseVideoId(videoInput);
                          if (id) {
                            if (id !== videoId) {
                              setTracks(null);
                              setShown([]);
                              setTargetLanguages([]);
                              setSpoken([]);
                              setObservedUrl("");
                              setDefaultCaptionsLoaded(false);
                              setActive(-1);
                              setSpeakingLang(null);
                              setSpeakingRow(-1);
                              setSpeechProgress(null);
                              cancelSpeech();
                              resetTtsPlaybackProgress();
                              setSubtitlesPage(1);
                              setOnDemandTranslations({});
                              setDetectedPlaygroundTracks({});
                              setCurrentAccordionStage(1);
                              if (typeof window !== "undefined") {
                                const currentSearch = new URLSearchParams(window.location.search);
                                if (currentSearch.get("v") !== id) {
                                  currentSearch.set("v", id);
                                  window.history.pushState(
                                    { videoId: id },
                                    "",
                                    `${window.location.pathname}?${currentSearch.toString()}${window.location.hash}`,
                                  );
                                }
                              }
                              setVideoId(id);
                            }
                          } else {
                            setCaptionStatus("Enter a valid YouTube link or video ID.");
                          }
                        }}
                      >
                        <input
                          id="youtube-url-input"
                          data-testid="youtube-url-input"
                          aria-label="YouTube video URL or ID"
                          value={videoInput}
                          onChange={(event) => setVideoInput(event.target.value)}
                          placeholder="Paste YouTube video link (e.g. https://www.youtube.com/watch?v=vBURridJXZ0)"
                          className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm"
                        />
                        <Button
                          id="play-video-button"
                          data-testid="play-video-button"
                          type="submit"
                          size="sm"
                        >
                          Load video
                        </Button>
                      </form>
                    )}
                  </div>
                )}

                {criticalCaptionsAlertEnabled && (
                  <div className="px-4 md:px-6 pt-2">
                    <CriticalCaptionsAlert
                      videoId={videoId}
                      hasSubtitles={hasAnySubtitles}
                      isVideoPlaying={isVideoPlaying}
                      onRecheck={handleRecheckCaptions}
                      onOpenManualUrlModal={() => setUrlModalLang(baseLanguage || "en")}
                    />
                  </div>
                )}

                {/* Floating Red-Text Instruction: Appears in Stage 1 when no subtitles are detected after quiet grace window */}
                {currentAccordionStage === 1 &&
                  detectedSubtitleCount === 0 &&
                  !captionsAlertGraceActive && (
                    <aside
                      id="floating-no-captions-alert"
                      data-testid="floating-no-captions-alert"
                      role="status"
                      aria-live="polite"
                      className="fixed bottom-6 right-6 z-50 max-w-sm rounded-xl border-2 border-red-500 bg-red-950/95 p-4 text-red-200 shadow-2xl backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-bottom-4"
                    >
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5 animate-pulse" />
                        <div className="space-y-1">
                          <h4 className="font-bold text-red-100 text-xs tracking-wide uppercase">
                            Captions Required
                          </h4>
                          <p className="text-xs text-red-200 font-medium leading-relaxed">
                            No subtitles detected yet. Please play the video and turn on captions (
                            <span className="font-bold text-white underline underline-offset-2">
                              CC
                            </span>
                            ) or switch subtitle tracks in the player.
                          </p>
                        </div>
                      </div>
                    </aside>
                  )}

                {/* Accordion Stages Stepper & Stage 4 Settings Toggle */}
                <div className="px-4 md:px-6 pt-3">
                  <div
                    id="accordion-stages-stepper"
                    data-testid="accordion-stages-stepper"
                    className="flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl border border-border bg-card/75 backdrop-blur-sm shadow-sm"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-muted-foreground mr-1">
                        Stage:
                      </span>
                      <button
                        type="button"
                        id="stage-step-0"
                        data-testid="stage-step-0"
                        onClick={() => {
                          setShowOtherSettingsAccordions(false);
                          setCurrentAccordionStage(0);
                          setOpenPanels((prev) => ({ ...prev, fetchedSubtitles: true }));
                        }}
                        className={`${
                          currentAccordionStage === 0 ? "flex" : "hidden"
                        } px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 ${
                          currentAccordionStage === 0
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          0
                        </span>
                        <span>Fetched Subtitles</span>
                      </button>
                      <button
                        type="button"
                        id="stage-step-1"
                        data-testid="stage-step-1"
                        onClick={() => {
                          setShowOtherSettingsAccordions(false);
                          setCurrentAccordionStage(1);
                          setOpenPanels((prev) => ({ ...prev, languages: true }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          currentAccordionStage === 1
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          1
                        </span>
                        <span>Learning Goals</span>
                      </button>
                      <button
                        type="button"
                        id="stage-step-2"
                        data-testid="stage-step-2"
                        onClick={() => {
                          setShowOtherSettingsAccordions(false);
                          setCurrentAccordionStage(2);
                          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          currentAccordionStage === 2
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          2
                        </span>
                        <span>Subtitles Table</span>
                      </button>
                      <button
                        type="button"
                        id="stage-step-3"
                        data-testid="stage-step-3"
                        onClick={() => {
                          setShowOtherSettingsAccordions(false);
                          setShowWordBalloonLearningView(false);
                          try {
                            localStorage.setItem(
                              "subtitle_sync_word_balloon_learning_view",
                              "false",
                            );
                          } catch {
                            // ignore storage error
                          }
                          setCurrentAccordionStage(3);
                          setOpenPanels((prev) => ({ ...prev, player: true }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          currentAccordionStage === 3
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          3
                        </span>
                        <span>Video &amp; Playback</span>
                      </button>
                      <button
                        type="button"
                        id="stage-step-4"
                        data-testid="stage-step-4"
                        onClick={() => {
                          setCurrentAccordionStage(4);
                          setShowOtherSettingsAccordions(true);
                          setOpenPanels((prev) => ({ ...prev, playback: true, library: true }));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 ${
                          currentAccordionStage === 4
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          4
                        </span>
                        <span>Settings</span>
                      </button>
                      <button
                        type="button"
                        id="stage-step-learning"
                        data-testid="stage-step-learning"
                        onClick={() => {
                          pauseBothVideoAndTts();
                          setShowOtherSettingsAccordions(false);
                          setCurrentAccordionStage(5);
                          setShowWordBalloonLearningView(true);
                          setOpenPanels((prev) => ({ ...prev, player: true }));
                        }}
                        className={`flex px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 ${
                          currentAccordionStage === 5
                            ? "bg-primary text-primary-foreground shadow"
                            : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                          5
                        </span>
                        <span>Sentence &amp; Word Game</span>
                      </button>
                      {debugMode && (
                        <button
                          type="button"
                          id="stage-step-history"
                          data-testid="stage-step-history"
                          onClick={() => {
                            setShowOtherSettingsAccordions(false);
                            setShowWordBalloonLearningView(false);
                            setCurrentAccordionStage(6);
                          }}
                          className={`flex px-3 py-1.5 rounded-lg text-xs font-medium transition-colors items-center gap-1.5 ${
                            currentAccordionStage === 6
                              ? "bg-primary text-primary-foreground shadow"
                              : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <span className="h-4 w-4 rounded-full bg-background/20 flex items-center justify-center text-[10px] font-bold">
                            6
                          </span>
                          <span>History</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid items-start gap-4 p-4 md:p-6 lg:grid-cols-2">
                  {(panelOrder as string[] as PanelId[])
                    .filter((panelId: PanelId) => {
                      // Special Characters Removal and Parser are now nested directly under Settings (playback)
                      if (panelId === "chars" + "Removal" || panelId === "par" + "ser")
                        return false;

                      // Keep the player panel mounted across all other stages so changing tabs never stops or destroys the video player
                      if (currentAccordionStage !== 3 && panelId === "player") {
                        return true;
                      }

                      // Stage 4: Settings should appear ONLY on its own stage
                      if (currentAccordionStage === 4) {
                        return panelId === "playback" || panelId === "library";
                      }

                      // On Stages 0, 1, 2, 3, 5: Settings never appears
                      if (panelId === "playback" || panelId === "library") {
                        return false;
                      }

                      // Strict stage isolation: each main stage's component appears ONLY on its stage
                      if (currentAccordionStage === 0) {
                        return panelId === "fetchedSubtitles";
                      }
                      if (currentAccordionStage === 1) {
                        return panelId === "languages";
                      }
                      if (currentAccordionStage === 2) {
                        return panelId === "subtitles";
                      }
                      if (currentAccordionStage === 3) {
                        return panelId === "player";
                      }
                      return false;
                    })
                    .map((panelId: PanelId, panelIndex) => {
                      const panel = PANELS.find((candidate) => candidate.id === panelId);
                      if (!panel) return null;
                      const isPlayerHiddenForStage =
                        panelId === "player" &&
                        currentAccordionStage !== 3 &&
                        currentAccordionStage !== 5;
                      const panelTitle =
                        panelId === "player" &&
                        (currentAccordionStage === 5 || showWordBalloonLearningView)
                          ? "Sentence & Word Game"
                          : panelId === "languages" &&
                              (currentAccordionStage === 1 || currentAccordionStage === 2)
                            ? "Learning goals"
                            : panel.title;
                      return (
                        <div
                          key={panelId}
                          className={
                            isPlayerHiddenForStage
                              ? "fixed -left-[9999px] top-0 w-[480px] h-[270px] opacity-0 invisible pointer-events-none overflow-hidden"
                              : "contents"
                          }
                          aria-hidden={isPlayerHiddenForStage || undefined}
                          data-player-stage-hidden={isPlayerHiddenForStage ? "true" : undefined}
                        >
                          <AccordionSection
                            id={panelId}
                            title={panelTitle}
                            videoId={videoId}
                            open={openPanels[panelId] ?? true}
                            onOpenChange={(open) =>
                              setOpenPanels((current) => ({ ...current, [panelId]: open }))
                            }
                            onMoveUp={() => movePanel(panelId, -1)}
                            onMoveDown={() => movePanel(panelId, 1)}
                            canMoveUp={panelIndex > 0}
                            canMoveDown={panelIndex < panelOrder.length - 1}
                            wide={panelId === "subtitles" && subtitlesPanelWide}
                            onToggleWide={
                              panelId === "subtitles"
                                ? () => setSubtitlesPanelWide((wide) => !wide)
                                : undefined
                            }
                            autoTimeout={panelId === "library" ? videoLibraryTimeoutEnabled : false}
                          >
                            {panelId === "fetchedSubtitles" && (
                              <FetchedSubtitlesStagePanel
                                videoId={videoId}
                                videoInput={videoInput}
                                onVideoInputChange={setVideoInput}
                                onSubmitVideoUrl={(url) => {
                                  const parsed = parseVideoId(url);
                                  const newId = parsed || url.trim();
                                  handleSelectLibraryVideo(newId, url);
                                }}
                                observedUrl={observedUrl}
                                onObservedUrlChange={setObservedUrl}
                                tracks={tracks}
                                onTracksChange={(newTracks) => setTracks(newTracks)}
                                baseLanguage={baseLanguage}
                                onSelectBaseLanguage={handleSelectDefaultSubtitle}
                                defaultLanguages={defaultSubtitleLanguages}
                                isAndroid={isAndroid}
                                onLoadSampleSubtitles={() => {
                                  const validEntries = Object.entries(JSON3_RAW_MAP)
                                    .map(([code, raw]) => {
                                      const j = parseJson3(raw);
                                      return j ? ([code, j] as const) : null;
                                    })
                                    .filter((entry): entry is [string, Json3] => entry !== null);
                                  setTracks(Object.fromEntries(validEntries));
                                  setObservedUrl(
                                    "https://www.youtube.com/api/timedtext?v=L2Ryrr6txwA&lang=en&fmt=json3",
                                  );
                                }}
                                onProceedToStage={(stage) => {
                                  setShowOtherSettingsAccordions(false);
                                  setCurrentAccordionStage(stage as 0 | 1 | 2 | 3);
                                  if (stage === 0) {
                                    setOpenPanels((prev) => ({ ...prev, fetchedSubtitles: true }));
                                  }
                                  if (stage === 1) {
                                    setOpenPanels((prev) => ({ ...prev, languages: true }));
                                  }
                                  if (stage === 2) {
                                    setOpenPanels((prev) => ({ ...prev, subtitles: true }));
                                  }
                                  if (stage === 3) {
                                    setShowWordBalloonLearningView(false);
                                    try {
                                      localStorage.setItem(
                                        "subtitle_sync_word_balloon_learning_view",
                                        "false",
                                      );
                                    } catch {
                                      // ignore storage error
                                    }
                                    setOpenPanels((prev) => ({
                                      ...prev,
                                      player: true,
                                    }));
                                  }
                                }}
                                innerParserQuarantined={true}
                              />
                            )}
                            {panelId === "player" && (
                              <div>
                                {(showWordBalloonLearningView || currentAccordionStage === 5) && (
                                  <div className="p-3 sm:p-5">
                                    <WordBalloonLearningView
                                      currentSentence={currentAlternativeSentence}
                                      baseLanguage={baseLanguage}
                                      baseLanguageName={baseLanguageName}
                                      targetLanguage={
                                        currentTtsPlayLang || targetLanguages[0] || "he"
                                      }
                                      targetLanguageName={currentTtsPlayLangName || "Target"}
                                      targetTranslation={currentAlternativeTranslation}
                                      availableTargetLanguages={availableAlternativeTtsLanguages}
                                      onSelectTargetLanguage={setSelectedAlternativeTtsLang}
                                      activeRowIndex={
                                        active >= 0 ? active : rows.length > 0 ? 0 : -1
                                      }
                                      totalRows={rows.length}
                                      onPrevSentence={handlePrevSection}
                                      onNextSentence={handleNextSection}
                                      onReplaySentence={handleReplaySection}
                                      onCloseLearningView={() => {
                                        setShowWordBalloonLearningView(false);
                                        try {
                                          localStorage.setItem(
                                            "subtitle_sync_word_balloon_learning_view",
                                            "false",
                                          );
                                        } catch {
                                          // ignore storage error
                                        }
                                        setOpenPanels((prev) => ({ ...prev, player: true }));
                                        if (currentAccordionStage === 5) {
                                          setCurrentAccordionStage(3);
                                        }
                                      }}
                                      onOpenCanvasGame={() => setShowCanvasBalloonGame(true)}
                                      onOpenOpenRouterSettings={handleNavigateToOpenRouterSetup}
                                      configuredRates={rates}
                                      onSpeakText={handleSpeakTextFromAlternativeView}
                                      onStopSpeaking={handleCancelAlternativeSpeech}
                                      onLoadSampleSubtitles={handleLoadSampleSubtitlesForGame}
                                      subtitleRows={rows}
                                      debugMode={debugMode}
                                      onListeningPlaybackStateChange={setListeningGamePlaybackState}
                                      onRegisterListeningPlaybackControls={
                                        handleRegisterListeningPlaybackControls
                                      }
                                    />
                                  </div>
                                )}
                                <div
                                  className={
                                    showWordBalloonLearningView || currentAccordionStage === 5
                                      ? "fixed -left-[9999px] top-0 w-[480px] h-[270px] opacity-0 invisible pointer-events-none overflow-hidden"
                                      : ""
                                  }
                                  aria-hidden={
                                    showWordBalloonLearningView ||
                                    currentAccordionStage === 5 ||
                                    undefined
                                  }
                                >
                                  {isAndroid && (
                                    <form
                                      className="flex flex-wrap gap-2 p-3"
                                      onSubmit={(event) => {
                                        event.preventDefault();
                                        const id = parseVideoId(videoInput);
                                        if (id) {
                                          if (id !== videoId) {
                                            setTracks(null);
                                            setObservedUrl("");
                                            setDefaultCaptionsLoaded(false);
                                            setActive(-1);
                                            setSpeakingLang(null);
                                            setSpeakingRow(-1);
                                            setSpeechProgress(null);
                                            cancelSpeech();
                                            setCurrentAccordionStage(1);
                                            if (typeof window !== "undefined") {
                                              const currentSearch = new URLSearchParams(
                                                window.location.search,
                                              );
                                              if (currentSearch.get("v") !== id) {
                                                currentSearch.set("v", id);
                                                window.history.pushState(
                                                  { videoId: id },
                                                  "",
                                                  `${window.location.pathname}?${currentSearch.toString()}${window.location.hash}`,
                                                );
                                              }
                                            }
                                          }
                                          setVideoId(id);
                                        } else {
                                          setCaptionStatus(
                                            "Enter a valid YouTube link or video ID.",
                                          );
                                        }
                                      }}
                                    >
                                      <input
                                        aria-label="YouTube video URL or ID"
                                        value={videoInput}
                                        onChange={(event) => setVideoInput(event.target.value)}
                                        placeholder="YouTube link or video ID"
                                        className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1"
                                      />
                                      <Button type="submit">Load video</Button>
                                    </form>
                                  )}
                                  <div
                                    id="video-player-fullscreen-container"
                                    data-testid="video-player-fullscreen-container"
                                    className="relative w-full overflow-hidden [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:justify-center [&:fullscreen]:bg-black"
                                  >
                                    <VideoInstancesSwiper
                                      instances={videoInstances}
                                      activeIndex={activeSwiperIndex}
                                      onActiveIndexChange={setActiveSwiperIndex}
                                      activePlayingId={
                                        speakingLang && audioTrackMode
                                          ? `lang_${speakingLang}`
                                          : "primary"
                                      }
                                      videoId={videoId}
                                      renderPlayerContainer={(instance) => {
                                        if (instance.isPrimary) {
                                          return (
                                            <div
                                              className="relative h-full w-full group"
                                              onMouseEnter={() => setIsPlayerHovered(true)}
                                              onMouseLeave={() => setIsPlayerHovered(false)}
                                            >
                                              <div
                                                ref={handlePlayerRef}
                                                className={
                                                  useAlternativePlayerView
                                                    ? "absolute inset-0 opacity-0 pointer-events-none -z-10"
                                                    : "h-full w-full"
                                                }
                                              />
                                              {useAlternativePlayerView ? (
                                                <AlternativeVideoPlayerView
                                                  currentSentence={currentAlternativeSentence}
                                                  baseLanguage={baseLanguage}
                                                  baseLanguageName={baseLanguageName}
                                                  targetTtsLang={currentTtsPlayLang}
                                                  targetTtsLangName={currentTtsPlayLangName}
                                                  targetTranslation={currentAlternativeTranslation}
                                                  availableTtsLanguages={
                                                    availableAlternativeTtsLanguages
                                                  }
                                                  onSelectTtsLang={setSelectedAlternativeTtsLang}
                                                  speechProgress={speechProgress}
                                                  isSpeaking={Boolean(speakingLang)}
                                                  speakingLang={speakingLang}
                                                  speakingRow={speakingRow}
                                                  activeRowIndex={active}
                                                  totalRows={rows.length}
                                                  currentTimeSec={playbackCurrentTime}
                                                  durationSec={playbackDuration}
                                                  rowStartMs={
                                                    active >= 0 && rows[active]
                                                      ? rows[active].start
                                                      : 0
                                                  }
                                                  rowEndMs={
                                                    active >= 0 && rows[active]
                                                      ? rows[active].end
                                                      : 0
                                                  }
                                                  isVideoPlaying={isVideoPlaying}
                                                  onTogglePlay={handleTogglePlay}
                                                  onPrevSentence={handlePrevSection}
                                                  onNextSentence={handleNextSection}
                                                  onReplaySentence={handleReplaySection}
                                                  onCloseAlternativeView={() =>
                                                    setUseAlternativePlayerView(false)
                                                  }
                                                  onSpeakText={handleSpeakTextFromAlternativeView}
                                                />
                                              ) : (
                                                <>
                                                  {/* Overlay Play/Pause Button over video (prominent on pause/stop and hover/tap) */}
                                                  <div
                                                    data-testid="video-overlay-play-pause-container"
                                                    className={`absolute inset-0 z-40 flex items-center justify-center transition-opacity duration-200 pointer-events-none ${
                                                      !isVideoPlaying ||
                                                      isPlayerHovered ||
                                                      Boolean(speakingLang)
                                                        ? "opacity-100"
                                                        : "opacity-0"
                                                    }`}
                                                  >
                                                    <button
                                                      type="button"
                                                      data-testid="video-overlay-play-pause-btn"
                                                      aria-label={
                                                        isVideoPlaying || Boolean(speakingLang)
                                                          ? "Pause playback"
                                                          : "Play video"
                                                      }
                                                      title={
                                                        isVideoPlaying || Boolean(speakingLang)
                                                          ? "Pause playback"
                                                          : "Play video"
                                                      }
                                                      onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleTogglePlay();
                                                      }}
                                                      className="pointer-events-auto flex items-center justify-center h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-black/65 hover:bg-black/85 text-white shadow-2xl backdrop-blur-sm border-2 border-white/30 transition-transform active:scale-95 hover:scale-105"
                                                    >
                                                      {isVideoPlaying || Boolean(speakingLang) ? (
                                                        <Pause className="h-8 w-8 sm:h-10 sm:w-10 fill-current" />
                                                      ) : (
                                                        <Play className="h-8 w-8 sm:h-10 sm:w-10 fill-current ml-1" />
                                                      )}
                                                    </button>
                                                  </div>
                                                  {showVideoSubtitles && (
                                                    <div
                                                      data-testid="active-subtitle-overlay"
                                                      className="pointer-events-none absolute inset-x-3 top-3 z-50 text-center"
                                                      aria-live="polite"
                                                    >
                                                      <span
                                                        data-testid="active-subtitle-language"
                                                        className="mb-1 inline-block rounded-full bg-foreground/90 px-2.5 py-1 font-semibold text-background shadow-lg"
                                                        style={{
                                                          fontSize: `calc(0.75rem * ${videoSubtitleRatio})`,
                                                        }}
                                                      >
                                                        {(() => {
                                                          const languageCode =
                                                            speakingLang && speakingRow >= 0
                                                              ? speakingLang
                                                              : baseLanguage;
                                                          const normalizedCode =
                                                            languageCode === "iw"
                                                              ? "he"
                                                              : languageCode;
                                                          return (
                                                            LANGS.find(
                                                              (language) =>
                                                                language.code === normalizedCode,
                                                            )?.name ?? normalizedCode.toUpperCase()
                                                          );
                                                        })()}
                                                      </span>
                                                      {speakingLang && speakingRow >= 0 && (
                                                        <div className="pointer-events-auto mb-1 flex justify-center">
                                                          <button
                                                            type="button"
                                                            data-testid="tts-source-badge"
                                                            title="Customize this voice (Stage 1 → Learning goals)"
                                                            onClick={() => {
                                                              setShowOtherSettingsAccordions(false);
                                                              setCurrentAccordionStage(1);
                                                              setOpenPanels((prev) => ({
                                                                ...prev,
                                                                languages: true,
                                                              }));
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-medium text-foreground shadow"
                                                          >
                                                            <Volume2 className="h-3 w-3" />
                                                            <span>
                                                              {useAlternativeTtsState &&
                                                              alternativeTtsModeState === "always"
                                                                ? "Alternative TTS"
                                                                : isAndroid
                                                                  ? "Android TTS"
                                                                  : "Browser TTS"}
                                                              {" · "}
                                                              {voices.find(
                                                                (v) =>
                                                                  v.voiceURI ===
                                                                  voiceSelections[speakingLang],
                                                              )?.name || "default voice"}
                                                              {" · "}
                                                              {(rates[speakingLang] ?? 1).toFixed(
                                                                1,
                                                              )}
                                                              x
                                                            </span>
                                                            <Settings2 className="h-3 w-3" />
                                                          </button>
                                                        </div>
                                                      )}
                                                      <p
                                                        id="active-subtitle-cue-text"
                                                        data-testid="active-subtitle-cue-text"
                                                        dir={
                                                          speakingLang && RTL.has(speakingLang)
                                                            ? "rtl"
                                                            : "ltr"
                                                        }
                                                        className="inline-block max-w-[92%] rounded-md bg-foreground/90 px-3 py-2 font-medium text-background shadow-lg"
                                                        style={{
                                                          fontSize: `calc(1rem * ${videoSubtitleRatio})`,
                                                        }}
                                                      >
                                                        {speakingLang && speakingRow >= 0 ? (
                                                          <HighlightedSubtitle
                                                            text={
                                                              rows[speakingRow]?.texts?.[
                                                                speakingLang
                                                              ] ?? ""
                                                            }
                                                            progress={
                                                              speechProgress?.row === speakingRow &&
                                                              doesSpeechProgressMatchLang(
                                                                speechProgress.lang,
                                                                speakingLang,
                                                              )
                                                                ? speechProgress
                                                                : null
                                                            }
                                                          />
                                                        ) : active >= 0 && rows[active] ? (
                                                          <span>
                                                            {baseLanguage &&
                                                            rows[active]?.texts?.[baseLanguage]
                                                              ? rows[active]?.texts?.[baseLanguage]
                                                              : Object.values(
                                                                  rows[active]?.texts || {},
                                                                )[0] || ""}
                                                          </span>
                                                        ) : (
                                                          <span className="text-xs opacity-75">
                                                            Subtitles active
                                                          </span>
                                                        )}
                                                      </p>
                                                    </div>
                                                  )}
                                                </>
                                              )}
                                            </div>
                                          );
                                        }
                                        return (
                                          <div
                                            ref={(el) => {
                                              if (el) {
                                                secondaryPlayerHosts.current.set(instance.id, el);
                                              } else {
                                                secondaryPlayerHosts.current.delete(instance.id);
                                              }
                                            }}
                                            className="h-full w-full"
                                          />
                                        );
                                      }}
                                    />
                                    {isVideoFullscreen && (
                                      <button
                                        type="button"
                                        data-testid="video-fullscreen-exit-overlay-btn"
                                        onClick={handleToggleFullscreen}
                                        className="fixed right-4 top-4 z-[60] inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/70 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-sm hover:bg-black/90 cursor-pointer"
                                        aria-label="Exit full screen"
                                      >
                                        <Minimize2 className="h-3.5 w-3.5" />
                                        <span>Exit</span>
                                      </button>
                                    )}
                                  </div>
                                  {/* Switchable List of Default Languages & Ratio Compositions Dropdown around Video Component */}
                                  <div className="p-2 border-t border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-2">
                                    <SwitchableDefaultSubtitlesBar
                                      videoId={videoId}
                                      defaultLanguages={defaultSubtitleLanguages}
                                      activeLanguage={baseLanguage}
                                      motherTongueLanguage={motherTongueLanguage || baseLanguage}
                                      onSelectLanguage={handleSelectDefaultSubtitle}
                                      onResetToKingOfComma={handleResetToKingOfComma}
                                      tracks={tracks}
                                      detectedTracks={detectedPlaygroundTracks}
                                      availableCaptionTracks={videoMetadata?.availableCaptionTracks}
                                      defaultApiLang={videoMetadata?.defaultSubtitleLang}
                                      observedUrl={observedUrl}
                                      youtubeTranslatedLanguages={youtubeTranslatedLanguages}
                                      networkRequests={timedTextNetworkRequests}
                                      activeApiTrackId={activeApiTrackId}
                                      onSwitchApiTrack={handleSwitchYouTubeApiTrack}
                                      onRefreshApiTracks={handleRefreshYouTubeApiTracks}
                                      isRefreshingApiTracks={isRefreshingApiTracks}
                                      switchingApiTrackId={switchingApiTrackId}
                                      className="flex-1 min-w-0 w-full sm:min-w-[260px]"
                                    />
                                    <LanguageRatioCompositionSelector
                                      activeCompositionId={activeRatioCompositionId}
                                      onSelectComposition={handleSelectRatioComposition}
                                      onSaveProfile={handleSaveComposition}
                                      onUpdateProfile={handleUpdateRatioComposition}
                                      onDuplicateProfile={handleDuplicateRatioComposition}
                                      onDeleteProfile={handleDeleteRatioComposition}
                                      compositions={storedCompositions}
                                    />
                                  </div>
                                  <div
                                    data-testid="video-display-controls"
                                    className="flex flex-wrap justify-start sm:justify-end gap-2 border-t border-border bg-card/80 px-3 py-2"
                                  >
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={isVideoFullscreen ? "default" : "outline"}
                                      aria-pressed={isVideoFullscreen}
                                      data-testid="video-fullscreen-toggle-btn"
                                      onClick={handleToggleFullscreen}
                                      className="h-7 gap-1.5 px-2.5 text-xs text-foreground"
                                      title={
                                        isVideoFullscreen
                                          ? "Exit full screen"
                                          : "Switch full screen"
                                      }
                                      aria-label={
                                        isVideoFullscreen
                                          ? "Exit full screen"
                                          : "Switch full screen"
                                      }
                                    >
                                      {isVideoFullscreen ? (
                                        <Minimize2 className="h-3.5 w-3.5" />
                                      ) : (
                                        <Maximize2 className="h-3.5 w-3.5" />
                                      )}
                                      <span>
                                        {isVideoFullscreen ? "Exit full screen" : "Full screen"}
                                      </span>
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={useAlternativePlayerView ? "default" : "outline"}
                                      aria-pressed={useAlternativePlayerView}
                                      data-testid="toggle-alternative-player-view-btn"
                                      onClick={handleToggleAlternativePlayerView}
                                      className="h-7 gap-1.5 px-2.5 text-xs border-indigo-500/40 text-indigo-600 dark:text-indigo-400"
                                      title="Switch between video player and alternative subtitle/translation view"
                                    >
                                      <Subtitles className="h-3.5 w-3.5" />
                                      {useAlternativePlayerView ? "Video view" : "Alternative view"}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={showWordBalloonLearningView ? "default" : "outline"}
                                      aria-pressed={showWordBalloonLearningView}
                                      data-testid="toggle-word-balloon-learning-btn"
                                      onClick={handleToggleWordBalloonLearningView}
                                      className="h-7 gap-1.5 px-2.5 text-xs border-indigo-500/40 text-indigo-600 dark:text-indigo-400"
                                      title="Switch between video player and interactive sentence & word learning game"
                                    >
                                      <Sparkles className="h-3.5 w-3.5" />
                                      {showWordBalloonLearningView
                                        ? "Video view"
                                        : "Sentence & Word Game"}
                                    </Button>
                                    {debugMode && (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant={showCanvasBalloonGame ? "default" : "outline"}
                                        aria-pressed={showCanvasBalloonGame}
                                        data-testid="launch-canvas-balloon-game-btn"
                                        data-control-category="experimental"
                                        onClick={() => {
                                          if (isVideoPlaying) {
                                            pauseBothVideoAndTts();
                                          }
                                          setShowCanvasBalloonGame((prev) => !prev);
                                        }}
                                        className="h-7 gap-1.5 px-2.5 text-xs border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20 font-semibold"
                                        title="[Experimental] Play interactive Canvas Balloon Game on full screen (without video)"
                                      >
                                        <Gamepad2 className="h-3.5 w-3.5" />
                                        <span>
                                          {showCanvasBalloonGame
                                            ? "Exit Game"
                                            : "Balloon Game (Exp)"}
                                        </span>
                                      </Button>
                                    )}
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={showVideoSubtitles ? "default" : "outline"}
                                      aria-pressed={showVideoSubtitles}
                                      data-testid="video-subtitles-overlay-toggle"
                                      onClick={handleToggleVideoSubtitles}
                                      className="h-7 gap-1.5 px-2.5 text-xs"
                                      title="Toggle spoken subtitles over the video"
                                    >
                                      <Subtitles className="h-3.5 w-3.5" />
                                      {showVideoSubtitles ? "Overlay on" : "Overlay off"}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant={allPunctuationEnabled ? "default" : "outline"}
                                      aria-pressed={allPunctuationEnabled}
                                      data-testid="video-check-all-punctuation-btn"
                                      onClick={handleCheckAllPunctuation}
                                      className="h-7 gap-1.5 px-2.5 text-xs"
                                      title="Check on all punctuation splitting options"
                                    >
                                      <CheckCheck className="h-3.5 w-3.5" />
                                      <span>All punctuation</span>
                                    </Button>
                                  </div>
                                  {/* Video metadata card (Client-side title & channel author) */}
                                  {videoMetadata && (
                                    <div
                                      data-testid="video-metadata-card"
                                      className="flex items-center justify-between gap-2.5 px-3 py-1.5 text-xs text-muted-foreground bg-muted/20 border-b border-border/40"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        {videoMetadata.thumbnailUrl && (
                                          <img
                                            src={videoMetadata.thumbnailUrl}
                                            alt={videoMetadata.title}
                                            className="h-7 w-12 rounded object-cover border border-border/50 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                                            onClick={() => setVideoMetadataModalOpen(true)}
                                            onError={(e) => {
                                              (e.currentTarget as HTMLImageElement).style.display =
                                                "none";
                                            }}
                                          />
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-1.5 truncate">
                                            <p
                                              data-testid="video-metadata-title"
                                              className="font-medium text-foreground truncate leading-tight cursor-pointer hover:underline"
                                              title={videoMetadata.title}
                                              onClick={() => setVideoMetadataModalOpen(true)}
                                            >
                                              {videoMetadata.title}
                                            </p>
                                            {videoMetadata.durationFormatted && (
                                              <span
                                                data-testid="video-metadata-duration-badge"
                                                className="text-[10px] bg-muted text-foreground px-1 py-0.5 rounded font-mono shrink-0"
                                              >
                                                {videoMetadata.durationFormatted}
                                              </span>
                                            )}
                                          </div>
                                          {videoMetadata.authorName && (
                                            <p
                                              data-testid="video-metadata-author"
                                              className="text-[11px] text-muted-foreground truncate"
                                            >
                                              {videoMetadata.authorUrl ? (
                                                <a
                                                  href={videoMetadata.authorUrl}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="hover:underline text-primary/90"
                                                >
                                                  {videoMetadata.authorName}
                                                </a>
                                              ) : (
                                                videoMetadata.authorName
                                              )}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        className="h-7 px-2 text-[11px] gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                                        onClick={() => setVideoMetadataModalOpen(true)}
                                        data-testid="open-video-metadata-modal-button"
                                        title="Inspect video description, duration, thumbnails, and caption tracks"
                                      >
                                        <Info className="w-3.5 h-3.5 text-primary" />
                                        <span className="hidden sm:inline">Details</span>
                                      </Button>
                                    </div>
                                  )}
                                  {/* Video playback buttons under the presented video */}
                                  <div className="p-3 pt-2">
                                    <VideoPlaybackControls
                                      isPlaying={isVideoPlaying}
                                      currentTimeSec={playbackCurrentTime}
                                      durationSec={playbackDuration}
                                      playbackRate={playbackRate}
                                      activeSectionIndex={active}
                                      totalSections={rows.length}
                                      isPausedForSpeech={Boolean(speakingLang)}
                                      speakingLangName={
                                        speakingLang
                                          ? (getLanguageMeta(speakingLang).name ?? speakingLang)
                                          : undefined
                                      }
                                      pauseReason={pauseReason}
                                      onTogglePlay={handleTogglePlay}
                                      onSeek={handleSeek}
                                      onRewind={handleRewind}
                                      onFastForward={handleFastForward}
                                      onPrevSection={handlePrevSection}
                                      onNextSection={handleNextSection}
                                      onReplaySection={handleReplaySection}
                                      onStop={handleStop}
                                      onRateChange={handleRateChange}
                                    />
                                    <div className="pt-2">
                                      <ExperimentalAutomateSubtitlesBar
                                        activeLanguage={experimentalSubtitleLang}
                                        availableLanguages={tracks ? Object.keys(tracks) : []}
                                        onSwitchSubtitleLanguage={
                                          handleExperimentalSwitchSubtitleLanguage
                                        }
                                      />
                                    </div>
                                    <div className="pt-2">
                                      <TtsFallbackOrderSwitch
                                        currentOrder={ttsFallbackOrderState}
                                        onOrderChange={(newOrder) => {
                                          setTtsFallbackOrderState(newOrder);
                                          setTtsFallbackOrder(newOrder);
                                        }}
                                        onNavigateToSetup={handleNavigateToTtsSetup}
                                        tts3TokenConfigured={Boolean(
                                          openRouterKeyInput || getSpeakApiToken(),
                                        )}
                                        tts3Provider={lovableTtsProviderState}
                                      />
                                    </div>
                                    <div className="pt-2">
                                      <BeginnerTtsServiceControl
                                        service={
                                          useAlternativeTtsState &&
                                          alternativeTtsModeState === "always"
                                            ? "google"
                                            : "native"
                                        }
                                        onServiceChange={(service: BeginnerTtsService) => {
                                          if (service === "google") {
                                            setAlternativeTtsEngineState("lovable");
                                            setAlternativeTtsEngine("lovable");
                                            setAlternativeTtsModeState("always");
                                            setAlternativeTtsMode("always");
                                            setLovableTtsProvider("google");
                                            setLovableTtsProviderState("google");
                                            setUseAlternativeTtsState(true);
                                            setUseAlternativeTts(true);
                                            return;
                                          }
                                          setUseAlternativeTtsState(false);
                                          setUseAlternativeTts(false);
                                        }}
                                      />
                                    </div>
                                    {!isVideoPlaying && pauseReason && (
                                      <div
                                        data-testid="video-pause-reason-banner"
                                        className="flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 mt-2"
                                      >
                                        <Info className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                        <span className="font-semibold">Pause explanation:</span>
                                        <span className="truncate">{pauseReason}</span>
                                      </div>
                                    )}
                                  </div>
                                  {isAndroid && (
                                    <p
                                      role="status"
                                      className="px-3 py-2 text-sm text-muted-foreground"
                                    >
                                      {captionStatus}
                                    </p>
                                  )}

                                  {/* Stage 1: Captions Detection Status & Actions */}
                                  {detectedSubtitleCount === 0 ? (
                                    <div
                                      id="video-accordion-red-instruction"
                                      data-testid="video-accordion-red-instruction"
                                      className="mx-3 my-2 rounded-lg border border-red-500/50 bg-red-500/10 p-3 text-red-600 dark:text-red-300 text-xs font-semibold flex flex-wrap items-center justify-between gap-2.5 shadow-sm"
                                    >
                                      <div className="flex items-center gap-2">
                                        <AlertCircle className="h-4 w-4 text-red-500 shrink-0 animate-pulse" />
                                        <span>
                                          {captionsAlertGraceActive
                                            ? "Auto-activating captions for default language... ([CC] fallback available)"
                                            : "No subtitles detected yet. Turn on captions ([CC]) in the player above or select a track."}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          data-testid="btn-auto-trigger-captions"
                                          onClick={() => triggerProgrammaticCaptions()}
                                          className="h-7 text-xs border-red-500/40 text-red-700 dark:text-red-200 hover:bg-red-500/20 gap-1"
                                          title="Programmatically trigger YouTube caption stream without native CC button"
                                        >
                                          <Subtitles className="h-3 w-3" />
                                          <span>Auto-Enable CC</span>
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={() => {
                                            if (!isVideoPlaying) {
                                              handleTogglePlay();
                                            }
                                          }}
                                          className="h-7 text-xs border-red-500/40 text-red-700 dark:text-red-200 hover:bg-red-500/20"
                                        >
                                          <Play className="h-3 w-3 mr-1" />
                                          Play to Detect
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div
                                      id="stage-1-detected-subtitles-bar"
                                      data-testid="stage-1-detected-subtitles-bar"
                                      className="mx-3 my-2 pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2.5"
                                    >
                                      <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>
                                          {detectedSubtitleCount} subtitle{" "}
                                          {detectedSubtitleCount === 1 ? "track" : "tracks"}{" "}
                                          detected ({detectedLanguagesList.join(", ")})
                                        </span>
                                      </div>
                                      <Button
                                        id="stage-1-next-button"
                                        data-testid="stage-1-next-button"
                                        type="button"
                                        onClick={() => {
                                          setShowOtherSettingsAccordions(false);
                                          setCurrentAccordionStage(2);
                                          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
                                        }}
                                        className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold px-4 py-1.5 text-xs shadow-md flex items-center gap-1.5 h-8"
                                      >
                                        <span>NEXT ({detectedSubtitleCount})</span>
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )}

                                  {currentAccordionStage === 3 && (
                                    <div
                                      id="stage-3-navigation-bar"
                                      data-testid="stage-3-navigation-bar"
                                      className="mx-3 my-2 pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2.5"
                                    >
                                      <Button
                                        id="stage-3-back-to-subtitles-btn"
                                        data-testid="stage-3-back-to-subtitles-btn"
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setShowOtherSettingsAccordions(false);
                                          setCurrentAccordionStage(2);
                                          setOpenPanels((prev) => ({ ...prev, subtitles: true }));
                                        }}
                                        className="text-xs h-8 flex items-center gap-1.5"
                                      >
                                        <ArrowLeft className="h-3.5 w-3.5" />
                                        <span>Back to Subtitles Table (Stage 2)</span>
                                      </Button>
                                      <Button
                                        id="stage-3-to-settings-btn"
                                        data-testid="stage-3-to-settings-btn"
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setCurrentAccordionStage(4);
                                          setOpenPanels((prev) => ({
                                            ...prev,
                                            playback: true,
                                            library: true,
                                          }));
                                        }}
                                        className="text-xs h-8 flex items-center gap-1.5"
                                      >
                                        <span>Settings (Stage 4)</span>
                                        <ArrowRight className="h-3.5 w-3.5" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {panelId === "playback" && (
                              <div className="space-y-4">
                                {/* Top Settings Quick Actions (moved from header) */}
                                <div
                                  data-testid="settings-top-actions-bar"
                                  className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card/60 px-3 py-2 shadow-2xs"
                                >
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    id="header-debug-mode-toggle"
                                    data-testid="header-debug-mode-toggle"
                                    onClick={handleToggleDebugMode}
                                    className={`h-7 px-2.5 text-xs font-medium rounded-full border flex items-center gap-1.5 transition-all shrink-0 ${
                                      debugMode
                                        ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50 shadow-xs ring-1 ring-amber-500/30"
                                        : "bg-muted/40 text-muted-foreground border-border/80 hover:text-foreground hover:bg-muted"
                                    }`}
                                    title={
                                      debugMode
                                        ? "Debug Mode is ON: experimental views (Playground, AI Punctuation, Action logs, Network inspector) are presented. Click to turn OFF."
                                        : "Turn ON Debug Mode to present experimental views (such as Playground, AI Punctuation, Action logs, Network inspector)"
                                    }
                                  >
                                    <Bug
                                      className={`h-3.5 w-3.5 ${debugMode ? "text-amber-500 dark:text-amber-400" : "text-muted-foreground"}`}
                                    />
                                    <span>Debug {debugMode ? "ON" : "OFF"}</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    id="header-export-settings-button"
                                    data-testid="header-export-settings-button"
                                    onClick={handleOpenHeaderExport}
                                    className="h-7 px-2.5 text-xs font-medium rounded-full border flex items-center gap-1.5 transition-all shrink-0 bg-muted/40 text-muted-foreground border-border/80 hover:text-foreground hover:bg-muted"
                                    title="Export all application settings, tokens, learning goals, and preferences (unredacted)"
                                  >
                                    <Download className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
                                    <span>Export</span>
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    id="header-import-settings-button"
                                    data-testid="header-import-settings-button"
                                    onClick={handleOpenHeaderImport}
                                    className="h-7 px-2.5 text-xs font-medium rounded-full border flex items-center gap-1.5 transition-all shrink-0 bg-muted/40 text-muted-foreground border-border/80 hover:text-foreground hover:bg-muted"
                                    title="Import application settings, tokens, learning goals, and preferences"
                                  >
                                    <Upload className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                                    <span>Import</span>
                                  </Button>
                                </div>

                                {/* Performance Mode: Fast (Default) vs. Slow Mode */}
                                <div
                                  className={
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden"
                                      : ""
                                  }
                                >
                                  <PerformanceModeSettingsPanel />
                                </div>

                                {/* OpenRouter Key & Models Accordion (1st accordion, moved upper into its own dedicated accordion) */}
                                <details
                                  data-accordion-color={
                                    SETTINGS_ACCORDION_THEMES.openrouter.tagColor
                                  }
                                  className={`${
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden "
                                      : ""
                                  }group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.openrouter.panelBg} ${SETTINGS_ACCORDION_THEMES.openrouter.borderLeft}`}
                                  data-testid="settings-openrouter-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.openrouter.summaryBg} ${SETTINGS_ACCORDION_THEMES.openrouter.titleText}`}
                                  >
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <Key
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.openrouter.iconText}`}
                                      />
                                      <span>OpenRouter AI Key &amp; Models</span>
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${
                                          openRouterKeyInput.trim()
                                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                            : "bg-muted text-muted-foreground border-border"
                                        }`}
                                      >
                                        {openRouterKeyInput.trim() ? "Key saved" : "Configure key"}
                                      </Badge>
                                      <Badge
                                        variant="outline"
                                        data-testid="openrouter-accordion-model-badge"
                                        className="text-[10px] font-mono bg-primary/10 text-primary border-primary/30"
                                      >
                                        {openRouterModel}
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    className="p-3 pt-2 border-t border-border/40"
                                    data-testid="settings-openrouter-container"
                                  >
                                    <OpenRouterSettingsPanel
                                      apiKey={openRouterKeyInput}
                                      selectedModel={openRouterModel}
                                      onSaveApiKey={(k) => {
                                        setOpenRouterKeyInput(k);
                                        setOpenRouterApiKeySetting(k);
                                      }}
                                      onClearApiKey={() => {
                                        setOpenRouterKeyInput("");
                                        setOpenRouterApiKeySetting("");
                                      }}
                                      onModelChange={(m) => {
                                        setOpenRouterModel(m);
                                        setOpenRouterModelSetting(m);
                                      }}
                                    />
                                  </div>
                                </details>

                                {/* TTS Service Accordion (2nd accordion, moved upper into its own dedicated accordion) */}
                                <details
                                  data-accordion-color={
                                    SETTINGS_ACCORDION_THEMES.ttsService.tagColor
                                  }
                                  className={`group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.ttsService.panelBg} ${SETTINGS_ACCORDION_THEMES.ttsService.borderLeft}`}
                                  data-testid="settings-tts-service-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.ttsService.summaryBg} ${SETTINGS_ACCORDION_THEMES.ttsService.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Volume2
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.ttsService.iconText}`}
                                      />
                                      <span>TTS Service (Alternative Speech &amp; Voices)</span>
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${
                                          useAlternativeTtsState
                                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                            : "bg-muted text-muted-foreground border-border"
                                        }`}
                                      >
                                        {useAlternativeTtsState ? "Enabled" : "Off by default"}
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    id="tts-service-settings-panel"
                                    data-testid="settings-tts-service-container"
                                    className="p-3 pt-0 border-t border-border/40 space-y-3"
                                  >
                                    {/* Alternative TTS Service (Lovable Speak API & Google Translate) */}
                                    <div
                                      className="pt-2 space-y-2"
                                      data-testid="alternative-tts-settings-card"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                          <input
                                            id="alternative-tts-toggle"
                                            data-testid="alternative-tts-toggle"
                                            type="checkbox"
                                            checked={useAlternativeTtsState}
                                            onChange={(e) => {
                                              const checked = e.target.checked;
                                              setUseAlternativeTtsState(checked);
                                              setUseAlternativeTts(checked);
                                            }}
                                            className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                          />
                                          <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                            <Volume2 className="w-3.5 h-3.5 text-primary" />
                                            <span>
                                              Alternative TTS Service (Lovable API &amp; Google
                                              Translate)
                                            </span>
                                          </span>
                                        </label>
                                        <div className="flex items-center gap-1.5">
                                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                                            Off by default
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedPrefsHelp((p) => ({
                                                ...p,
                                                altTts: !p.altTts,
                                              }))
                                            }
                                            className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                            title="Toggle alternative TTS explanation"
                                            aria-expanded={Boolean(expandedPrefsHelp.altTts)}
                                          >
                                            <HelpCircle className="w-3 h-3" />
                                            <span>
                                              {expandedPrefsHelp.altTts ? "Hide" : "Info"}
                                            </span>
                                          </button>
                                        </div>
                                      </div>
                                      {expandedPrefsHelp.altTts && (
                                        <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                          Provides high-quality neural voice synthesis via Lovable
                                          Speak API and OpenRouter cloud voices, with automatic
                                          fallback when local device TTS lacks specific language
                                          voices.
                                        </p>
                                      )}

                                      {useAlternativeTtsState && (
                                        <div className="ml-6 pt-1">
                                          {/* data-testid="test-alternative-tts-btn" rendered in TtsServiceSettingsPanel */}
                                          <TtsServiceSettingsPanel
                                            mode={alternativeTtsModeState}
                                            onModeChange={(m) => {
                                              setAlternativeTtsModeState(m);
                                              setAlternativeTtsMode(m);
                                            }}
                                            engine={alternativeTtsEngineState}
                                            onEngineChange={(e) => {
                                              setAlternativeTtsEngineState(e);
                                              setAlternativeTtsEngine(e);
                                            }}
                                            provider={lovableTtsProviderState}
                                            onProviderChange={(p) => {
                                              setLovableTtsProviderState(p);
                                              setLovableTtsProvider(p);
                                              const availableVoices = getVoicesForProvider(p);
                                              if (
                                                availableVoices.length > 0 &&
                                                !availableVoices.includes(lovableTtsVoiceState)
                                              ) {
                                                const defaultVoice = getDefaultVoiceForProvider(p);
                                                setLovableTtsVoiceState(defaultVoice);
                                                setLovableTtsVoice(defaultVoice);
                                              }
                                            }}
                                            voice={lovableTtsVoiceState}
                                            onVoiceChange={(v) => {
                                              setLovableTtsVoiceState(v);
                                              setLovableTtsVoice(v);
                                            }}
                                            speechRate={
                                              rates[baseLanguage || "en"] ??
                                              getDefaultLanguageTtsRate(baseLanguage || "en")
                                            }
                                            onSpeechRateChange={(val) => {
                                              const targetLang = baseLanguage || "en";
                                              setRates((current) => ({
                                                ...current,
                                                [targetLang]: val,
                                              }));
                                              saveTtsRatePreference(targetLang, val);
                                              if (videoId) {
                                                saveVideoSettings(videoId, {
                                                  ttsRates: { [targetLang]: val },
                                                });
                                              }
                                            }}
                                            baseLanguage={baseLanguage || "en"}
                                            currentKeyInput={openRouterKeyInput}
                                            hasCustomKey={hasCustomOpenRouterApiKey()}
                                            hasCustomSpeakToken={Boolean(getSpeakApiToken())}
                                            hasServerKey={Boolean(getServerOpenRouterApiKey())}
                                            onSaveKey={(k) => {
                                              const clean = k.trim().replace(/^bearer\s+/i, "");
                                              if (isSpeakApiPersonalToken(clean)) {
                                                setSpeakApiToken(clean);
                                              } else {
                                                setOpenRouterKeyInput(clean);
                                                setLovableTtsApiKey(clean);
                                                setOpenRouterApiKeySetting(clean);
                                              }
                                            }}
                                            onClearKey={() => {
                                              if (getSpeakApiToken()) {
                                                setSpeakApiToken("");
                                              } else {
                                                setOpenRouterKeyInput("");
                                                setLovableTtsApiKey("");
                                                setOpenRouterApiKeySetting("");
                                              }
                                            }}
                                            onValidateService={() => handleValidateRemoteService()}
                                            onTestAudio={async () => {
                                              setIsTestingAlternativeTts(true);
                                              const testRate =
                                                rates[baseLanguage || "en"] ??
                                                getDefaultLanguageTtsRate(baseLanguage || "en");
                                              const sampleText = getSampleTextForLanguage(
                                                baseLanguage || "en",
                                              );
                                              try {
                                                return await playAlternativeTtsAudio(
                                                  sampleText,
                                                  baseLanguage || "en",
                                                  testRate,
                                                  undefined,
                                                  alternativeTtsEngineState,
                                                  {
                                                    provider: lovableTtsProviderState,
                                                    speed: testRate,
                                                    isAnonymous: alternativeTtsAnonymousState,
                                                    interrupt: true,
                                                  },
                                                );
                                              } catch (err) {
                                                console.warn("Test Alternative TTS error:", err);
                                                throw err;
                                              } finally {
                                                setIsTestingAlternativeTts(false);
                                              }
                                            }}
                                            isValidating={isValidatingRemoteTts}
                                            isTestingAudio={isTestingAlternativeTts}
                                            validationResult={remoteValidationResult}
                                            isAnonymous={alternativeTtsAnonymousState}
                                            onAnonymousChange={(anon) => {
                                              setAlternativeTtsAnonymousState(anon);
                                              setAlternativeTtsAnonymousMode(anon);
                                            }}
                                            showDebugger={true}
                                          />
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </details>

                                {/* General Playback & Audio Settings */}
                                <details
                                  data-accordion-color={SETTINGS_ACCORDION_THEMES.playback.tagColor}
                                  className={`group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.playback.panelBg} ${SETTINGS_ACCORDION_THEMES.playback.borderLeft}`}
                                  data-testid="settings-playback-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.playback.summaryBg} ${SETTINGS_ACCORDION_THEMES.playback.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Volume2
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.playback.iconText}`}
                                      />
                                      <span>General Playback &amp; Audio Settings</span>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div className="p-3 pt-0 border-t border-border/40 space-y-3">
                                    {speakingLang ? (
                                      <p>
                                        {audioTrackMode ? "Repeating" : "Speaking"}{" "}
                                        <b>
                                          {LANGS.find((l) => l.code === speakingLang)?.name ??
                                            speakingLang}
                                        </b>
                                        …
                                      </p>
                                    ) : (
                                      <p className="text-muted-foreground">
                                        Press play.{" "}
                                        {pauseMode
                                          ? audioTrackMode
                                            ? "The video pauses after each section and repeats it using native audio."
                                            : "The video pauses after each section and speaks it."
                                          : "Continuous playback."}
                                      </p>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <label className="flex items-center gap-2">
                                        <input
                                          type="checkbox"
                                          checked={pauseMode}
                                          onChange={(e) => {
                                            const checked = e.target.checked;
                                            setPauseMode(checked);
                                            onTtsPlayEnabledChange(checked);
                                          }}
                                        />{" "}
                                        Pause &amp; speak after each section
                                      </label>
                                      {playedRecordsCount > 0 && (
                                        <button
                                          type="button"
                                          data-testid="reset-played-subtitles-btn"
                                          onClick={() => {
                                            resetTtsPlaybackProgress();
                                          }}
                                          className="text-xs text-primary hover:underline font-medium"
                                          title="Reset history of spoken subtitle records so they can be spoken again"
                                        >
                                          Reset spoken history ({playedRecordsCount} spoken)
                                        </button>
                                      )}
                                    </div>
                                    {isAndroid && (
                                      <>
                                        <label className="flex flex-wrap items-center gap-2">
                                          <span>
                                            Subtitle request (first try, other is fallback):
                                          </span>
                                          <select
                                            data-testid="subtitle-request-mode-select"
                                            value={requestMode}
                                            onChange={(e) => {
                                              const v = e.target.value as SubtitleRequestMode;
                                              setRequestModeState(v);
                                              saveSubtitleRequestMode(v);
                                            }}
                                            className="rounded-md border border-input bg-background px-2 py-1"
                                          >
                                            <option value="tlang">
                                              Add tlang=&lt;language&gt;
                                            </option>
                                            <option value="lang">
                                              Replace lang=&lt;language&gt;
                                            </option>
                                          </select>
                                        </label>
                                        {isDeveloperMode && (
                                          <AttemptOrderSettings
                                            order={attemptOrder}
                                            onChangeOrder={handleUpdateAttemptOrder}
                                            promoteSuccess={promoteSuccess}
                                            onTogglePromoteSuccess={handleTogglePromoteSuccess}
                                            useFetchServer={useFetchServer}
                                            onToggleUseFetchServer={handleToggleUseFetchServer}
                                            fetchServerUrl={fetchServerUrl}
                                            onUpdateFetchServerUrl={handleUpdateFetchServerUrl}
                                            onSelectVideo={handleSelectLibraryVideo}
                                            strategyConfig={strategyConfig}
                                            onChangeStrategyConfig={(next) => {
                                              setStrategyConfigState(next);
                                              setSubtitleFetchWindowSeconds(next.windowSeconds);
                                              setFetchWindowSecondsState(next.windowSeconds);
                                              subtitleRequestQueue.setWindowSeconds(
                                                next.windowSeconds,
                                              );
                                            }}
                                            windowSeconds={fetchWindowSeconds}
                                            onChangeWindowSeconds={(sec) => {
                                              setFetchWindowSecondsState(sec);
                                              setSubtitleFetchWindowSeconds(sec);
                                              subtitleRequestQueue.setWindowSeconds(sec);
                                            }}
                                            developerMode={isDeveloperMode}
                                            currentVideoId={videoId}
                                            observedUrl={observedUrl}
                                            onApplySubtitles={(langCode, json) => {
                                              if (videoId) {
                                                saveCachedRawJson3(
                                                  videoId,
                                                  langCode,
                                                  JSON.stringify(json),
                                                );
                                              }
                                              startSubtitlesTransition(() => {
                                                setTracks((prev) => ({
                                                  ...prev,
                                                  [langCode]: json,
                                                }));
                                                setShown((prev) =>
                                                  prev.includes(langCode)
                                                    ? prev
                                                    : [...prev, langCode],
                                                );
                                              });
                                              speakFetchedLanguageName(langCode, {
                                                method: "direct",
                                                cuesCount: json.events?.length,
                                              });
                                            }}
                                          />
                                        )}
                                        <div className="pt-2 border-t border-border/60 space-y-2">
                                          {isDeveloperMode && (
                                            <div
                                              className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-2"
                                              data-control-category="experimental"
                                            >
                                              <div className="flex items-center justify-between gap-2">
                                                <label className="flex items-center gap-2 cursor-pointer select-none">
                                                  <input
                                                    data-testid="auto-retry-subtitles-toggle"
                                                    type="checkbox"
                                                    checked={autoRetrySubtitles}
                                                    onChange={(e) =>
                                                      handleToggleAutoRetry(e.target.checked)
                                                    }
                                                    className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                                  />
                                                  <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                                    <RotateCcw className="w-3.5 h-3.5 text-primary" />
                                                    <span>
                                                      Auto-retry unfetched favorite languages (paced
                                                      jitter)
                                                    </span>
                                                  </span>
                                                </label>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setExpandedPrefsHelp((p) => ({
                                                      ...p,
                                                      autoRetry: !p.autoRetry,
                                                    }))
                                                  }
                                                  className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                                  title="Toggle auto-retry explanation"
                                                  aria-expanded={Boolean(
                                                    expandedPrefsHelp.autoRetry,
                                                  )}
                                                >
                                                  <HelpCircle className="w-3 h-3" />
                                                  <span>
                                                    {expandedPrefsHelp.autoRetry ? "Hide" : "Info"}
                                                  </span>
                                                </button>
                                              </div>
                                              {expandedPrefsHelp.autoRetry && (
                                                <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                                  Automatically retries pending favorite subtitles
                                                  with random spacing between X and Y seconds to
                                                  prevent YouTube HTTP 429 rate limit blocks.
                                                </p>
                                              )}
                                              <div className="ml-6 grid grid-cols-2 gap-3 max-w-sm pt-1">
                                                <div>
                                                  <label
                                                    htmlFor="retry-pacing-min-input"
                                                    className="text-[11px] font-medium text-muted-foreground block mb-1"
                                                  >
                                                    Min interval (X seconds):
                                                  </label>
                                                  <input
                                                    id="retry-pacing-min-input"
                                                    data-testid="retry-pacing-min-input"
                                                    type="number"
                                                    min={1}
                                                    max={retryPacingMaxSec}
                                                    value={retryPacingMinSec}
                                                    onChange={(e) =>
                                                      handleUpdatePacingMin(
                                                        parseInt(e.target.value, 10) || 1,
                                                      )
                                                    }
                                                    className="w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground"
                                                  />
                                                </div>
                                                <div>
                                                  <label
                                                    htmlFor="retry-pacing-max-input"
                                                    className="text-[11px] font-medium text-muted-foreground block mb-1"
                                                  >
                                                    Max interval (Y seconds):
                                                  </label>
                                                  <input
                                                    id="retry-pacing-max-input"
                                                    data-testid="retry-pacing-max-input"
                                                    type="number"
                                                    min={retryPacingMinSec}
                                                    max={60}
                                                    value={retryPacingMaxSec}
                                                    onChange={(e) =>
                                                      handleUpdatePacingMax(
                                                        parseInt(e.target.value, 10) ||
                                                          retryPacingMinSec,
                                                      )
                                                    }
                                                    className="w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs text-foreground"
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      </>
                                    )}
                                    <div
                                      className="space-y-2 p-2.5 rounded-lg border border-border/80 bg-card/60 shadow-xs"
                                      data-testid="settings-default-language-card"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                          <Languages className="w-3.5 h-3.5 text-primary" />
                                          <span>Default Language (Translation Source)</span>
                                        </span>
                                        <span className="text-[10px] bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-full">
                                          Synchronized
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-muted-foreground">
                                        The single authoritative default language for translation
                                        and parallel alignment across the entire application.
                                      </p>
                                      <div
                                        className="flex flex-wrap gap-1.5 pt-1"
                                        data-testid="settings-default-language-select"
                                      >
                                        {fetchedSubtitleLanguages.length > 0 ? (
                                          fetchedSubtitleLanguages.map((langCode, idx) => {
                                            const isDefault = baseLanguage === langCode;
                                            const langMeta = LANGS.find((l) => l.code === langCode);
                                            return (
                                              <button
                                                key={`${langCode}-${idx}`}
                                                type="button"
                                                data-testid={`settings-default-lang-btn-${langCode}`}
                                                onClick={() =>
                                                  handleSelectDefaultSubtitle(langCode)
                                                }
                                                className={`px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1 transition-all cursor-pointer ${
                                                  isDefault
                                                    ? "border-primary bg-primary text-primary-foreground shadow-xs ring-1 ring-primary/40"
                                                    : "border-border bg-background hover:bg-muted text-foreground"
                                                }`}
                                              >
                                                {isDefault && <Check className="h-3 w-3" />}
                                                <span>
                                                  {langMeta?.name || langCode.toUpperCase()}
                                                </span>
                                                <span className="text-[10px] opacity-75 font-mono">
                                                  ({langCode})
                                                </span>
                                              </button>
                                            );
                                          })
                                        ) : (
                                          <span className="text-muted-foreground italic text-[11px]">
                                            No fetched subtitle languages detected yet.
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div
                                      className="space-y-2 p-2.5 rounded-lg border border-border/80 bg-card/60 shadow-xs"
                                      data-testid="settings-zero-knowledge-card"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                          <Split className="w-3.5 h-3.5 text-primary" />
                                          <span>
                                            Zero Knowledge in Language Mode (Word Learning)
                                          </span>
                                        </span>
                                        <span className="text-[10px] bg-amber-500/10 text-amber-300 font-medium px-2 py-0.5 rounded-full border border-amber-500/20">
                                          Vocabulary First
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-muted-foreground">
                                        When you don&apos;t know a language at all, learning words
                                        rather than full sentences is most effective. For
                                        zero-knowledge languages, the application pronounces the
                                        picked word in your default language before pronouncing its
                                        translation(s).
                                      </p>
                                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-border/50">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-xs font-medium text-foreground">
                                            Pick Word Strategy:
                                          </span>
                                          <select
                                            data-testid="settings-pick-word-strategy-select"
                                            value={pickWordStrategyState}
                                            onChange={(e) =>
                                              handleSetPickWordStrategy(
                                                e.target.value as PickWordStrategy,
                                              )
                                            }
                                            className="rounded border border-input bg-background px-2 py-1 text-xs"
                                            aria-label="Pick word strategy"
                                          >
                                            <option value="longest">
                                              Longest word (Key vocabulary)
                                            </option>
                                            <option value="random">Random word</option>
                                          </select>
                                        </div>
                                        <WordTranslationLanguageSelector
                                          value={wordTranslationLang}
                                          subtitlesBaseLang={baseLanguage}
                                          subtitlesBaseLangName={baseLanguageName}
                                          prioritizedLanguages={Array.from(
                                            new Set(
                                              [
                                                baseLanguage,
                                                primaryTtsLang,
                                                ...targetLanguages,
                                              ].filter((code): code is string => Boolean(code)),
                                            ),
                                          ).map((code) => ({
                                            code,
                                            name:
                                              LANGS.find((l) => l.code === code)?.name ||
                                              SUPPORTED_LANGUAGES_CATALOG.find(
                                                (l) => l.code === code,
                                              )?.name ||
                                              code.toUpperCase(),
                                          }))}
                                          onChange={handleSetWordTranslationLang}
                                          testIdPrefix="settings-word-translation-lang"
                                          className="w-full"
                                        />
                                      </div>
                                      <div className="pt-1 space-y-1.5">
                                        <span className="text-[11px] font-medium text-muted-foreground block">
                                          Configure per-language zero knowledge mode:
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {Array.from(
                                            new Set(
                                              [
                                                baseLanguage,
                                                primaryTtsLang,
                                                ...targetLanguages,
                                              ].filter((code): code is string => Boolean(code)),
                                            ),
                                          ).map((langCode, idx) => {
                                            const isZk = getZeroKnowledgeInLang(langCode);
                                            const meta =
                                              LANGS.find((l) => l.code === langCode) ||
                                              SUPPORTED_LANGUAGES_CATALOG.find(
                                                (l) => l.code === langCode,
                                              );
                                            return (
                                              <button
                                                key={`${langCode}-${idx}`}
                                                type="button"
                                                data-testid={`settings-zero-knowledge-toggle-${langCode}`}
                                                onClick={() => handleToggleZeroKnowledge(langCode)}
                                                className={`px-2 py-1 rounded-md text-xs font-medium border flex items-center gap-1.5 transition-all cursor-pointer ${
                                                  isZk
                                                    ? "border-amber-500/60 bg-amber-500/20 text-amber-300 shadow-xs font-semibold"
                                                    : "border-border bg-background hover:bg-muted text-muted-foreground"
                                                }`}
                                                title={`Toggle zero knowledge mode for ${meta?.name || langCode}`}
                                              >
                                                <span>{meta?.name || langCode.toUpperCase()}</span>
                                                <span className="text-[10px] opacity-75">
                                                  {isZk ? "✓ Words" : "Sentences"}
                                                </span>
                                              </button>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    </div>
                                    <div
                                      className="space-y-2 p-2.5 rounded-lg border border-border/80 bg-card/60 shadow-xs"
                                      data-testid="settings-export-import-section"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                          <Settings2 className="w-3.5 h-3.5 text-primary" />
                                          <span>Settings Backup &amp; Restore</span>
                                        </span>
                                        <span className="text-[10px] bg-primary/10 text-primary font-medium px-2 py-0.5 rounded-full">
                                          JSON
                                        </span>
                                      </div>
                                      <p className="text-[11px] text-muted-foreground">
                                        Export, download, or restore your complete application
                                        settings, preferences, language choices, and learning goals.
                                      </p>
                                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                        <Button
                                          type="button"
                                          variant="default"
                                          size="sm"
                                          data-testid="settings-export-import-btn"
                                          onClick={() => setIsSettingsBackupModalOpen(true)}
                                          className="h-7 text-xs gap-1.5 cursor-pointer font-medium"
                                        >
                                          <Settings2 className="h-3.5 w-3.5" />
                                          <span>Export / Import Settings</span>
                                        </Button>
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="flex items-center gap-2 cursor-pointer select-none">
                                        <input
                                          id="audio-track-mode-toggle"
                                          type="checkbox"
                                          checked={audioTrackMode}
                                          onChange={(e) => onAudioTrackModeChange(e.target.checked)}
                                          className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                        />
                                        <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                          <Volume2 className="w-3.5 h-3.5 text-primary" />
                                          <span>Audio-track mode (native video loop)</span>
                                        </span>
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedPrefsHelp((p) => ({
                                            ...p,
                                            audioTrack: !p.audioTrack,
                                          }))
                                        }
                                        className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                        title="Toggle audio-track mode explanation"
                                        aria-expanded={Boolean(expandedPrefsHelp.audioTrack)}
                                      >
                                        <HelpCircle className="w-3 h-3" />
                                        <span>
                                          {expandedPrefsHelp.audioTrack ? "Hide" : "Info"}
                                        </span>
                                      </button>
                                    </div>
                                    {expandedPrefsHelp.audioTrack && (
                                      <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                        Repeats active segment with native video audio instead of
                                        synthesized WebSpeech or alternative TTS.
                                      </p>
                                    )}
                                    {/* Hidden inputs keep programmatic compatibility while consolidating duplicate UI controls */}
                                    <input
                                      id="disable-scrolling-toggle"
                                      data-testid="disable-scrolling-toggle"
                                      type="checkbox"
                                      checked={disableScrolling}
                                      onChange={(e) => onDisableScrollingChange(e.target.checked)}
                                      className="hidden"
                                      aria-hidden="true"
                                    />
                                    <input
                                      id="disable-autofocus-toggle"
                                      data-testid="disable-autofocus-toggle"
                                      type="checkbox"
                                      checked={disableAutoFocus}
                                      onChange={(e) => onDisableAutoFocusChange(e.target.checked)}
                                      className="hidden"
                                      aria-hidden="true"
                                    />
                                    <div className="space-y-0.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                          <input
                                            id="auto-scroll-toggle"
                                            data-testid="auto-scroll-toggle"
                                            type="checkbox"
                                            checked={autoFocus}
                                            onChange={(e) => onAutoFocusChange(e.target.checked)}
                                            className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                          />
                                          <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                            <LayoutList className="w-3.5 h-3.5 text-primary" />
                                            <span>Auto-focus and scroll to current subtitle</span>
                                          </span>
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedPrefsHelp((p) => ({
                                              ...p,
                                              autoScroll: !p.autoScroll,
                                            }))
                                          }
                                          className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                          title="Toggle auto-scroll explanation"
                                          aria-expanded={Boolean(expandedPrefsHelp.autoScroll)}
                                        >
                                          <HelpCircle className="w-3 h-3" />
                                          <span>
                                            {expandedPrefsHelp.autoScroll ? "Hide" : "Info"}
                                          </span>
                                        </button>
                                      </div>
                                      {expandedPrefsHelp.autoScroll && (
                                        <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                          Auto-scroll only starts 5 seconds after last user
                                          interaction to avoid disturbing user actions.
                                        </p>
                                      )}
                                    </div>
                                    {isDeveloperMode && (
                                      <div
                                        className="space-y-2 rounded-lg border border-sky-500/30 bg-sky-500/5 p-2"
                                        data-control-category="experimental"
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                              id="debug-mode-toggle"
                                              data-testid="debug-mode-toggle"
                                              type="checkbox"
                                              checked={debugMode}
                                              onChange={(e) => onDebugModeChange(e.target.checked)}
                                              className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                            />
                                            <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                              <Activity className="w-3.5 h-3.5 text-primary" />
                                              <span>Network inspector &amp; diagnostics</span>
                                            </span>
                                          </label>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedPrefsHelp((p) => ({
                                                ...p,
                                                debugMode: !p.debugMode,
                                              }))
                                            }
                                            className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                            title="Toggle diagnostics explanation"
                                            aria-expanded={Boolean(expandedPrefsHelp.debugMode)}
                                          >
                                            <HelpCircle className="w-3 h-3" />
                                            <span>
                                              {expandedPrefsHelp.debugMode ? "Hide" : "Info"}
                                            </span>
                                          </button>
                                        </div>
                                        {expandedPrefsHelp.debugMode && (
                                          <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                            Enables live network traffic capture, headers
                                            inspection, and timedtext diagnostics while developer
                                            mode is active.
                                          </p>
                                        )}
                                      </div>
                                    )}
                                    <label className="flex items-center gap-2 cursor-pointer select-none">
                                      <input
                                        id="background-audio-toggle"
                                        data-testid="background-audio-toggle"
                                        type="checkbox"
                                        checked={backgroundAudioEnabled}
                                        onChange={(e) =>
                                          handleToggleBackgroundAudio(e.target.checked)
                                        }
                                        className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                      />
                                      <Smartphone className="w-3.5 h-3.5 text-primary" />
                                      <span className="font-medium text-xs text-foreground">
                                        Background audio &amp; lockscreen playback controls
                                      </span>
                                    </label>

                                    {/* On-Demand Translation Ahead via Google Translate API */}
                                    <div
                                      className="pt-2 border-t border-border/60 space-y-2"
                                      data-testid="on-demand-translation-settings-card"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                          <input
                                            id="on-demand-translation-toggle"
                                            data-testid="on-demand-translation-toggle"
                                            type="checkbox"
                                            checked={enableOnDemandTranslation}
                                            onChange={(e) =>
                                              onEnableOnDemandTranslationChange(e.target.checked)
                                            }
                                            className="rounded border-input text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                          />
                                          <span className="font-medium text-xs text-foreground flex items-center gap-1.5">
                                            <Sparkles className="w-3.5 h-3.5 text-primary" />
                                            <span>On-demand sentence translation ahead</span>
                                          </span>
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedPrefsHelp((p) => ({
                                              ...p,
                                              onDemand: !p.onDemand,
                                            }))
                                          }
                                          className="text-[10px] text-primary hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                                          title="Toggle on-demand translation explanation"
                                          aria-expanded={Boolean(expandedPrefsHelp.onDemand)}
                                        >
                                          <HelpCircle className="w-3 h-3" />
                                          <span>
                                            {expandedPrefsHelp.onDemand ? "Hide" : "Info"}
                                          </span>
                                        </button>
                                      </div>
                                      {expandedPrefsHelp.onDemand && (
                                        <p className="text-[11px] text-muted-foreground ml-6 p-2 rounded bg-muted/30 border border-border/40 animate-in fade-in duration-150">
                                          Uses Google Translate API to pre-translate upcoming
                                          sentences ahead for selected target languages until
                                          authentic YouTube captions are fetched.
                                        </p>
                                      )}
                                      <div className="ml-6 flex items-center gap-2 pt-1 max-w-xs">
                                        <label
                                          htmlFor="on-demand-ahead-count-input"
                                          className="text-[11px] font-medium text-muted-foreground whitespace-nowrap"
                                        >
                                          Sentences ahead (X):
                                        </label>
                                        <input
                                          id="on-demand-ahead-count-input"
                                          data-testid="on-demand-ahead-count-input"
                                          type="number"
                                          min={1}
                                          max={50}
                                          value={onDemandAheadCount}
                                          onChange={(e) =>
                                            onOnDemandAheadCountChange(
                                              Math.max(
                                                1,
                                                Math.min(50, parseInt(e.target.value, 10) || 10),
                                              ),
                                            )
                                          }
                                          className="w-20 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground"
                                        />
                                      </div>
                                    </div>

                                    {/* Favorite Languages (Settings & localStorage) and Video-Specific Selection */}
                                    <div
                                      className="hidden pt-2 border-t border-border/60 space-y-2.5"
                                      data-testid="settings-favorites-languages-card"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                          <span className="font-semibold text-xs text-foreground flex items-center gap-1">
                                            <span>
                                              Favorite Languages (Settings &amp; localStorage)
                                            </span>
                                          </span>
                                          <p className="text-[11px] text-muted-foreground">
                                            Saved in localStorage. Applied automatically as default
                                            target languages for every new video.
                                          </p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            data-testid="settings-reset-video-to-favorites-btn"
                                            onClick={handleResetVideoToFavorites}
                                            className="rounded border border-input bg-background hover:bg-muted px-2 py-0.5 text-xs font-medium"
                                          >
                                            Apply Favorites to Active Video
                                          </button>
                                          <button
                                            type="button"
                                            data-testid="settings-save-current-as-favorites-btn"
                                            onClick={handleSaveCurrentAsFavorites}
                                            className="rounded border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary px-2 py-0.5 text-xs font-medium"
                                          >
                                            Save Active Selection as Favorites
                                          </button>
                                        </div>
                                      </div>

                                      <div className="rounded-md border border-border bg-background/50 p-2 space-y-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="text-[11px] font-medium text-muted-foreground mr-1">
                                            Global Favorites:
                                          </span>
                                          {favoriteLanguages.length === 0 ? (
                                            <span className="text-[11px] text-muted-foreground italic">
                                              No favorites selected yet
                                            </span>
                                          ) : (
                                            Array.from(new Set(favoriteLanguages)).map(
                                              (code, idx) => {
                                                const langMeta = SUPPORTED_LANGUAGES_CATALOG.find(
                                                  (c) => c.code === code,
                                                ) || { code, name: code };
                                                return (
                                                  <span
                                                    key={`${code}-${idx}`}
                                                    data-testid={`settings-fav-chip-${code}`}
                                                    className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-xs font-medium"
                                                  >
                                                    <span>{langMeta.name}</span>
                                                    <button
                                                      type="button"
                                                      onClick={() => {
                                                        const nextFavs = favoriteLanguages.filter(
                                                          (c) => c !== code,
                                                        );
                                                        handleUpdateFavoriteLanguages(nextFavs);
                                                      }}
                                                      className="hover:text-destructive transition ml-0.5 text-xs"
                                                      title={`Remove ${langMeta.name} from favorites`}
                                                      aria-label={`Remove ${langMeta.name} from favorites`}
                                                    >
                                                      ×
                                                    </button>
                                                  </span>
                                                );
                                              },
                                            )
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/40 text-xs">
                                          <label
                                            htmlFor="add-favorite-language-select"
                                            className="text-muted-foreground"
                                          >
                                            Add favorite language:
                                          </label>
                                          <input
                                            type="text"
                                            id="filter-add-favorite-languages-input"
                                            data-testid="filter-add-favorite-languages-input"
                                            placeholder="Filter languages…"
                                            value={addFavoriteFilter}
                                            onChange={(e) => setAddFavoriteFilter(e.target.value)}
                                            className="rounded border border-input bg-background px-2 py-0.5 text-xs w-28 sm:w-36 focus:outline-none focus:ring-1 focus:ring-primary"
                                          />
                                          <select
                                            id="add-favorite-language-select"
                                            data-testid="add-favorite-language-select"
                                            value=""
                                            onChange={(e) => {
                                              const code = e.target.value;
                                              if (code && !favoriteLanguages.includes(code)) {
                                                const nextFavs = [...favoriteLanguages, code];
                                                handleUpdateFavoriteLanguages(nextFavs);
                                                setAddFavoriteFilter("");
                                              }
                                            }}
                                            className="rounded border border-input bg-background px-2 py-0.5 text-xs"
                                          >
                                            <option value="">
                                              Choose a language to add to favorites…
                                            </option>
                                            {SUPPORTED_LANGUAGES_CATALOG.filter(
                                              (c) =>
                                                !favoriteLanguages.includes(c.code) &&
                                                (!addFavoriteFilter.trim() ||
                                                  c.name
                                                    .toLowerCase()
                                                    .includes(
                                                      addFavoriteFilter.trim().toLowerCase(),
                                                    ) ||
                                                  c.code
                                                    .toLowerCase()
                                                    .includes(
                                                      addFavoriteFilter.trim().toLowerCase(),
                                                    )),
                                            ).map((c) => (
                                              <option key={c.code} value={c.code}>
                                                {c.name} ({c.code})
                                              </option>
                                            ))}
                                          </select>
                                        </div>

                                        <div className="pt-1.5 border-t border-border/40 text-[11px] space-y-1">
                                          <div className="flex items-center gap-2">
                                            <span className="font-medium text-foreground">
                                              Enabled for this Video:
                                            </span>
                                            <span className="font-mono text-primary font-semibold">
                                              {targetLanguages.join(", ") || "None"}
                                            </span>
                                          </div>
                                          <p className="text-muted-foreground">
                                            Video-specific customizations are saved per video ID (
                                            {videoId || "active video"}) and remembered when
                                            reloaded.
                                          </p>
                                        </div>
                                      </div>
                                      {/* Accordion Auto-Collapse Timeout Setting */}
                                      <div
                                        className="pt-3 border-t border-border/40 space-y-2"
                                        data-testid="settings-accordion-timeout-card"
                                      >
                                        <div className="flex items-center gap-1.5">
                                          <Hourglass className="size-3.5 text-amber-500 shrink-0" />
                                          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                            Accordion Auto-Collapse Timeout
                                          </h3>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                          Automatically collapses inactive accordions after 10
                                          seconds of no interaction, featuring an hourglass icon and
                                          countdown progress bar.
                                        </p>
                                        <label className="flex items-center gap-2 cursor-pointer pt-1">
                                          <input
                                            type="checkbox"
                                            data-testid="setting-video-library-timeout"
                                            checked={videoLibraryTimeoutEnabled}
                                            onChange={(e) =>
                                              handleToggleVideoLibraryTimeout(e.target.checked)
                                            }
                                            className="rounded border-border text-primary h-3.5 w-3.5"
                                          />
                                          <span className="text-xs text-foreground font-medium">
                                            Enable 10s auto-collapse for &quot;Video Library&quot;
                                            accordion
                                          </span>
                                        </label>
                                      </div>
                                      {/* Floating Buttons Enlarge Duration Setting */}
                                      <FloatingButtonEnlargeSettingCard />
                                    </div>
                                  </div>
                                </details>

                                {isFilteredDevMenus && (
                                  <FilteredUnfoldButton
                                    testId="dev-filtered-settings-menus"
                                    expanded={devFilteredSettingsExpanded}
                                    onToggle={() => setDevFilteredSettingsExpanded((prev) => !prev)}
                                    label="Unfold filtered settings"
                                    expandedLabel="Hide filtered settings"
                                    count={6}
                                  />
                                )}

                                {/* Sub-Accordion 2: Special Characters Removal (Stage 3) */}
                                <details
                                  data-accordion-color={
                                    SETTINGS_ACCORDION_THEMES.charsRemoval.tagColor
                                  }
                                  className={`${
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden "
                                      : ""
                                  }group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.charsRemoval.panelBg} ${SETTINGS_ACCORDION_THEMES.charsRemoval.borderLeft}`}
                                  open
                                  data-testid="settings-chars-removal-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.charsRemoval.summaryBg} ${SETTINGS_ACCORDION_THEMES.charsRemoval.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Sparkles
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.charsRemoval.iconText}`}
                                      />
                                      <span>Special Characters Removal</span>
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
                                      >
                                        Stage 3
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    className="p-3 pt-0 border-t border-border/40 space-y-3"
                                    data-testid="settings-chars-removal-container"
                                  >
                                    <div className="pt-2">
                                      <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Special Characters Removal
                                      </h3>
                                      <p className="text-xs text-muted-foreground">
                                        Stage 3: Remove speaker tags, sound cues, and symbols before
                                        sentence parsing and translation.
                                      </p>
                                    </div>
                                    {specialCharactersRemovalPanel}
                                  </div>
                                </details>

                                {/* Sub-Accordion 3: Parser (Sentence Splitting) (Stage 4) */}
                                <details
                                  data-accordion-color={SETTINGS_ACCORDION_THEMES.parser.tagColor}
                                  className={`${
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden "
                                      : ""
                                  }group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.parser.panelBg} ${SETTINGS_ACCORDION_THEMES.parser.borderLeft}`}
                                  open
                                  data-testid="settings-parser-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.parser.summaryBg} ${SETTINGS_ACCORDION_THEMES.parser.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Split
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.parser.iconText}`}
                                      />
                                      <span>Parser (Sentence Splitting)</span>
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                      >
                                        Stage 4
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    className="p-3 pt-0 border-t border-border/40 space-y-4"
                                    data-testid="settings-parser-container"
                                  >
                                    <div className="pt-2">
                                      <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Parser &amp; Sentence Splitting
                                      </h3>
                                      <p className="text-xs text-muted-foreground">
                                        Stage 4: Split continuous subtitle stream cues into
                                        grammatical sentences using punctuation and timing criteria.
                                      </p>
                                    </div>
                                    {parserPanelContent}
                                  </div>
                                </details>

                                {/* Sub-Accordion 4: Fetched Subtitles Info & Statistics */}
                                <details
                                  data-accordion-color={
                                    SETTINGS_ACCORDION_THEMES.fetchedSubtitles.tagColor
                                  }
                                  className={`${
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden "
                                      : ""
                                  }group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.fetchedSubtitles.panelBg} ${SETTINGS_ACCORDION_THEMES.fetchedSubtitles.borderLeft}`}
                                  data-testid="settings-fetched-subtitles-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.fetchedSubtitles.summaryBg} ${SETTINGS_ACCORDION_THEMES.fetchedSubtitles.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Film
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.fetchedSubtitles.iconText}`}
                                      />
                                      <span>Fetched Subtitles Info &amp; Statistics</span>
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30"
                                      >
                                        Subtitles Info
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    className="p-3 pt-0 border-t border-border/40 space-y-4"
                                    data-testid="settings-fetched-subtitles-container"
                                  >
                                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                                      <div>
                                        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                          Fetched Subtitles Info, Statistics &amp; Caching
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                          Inspect fetched timedtext responses, track statistics, and
                                          manage cached subtitle files.
                                        </p>
                                      </div>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        data-testid="settings-open-stage-0-btn"
                                        onClick={() => {
                                          setShowOtherSettingsAccordions(false);
                                          setCurrentAccordionStage(0);
                                          setOpenPanels((prev) => ({
                                            ...prev,
                                            fetchedSubtitles: true,
                                          }));
                                        }}
                                        className="h-6 px-2 text-[11px] gap-1"
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        <span>Open Stage View</span>
                                      </Button>
                                    </div>
                                    <p
                                      className="text-xs text-muted-foreground"
                                      data-testid="settings-fetched-subtitles-moved"
                                    >
                                      Fetched subtitles live only on Stage 0 — use “Open Stage
                                      View”.
                                    </p>
                                  </div>
                                </details>

                                {/* Sub-Accordion 5: Subtitle Fetch & Automation Settings */}
                                <details
                                  data-accordion-color={
                                    SETTINGS_ACCORDION_THEMES.subtitleFetching.tagColor
                                  }
                                  className={`${
                                    isFilteredDevMenus && !devFilteredSettingsExpanded
                                      ? "hidden "
                                      : ""
                                  }group rounded-xl border overflow-hidden shadow-xs ${SETTINGS_ACCORDION_THEMES.subtitleFetching.panelBg} ${SETTINGS_ACCORDION_THEMES.subtitleFetching.borderLeft}`}
                                  data-testid="settings-subtitle-fetching-accordion"
                                >
                                  <summary
                                    className={`flex items-center justify-between p-3 cursor-pointer list-none select-none font-semibold text-xs uppercase tracking-wider transition ${SETTINGS_ACCORDION_THEMES.subtitleFetching.summaryBg} ${SETTINGS_ACCORDION_THEMES.subtitleFetching.titleText}`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Sliders
                                        className={`h-4 w-4 ${SETTINGS_ACCORDION_THEMES.subtitleFetching.iconText}`}
                                      />
                                      <span>Subtitle Fetch &amp; Automation Settings</span>
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] ${SETTINGS_ACCORDION_THEMES.subtitleFetching.badgeBg}`}
                                      >
                                        Fetch &amp; Pacing
                                      </Badge>
                                    </div>
                                    <ChevronDown className="h-4 w-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                                  </summary>
                                  <div
                                    className="p-3 pt-0 border-t border-border/40 space-y-3"
                                    data-testid="settings-subtitle-fetching-container"
                                  >
                                    <div className="pt-2">
                                      <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                                        Subtitle Request Pacing &amp; Language Automation
                                      </h3>
                                      <p className="text-xs text-muted-foreground">
                                        Configure request frequency windows and automatic speech
                                        actions for loaded subtitles.
                                      </p>
                                    </div>

                                    <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                      <div className="space-y-0.5">
                                        <label
                                          htmlFor="settings-fetch-window-seconds-input"
                                          className="text-xs font-medium text-foreground cursor-pointer"
                                        >
                                          Subtitle fetch window pacing
                                        </label>
                                        <div className="text-[11px] text-muted-foreground">
                                          Never try to fetch more than 1 subtitle within this window
                                          frame (seconds)
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="number"
                                          id="settings-fetch-window-seconds-input"
                                          data-testid="settings-fetch-window-seconds-input"
                                          min={1}
                                          max={60}
                                          value={fetchWindowSeconds}
                                          onChange={(e) => {
                                            const val = Math.max(
                                              1,
                                              parseInt(e.target.value, 10) || 1,
                                            );
                                            setFetchWindowSecondsState(val);
                                            setSubtitleFetchWindowSeconds(val);
                                            subtitleRequestQueue.setWindowSeconds(val);
                                          }}
                                          className="w-16 rounded border border-input bg-background px-2 py-1 text-xs text-right"
                                        />
                                        <span className="text-xs text-muted-foreground">sec</span>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                      <div className="space-y-0.5">
                                        <label
                                          htmlFor="settings-auto-speak-on-fetch-toggle"
                                          className="text-xs font-medium text-foreground cursor-pointer"
                                        >
                                          Auto speak language upon fetching
                                        </label>
                                        <div className="text-[11px] text-muted-foreground">
                                          Automatically enable the "Speak" checkbox for languages
                                          when their subtitles are loaded
                                        </div>
                                      </div>
                                      <input
                                        type="checkbox"
                                        id="settings-auto-speak-on-fetch-toggle"
                                        data-testid="settings-auto-speak-on-fetch-toggle"
                                        checked={autoSpeakOnFetch}
                                        onChange={(e) => {
                                          setAutoSpeakOnFetch(e.target.checked);
                                          setAutoSpeakOnFetchSetting(e.target.checked);
                                        }}
                                        className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                      />
                                    </div>

                                    <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                      <div className="space-y-0.5">
                                        <label
                                          htmlFor="settings-speak-language-name-on-fetch-toggle"
                                          className="text-xs font-medium text-foreground cursor-pointer"
                                        >
                                          TTS-play language name upon fetching
                                        </label>
                                        <div className="text-[11px] text-muted-foreground">
                                          When a new subtitle is fetched, speak aloud the name of
                                          the language used to fetch
                                        </div>
                                      </div>
                                      <input
                                        type="checkbox"
                                        id="settings-speak-language-name-on-fetch-toggle"
                                        data-testid="settings-speak-language-name-on-fetch-toggle"
                                        checked={speakLanguageNameOnFetch}
                                        onChange={(e) => {
                                          setSpeakLanguageNameOnFetchState(e.target.checked);
                                          setSpeakLanguageNameOnFetchSetting(e.target.checked);
                                        }}
                                        className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                      />
                                    </div>
                                  </div>
                                </details>

                                {/* Settings Footer: Demo Mode Caption Limitation Note */}
                                {!isAndroid && (
                                  <footer
                                    data-testid="settings-footer"
                                    className="mt-4 pt-3 border-t border-border/50"
                                  >
                                    <div
                                      data-testid="demo-languages-disclaimer"
                                      className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1 shadow-xs"
                                    >
                                      <div className="flex items-center gap-1.5 font-semibold">
                                        <Info className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                        <span>Demo Mode Caption Limitation Note</span>
                                      </div>
                                      <p className="text-[11px] leading-relaxed">
                                        In this web demonstration, authentic subtitle captions are
                                        strictly limited to the verified fixture files for example
                                        video{" "}
                                        <code className="font-mono font-semibold">L2Ryrr6txwA</code>{" "}
                                        (available in English, Hebrew, Arabic, Spanish, Italian,
                                        Russian, and Portuguese). In native Android mode, caption
                                        streams for any YouTube video are intercepted dynamically
                                        during playback.
                                      </p>
                                    </div>
                                  </footer>
                                )}
                              </div>
                            )}

                            {panelId === "library" && (
                              <VideoLibraryPanel
                                currentVideoId={videoId}
                                onSelectVideo={handleSelectLibraryVideo}
                                onClearVideoCache={(clearedId) => {
                                  if (clearedId === videoId) {
                                    setTracks(null);
                                    setObservedUrl("");
                                    subtitleRequestQueue.resetVideo(clearedId);
                                  }
                                }}
                                onFetchFromScratch={(scratchId, scratchUrl) => {
                                  clearVideoSubtitleCache(scratchId);
                                  subtitleRequestQueue.resetVideo(scratchId);
                                  if (scratchId === videoId) {
                                    setTracks(null);
                                    setObservedUrl("");
                                    if (isAndroid) {
                                      void fetchFavoriteLanguageSubtitles(targetLanguages);
                                    }
                                  } else {
                                    handleSelectLibraryVideo(scratchId, scratchUrl);
                                  }
                                }}
                              />
                            )}

                            {panelId === "charsRemoval" && specialCharactersRemovalPanel}

                            {panelId === "parser" && (
                              <div className="space-y-4">
                                {/* Interactive Timing & Punctuation Splitting Lab (Hidden by default in Fast Mode) */}
                                {timingLabEnabled && (
                                  <ParserTimingLab
                                    tracks={tracks}
                                    baseLanguage={baseLanguage}
                                    selectedCriteria={selectedCriteria}
                                    criteriaSettings={criteriaSettings}
                                    onApplyCriteria={handleApplyPreset}
                                    onUpdateGroupSettings={handleUpdateGroupSettings}
                                  />
                                )}

                                {/* Presets Header */}
                                <div>
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                                      Alignment Presets
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      Quick combinations
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {PARSER_PRESETS.map((preset) => {
                                      const isPresetActive =
                                        preset.criteria.length === selectedCriteria.length &&
                                        preset.criteria.every((c) => selectedCriteria.includes(c));
                                      return (
                                        <Button
                                          key={preset.id}
                                          type="button"
                                          size="sm"
                                          variant={isPresetActive ? "default" : "outline"}
                                          className="h-7 text-xs px-2.5"
                                          onClick={() =>
                                            handleApplyPreset(preset.criteria, preset.id)
                                          }
                                          title={preset.desc}
                                        >
                                          {preset.name}
                                        </Button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Accumulative Criteria Section */}
                                <div>
                                  <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-1.5">
                                      <label className="text-xs font-semibold text-foreground uppercase tracking-wider">
                                        Accumulative Division Criteria (Multi-Select)
                                      </label>
                                      <button
                                        type="button"
                                        data-testid="help-btn-criteria-overview"
                                        onClick={() =>
                                          setExpandedHelp((prev) => ({
                                            ...prev,
                                            overview: !prev.overview,
                                          }))
                                        }
                                        className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
                                        title="More info"
                                        aria-label="More info about division criteria"
                                      >
                                        ?
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap justify-end">
                                      <span className="text-xs font-medium text-primary">
                                        {selectedCriteria.length} criteria active
                                      </span>
                                      <Button
                                        type="button"
                                        variant={allPunctuationEnabled ? "default" : "outline"}
                                        size="sm"
                                        aria-pressed={allPunctuationEnabled}
                                        data-testid="criteria-check-all-punctuation-btn"
                                        className="h-6 text-[11px] px-2 gap-1"
                                        onClick={handleCheckAllPunctuation}
                                        title="Check on all punctuation splitting options"
                                      >
                                        <CheckCheck className="h-3 w-3" />
                                        <span>All punctuation</span>
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 text-[11px] px-2 text-muted-foreground hover:text-foreground"
                                        onClick={handleResetGroupSettings}
                                        title="Reset all criteria inner settings to default"
                                      >
                                        <RotateCcw className="h-3 w-3 mr-1" />
                                        Reset settings
                                      </Button>
                                    </div>
                                  </div>
                                  {expandedHelp.overview && (
                                    <p
                                      data-testid="help-text-criteria-overview"
                                      className="text-xs text-muted-foreground mb-3 bg-muted/20 p-2 rounded border border-border/40"
                                    >
                                      Select multiple criteria accumulatively to divide subtitles
                                      into separated, translatable sections of related sentences and
                                      cohesive context.
                                    </p>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {PARSER_CRITERIA.map((crit) => {
                                      const isChecked = selectedCriteria.includes(crit.id);
                                      const isExpanded = expandedSettingsGroup === crit.id;
                                      const isHelpOpen = Boolean(expandedHelp[crit.id]);
                                      return (
                                        <div
                                          key={crit.id}
                                          className={`rounded-lg border transition-all ${
                                            isChecked
                                              ? "border-primary/60 bg-primary/5 text-foreground shadow-xs"
                                              : "border-border/70 hover:border-border hover:bg-muted/40 text-muted-foreground"
                                          }`}
                                        >
                                          <div
                                            onClick={() => handleToggleCriterion(crit.id)}
                                            className="p-2.5 cursor-pointer flex items-start gap-2.5"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={() => handleToggleCriterion(crit.id)}
                                              onClick={(e) => e.stopPropagation()}
                                              aria-label={`${crit.name} criterion`}
                                              data-testid={`toggle-parser-criterion-${crit.id}`}
                                              className="mt-0.5 rounded border-muted-foreground/40 text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                                            />
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center justify-between gap-1 flex-wrap">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                  <span
                                                    className={`text-xs font-semibold ${isChecked ? "text-foreground" : "text-foreground/80"}`}
                                                  >
                                                    {crit.name}
                                                  </span>
                                                  <Badge
                                                    variant={isChecked ? "default" : "outline"}
                                                    className="text-[10px] h-4 px-1.5 py-0 font-normal"
                                                  >
                                                    {crit.badge}
                                                  </Badge>
                                                  <button
                                                    type="button"
                                                    data-testid={`help-btn-${crit.id}`}
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setExpandedHelp((prev) => ({
                                                        ...prev,
                                                        [crit.id]: !prev[crit.id],
                                                      }));
                                                    }}
                                                    className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
                                                    title="More info"
                                                    aria-label={`More info about ${crit.name}`}
                                                  >
                                                    ?
                                                  </button>
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setExpandedSettingsGroup(
                                                      isExpanded ? null : crit.id,
                                                    );
                                                  }}
                                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                                                    isExpanded
                                                      ? "bg-primary text-primary-foreground font-medium"
                                                      : "bg-muted/70 hover:bg-muted text-muted-foreground hover:text-foreground"
                                                  }`}
                                                  title="Toggle inner settings for this criteria group"
                                                >
                                                  <SlidersHorizontal className="h-3 w-3" />
                                                  <span>Settings</span>
                                                  {isExpanded ? (
                                                    <ChevronUp className="h-3 w-3" />
                                                  ) : (
                                                    <ChevronDown className="h-3 w-3" />
                                                  )}
                                                </button>
                                              </div>
                                              {isHelpOpen && (
                                                <p
                                                  data-testid={`help-text-${crit.id}`}
                                                  className="text-[11px] leading-tight text-muted-foreground mt-1 bg-muted/30 p-1.5 rounded border border-border/40"
                                                >
                                                  {crit.desc}
                                                </p>
                                              )}
                                            </div>
                                          </div>

                                          {/* Inner Settings Panel for this Group */}
                                          {isExpanded && (
                                            <div
                                              onClick={(e) => e.stopPropagation()}
                                              className="px-3 pb-3 pt-2 border-t border-border/60 bg-background/90 rounded-b-lg space-y-2.5 text-xs text-foreground"
                                            >
                                              <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                                                <span className="font-semibold text-[11px] text-muted-foreground uppercase tracking-wider">
                                                  {crit.name} Inner Settings
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleUpdateGroupSettings(
                                                      crit.id,
                                                      DEFAULT_CRITERIA_SETTINGS[crit.id] as never,
                                                    )
                                                  }
                                                  className="text-[10px] text-muted-foreground hover:text-foreground underline"
                                                >
                                                  Reset this group
                                                </button>
                                              </div>

                                              {crit.id === "sentence" && (
                                                <div className="space-y-2">
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={
                                                        criteriaSettings.sentence.includeCommas
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("sentence", {
                                                          includeCommas: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Split on secondary clauses (commas,
                                                      semicolons, colons)
                                                    </span>
                                                  </label>
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={
                                                        criteriaSettings.sentence.splitIntraCue
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("sentence", {
                                                          splitIntraCue: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Split sentences inside a subtitle cue
                                                    </span>
                                                  </label>
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] text-muted-foreground">
                                                      Minimum words per sentence:
                                                    </span>
                                                    <input
                                                      type="number"
                                                      min={1}
                                                      max={10}
                                                      value={criteriaSettings.sentence.minWords}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("sentence", {
                                                          minWords: Math.max(
                                                            1,
                                                            parseInt(e.target.value) || 1,
                                                          ),
                                                        })
                                                      }
                                                      className="h-6 w-14 rounded border border-input bg-background px-1.5 text-xs text-right"
                                                    />
                                                  </div>
                                                </div>
                                              )}

                                              {crit.id === "pause" && (
                                                <div className="space-y-2">
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Silence gap threshold:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {criteriaSettings.pause.minPauseMs} ms
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={200}
                                                      max={1500}
                                                      step={50}
                                                      value={criteriaSettings.pause.minPauseMs}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("pause", {
                                                          minPauseMs: parseInt(e.target.value),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Cue snap proximity:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {criteriaSettings.pause.snapToleranceMs} ms
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={400}
                                                      max={2000}
                                                      step={100}
                                                      value={criteriaSettings.pause.snapToleranceMs}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("pause", {
                                                          snapToleranceMs: parseInt(e.target.value),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                </div>
                                              )}

                                              {crit.id === "punctVote" && (
                                                <div className="space-y-2">
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] text-muted-foreground">
                                                      Minimum agreeing tracks:
                                                    </span>
                                                    <select
                                                      value={
                                                        criteriaSettings.punctVote.minTrackVotes
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("punctVote", {
                                                          minTrackVotes: parseInt(e.target.value),
                                                        })
                                                      }
                                                      className="h-6 rounded border border-input bg-background px-1.5 text-xs"
                                                    >
                                                      <option value={1}>1 track (any mark)</option>
                                                      <option value={2}>
                                                        2 tracks (agreement)
                                                      </option>
                                                      <option value={3}>
                                                        3 tracks (consensus)
                                                      </option>
                                                    </select>
                                                  </div>
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Cluster proximity window:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {
                                                          criteriaSettings.punctVote
                                                            .clusterToleranceMs
                                                        }{" "}
                                                        ms
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={200}
                                                      max={1200}
                                                      step={50}
                                                      value={
                                                        criteriaSettings.punctVote
                                                          .clusterToleranceMs
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("punctVote", {
                                                          clusterToleranceMs: parseInt(
                                                            e.target.value,
                                                          ),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                </div>
                                              )}

                                              {crit.id === "consensus" && (
                                                <div className="space-y-2">
                                                  <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] text-muted-foreground">
                                                      Required track alignment:
                                                    </span>
                                                    <select
                                                      value={
                                                        criteriaSettings.consensus.majorityRatio
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("consensus", {
                                                          majorityRatio: parseFloat(e.target.value),
                                                        })
                                                      }
                                                      className="h-6 rounded border border-input bg-background px-1.5 text-xs"
                                                    >
                                                      <option value={0.33}>
                                                        33% (any 2+ tracks)
                                                      </option>
                                                      <option value={0.5}>50% (majority)</option>
                                                      <option value={0.66}>
                                                        66% (supermajority)
                                                      </option>
                                                    </select>
                                                  </div>
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Proximity window:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {
                                                          criteriaSettings.consensus
                                                            .clusterToleranceMs
                                                        }{" "}
                                                        ms
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={200}
                                                      max={800}
                                                      step={50}
                                                      value={
                                                        criteriaSettings.consensus
                                                          .clusterToleranceMs
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("consensus", {
                                                          clusterToleranceMs: parseInt(
                                                            e.target.value,
                                                          ),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                </div>
                                              )}

                                              {crit.id === "cue" && (
                                                <div className="space-y-2">
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={criteriaSettings.cue.splitAllTracks}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("cue", {
                                                          splitAllTracks: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Split on cue starts from all parallel tracks
                                                    </span>
                                                  </label>
                                                </div>
                                              )}

                                              {crit.id === "anchors" && (
                                                <div className="space-y-1.5">
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={
                                                        criteriaSettings.anchors.matchNumbers
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("anchors", {
                                                          matchNumbers: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Match numbers and digits
                                                    </span>
                                                  </label>
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={
                                                        criteriaSettings.anchors.matchProperNouns
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("anchors", {
                                                          matchProperNouns: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Match capitalized proper nouns
                                                    </span>
                                                  </label>
                                                  <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                      type="checkbox"
                                                      checked={
                                                        criteriaSettings.anchors
                                                          .requireStrictMultiTrack
                                                      }
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("anchors", {
                                                          requireStrictMultiTrack: e.target.checked,
                                                        })
                                                      }
                                                      className="rounded border-border text-primary h-3.5 w-3.5"
                                                    />
                                                    <span className="text-[11px]">
                                                      Strict: require anchor in all tracks
                                                    </span>
                                                  </label>
                                                </div>
                                              )}

                                              {crit.id === "window" && (
                                                <div className="space-y-2">
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Minimum section length:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {(
                                                          criteriaSettings.window.minSectionMs /
                                                          1000
                                                        ).toFixed(1)}
                                                        s
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={800}
                                                      max={4000}
                                                      step={200}
                                                      value={criteriaSettings.window.minSectionMs}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("window", {
                                                          minSectionMs: parseInt(e.target.value),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                  <div>
                                                    <div className="flex justify-between text-[11px] mb-1">
                                                      <span className="text-muted-foreground">
                                                        Maximum section length:
                                                      </span>
                                                      <span className="font-semibold text-primary">
                                                        {(
                                                          criteriaSettings.window.maxSectionMs /
                                                          1000
                                                        ).toFixed(0)}
                                                        s
                                                      </span>
                                                    </div>
                                                    <input
                                                      type="range"
                                                      min={6000}
                                                      max={24000}
                                                      step={1000}
                                                      value={criteriaSettings.window.maxSectionMs}
                                                      onChange={(e) =>
                                                        handleUpdateGroupSettings("window", {
                                                          maxSectionMs: parseInt(e.target.value),
                                                        })
                                                      }
                                                      className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                    />
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Status & Summary */}
                                <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-muted-foreground">
                                  <div>
                                    Sections:{" "}
                                    <span className="font-semibold text-foreground">
                                      {rows.length} translatable sections
                                    </span>{" "}
                                    · Timing base:{" "}
                                    <span className="font-semibold text-foreground">
                                      {baseLanguage
                                        ? getLanguageMeta(baseLanguage).name
                                        : "None (waiting for captions)"}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
                                    <button
                                      type="button"
                                      data-testid="help-btn-parser-summary"
                                      onClick={() =>
                                        setExpandedHelp((prev) => ({
                                          ...prev,
                                          summary: !prev.summary,
                                        }))
                                      }
                                      className="w-4 h-4 rounded-full border border-muted-foreground/30 text-muted-foreground hover:text-foreground inline-flex items-center justify-center text-[10px] font-bold"
                                      title="More info"
                                      aria-label="More info about parser status"
                                    >
                                      ?
                                    </button>
                                    {expandedHelp.summary && (
                                      <span data-testid="help-text-parser-summary">
                                        Cuts accumulate at sentence marks, breath pauses & alignment
                                        consensus
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}

                            {panelId === "languages" && (
                              <>
                                <div
                                  id="stage-2-learning-goals-card"
                                  data-testid="stage-2-learning-goals-card"
                                  className="min-w-0 max-w-full rounded-xl border-2 border-primary/30 bg-primary/5 p-3.5 space-y-3 mb-4 shadow-sm [overflow-anchor:none]"
                                >
                                  <div className="flex items-center justify-between border-b border-primary/20 pb-2">
                                    <div className="flex items-center gap-2">
                                      <Sparkles className="h-4 w-4 text-primary" />
                                      <h3 className="font-semibold text-xs text-foreground uppercase tracking-wider">
                                        Stage 1: Learning Goals
                                      </h3>
                                    </div>
                                    <span className="text-[10px] font-mono font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full flex items-center gap-1">
                                      <Filter className="h-3 w-3" />
                                      <span>1 / 4</span>
                                    </span>
                                  </div>

                                  {/* Active Profile Name & Switcher set on top */}
                                  <div
                                    id="stage-2-top-profile-container"
                                    data-testid="stage-2-top-profile-container"
                                    className="flex flex-wrap items-center justify-between gap-2 bg-card/85 p-2.5 rounded-lg border border-primary/25 shadow-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
                                        <Sliders className="h-4 w-4" />
                                      </div>
                                      <div className="flex flex-col min-w-0">
                                        <span
                                          data-testid="stage-2-profile-top-label"
                                          className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                                        >
                                          Profile Name:
                                        </span>
                                        <span
                                          data-testid="stage-2-active-profile-name"
                                          className="font-bold text-xs sm:text-sm text-foreground truncate"
                                          title={
                                            storedCompositions.find(
                                              (c) => c.id === activeRatioCompositionId,
                                            )?.name || "Standard (Even)"
                                          }
                                        >
                                          {storedCompositions.find(
                                            (c) => c.id === activeRatioCompositionId,
                                          )?.name || "Standard (Even)"}
                                        </span>
                                      </div>
                                    </div>
                                    <LanguageRatioCompositionSelector
                                      activeCompositionId={activeRatioCompositionId}
                                      onSelectComposition={handleSelectRatioComposition}
                                      onSaveProfile={handleSaveComposition}
                                      onUpdateProfile={handleUpdateRatioComposition}
                                      onDuplicateProfile={handleDuplicateRatioComposition}
                                      onDeleteProfile={handleDeleteRatioComposition}
                                      compositions={storedCompositions}
                                    />
                                  </div>

                                  {(() => {
                                    const learningLangCodes = Array.from(
                                      new Set(
                                        [baseLanguage, primaryTtsLang, ...targetLanguages].filter(
                                          (code): code is string => Boolean(code),
                                        ),
                                      ),
                                    );
                                    const orderedLearningCodes = [...learningLangCodes].sort(
                                      (a, b) => {
                                        const ia = languageOrder.indexOf(a);
                                        const ib = languageOrder.indexOf(b);
                                        if (ia >= 0 && ib >= 0) return ia - ib;
                                        if (ia >= 0) return -1;
                                        if (ib >= 0) return 1;
                                        return 0;
                                      },
                                    );
                                    const blacklistDisplayCodes = Array.from(
                                      new Set(
                                        [...orderedLearningCodes, ...ttsBlacklist].filter(Boolean),
                                      ),
                                    );
                                    const activeLearningVideoBarIndex = getVideoBarIndex(
                                      orderedLearningCodes,
                                      ttsLanguageOrders,
                                      sectionOrder,
                                    );
                                    const handleSetLearningVideoBarPosition = (
                                      newIndex: number,
                                    ) => {
                                      const {
                                        sectionOrder: nextSectionOrder,
                                        languageOrders: nextLanguageOrders,
                                      } = updatePrecedenceFromVideoBarIndex(
                                        orderedLearningCodes,
                                        newIndex,
                                      );
                                      handleSectionOrderChange(nextSectionOrder);
                                      for (const [code, ord] of Object.entries(
                                        nextLanguageOrders,
                                      )) {
                                        handleTtsLanguageOrderChange(code, ord);
                                      }
                                    };
                                    const learningCodesKey = orderedLearningCodes.join(",");
                                    const blacklistKey = blacklistDisplayCodes.join(",");

                                    return (
                                      <div className="space-y-2 text-xs">
                                        <WordOrSentenceLangSelect
                                          value={wordTranslationLang}
                                          subtitlesBaseLang={baseLanguage}
                                          subtitlesBaseLangName={baseLanguageName}
                                          prioritizedLanguages={orderedLearningCodes.map(
                                            (code) => ({
                                              code,
                                              name:
                                                LANGS.find((l) => l.code === code)?.name ||
                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                  (l) => l.code === code,
                                                )?.name ||
                                                code.toUpperCase(),
                                            }),
                                          )}
                                          onChange={handleSetWordTranslationLang}
                                          testId="word-or-sentence-lang"
                                        />
                                        {/* 1. Language Targets (Approve Favorite Languages to Learn) */}
                                        <LearningGoalAccordion
                                          id="approved-languages"
                                          title="Language Targets"
                                          icon={<BookOpen className="h-3.5 w-3.5 text-primary" />}
                                          badge={
                                            <span className="text-muted-foreground text-[10px] font-mono truncate max-w-full sm:max-w-44 block">
                                              {targetLanguages.join(", ") || "None"}
                                            </span>
                                          }
                                          defaultOpen={false}
                                          autoTimeout={false}
                                        >
                                          <MemoBlock
                                            deps={[
                                              favoriteLanguages,
                                              targetLanguages,
                                              showStage2AddList,
                                              stage2AddFavoriteFilter,
                                              stage2FilteredAddCatalog,
                                              showAllStage2Matches,
                                            ]}
                                          >
                                            {() => (
                                              <div
                                                id="stage-2-approved-languages-container"
                                                data-testid="stage-2-approved-languages-container"
                                                className="space-y-2"
                                              >
                                                <div className="flex flex-col space-y-1 max-h-48 overflow-y-auto divide-y divide-border/40 border border-border/50 rounded-md bg-background/60 p-1 [overflow-anchor:none]">
                                                  {(favoriteLanguages.length > 0
                                                    ? Array.from(new Set(favoriteLanguages))
                                                    : [
                                                        "en",
                                                        "es",
                                                        "he",
                                                        "ar",
                                                        "fr",
                                                        "de",
                                                        "it",
                                                        "ru",
                                                        "pt",
                                                      ]
                                                  ).map((code, idx) => {
                                                    const isSelected =
                                                      targetLanguages.includes(code);
                                                    const meta =
                                                      LANGS.find((l) => l.code === code) ||
                                                      SUPPORTED_LANGUAGES_CATALOG.find(
                                                        (l) => l.code === code,
                                                      );
                                                    return (
                                                      <div
                                                        key={`${code}-${idx}`}
                                                        className={`flex items-center justify-between px-2 py-1 text-xs transition-colors rounded ${
                                                          isSelected
                                                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium"
                                                            : "text-muted-foreground hover:bg-muted/40"
                                                        }`}
                                                      >
                                                        <button
                                                          type="button"
                                                          data-testid={`stage-2-learning-lang-${code}`}
                                                          onClick={() => {
                                                            if (isSelected) {
                                                              handleTargetLanguagesChange(
                                                                targetLanguages.filter(
                                                                  (c) => c !== code,
                                                                ),
                                                              );
                                                            } else {
                                                              handleTargetLanguagesChange([
                                                                ...targetLanguages,
                                                                code,
                                                              ]);
                                                            }
                                                          }}
                                                          className="inline-flex items-center gap-2 cursor-pointer flex-1 text-left"
                                                          title={
                                                            isSelected
                                                              ? `Unselect ${meta?.name || code}`
                                                              : `Select ${meta?.name || code}`
                                                          }
                                                        >
                                                          {isSelected ? (
                                                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                          ) : (
                                                            <Plus className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                          )}
                                                          <span>{meta?.name || code}</span>
                                                          <span className="text-[10px] opacity-70 font-mono">
                                                            ({code})
                                                          </span>
                                                        </button>
                                                        {favoriteLanguages.includes(code) && (
                                                          <button
                                                            type="button"
                                                            data-testid={`stage-2-remove-fav-${code}`}
                                                            onClick={(e) => {
                                                              e.stopPropagation();
                                                              const nextFavs =
                                                                favoriteLanguages.filter(
                                                                  (c) => c !== code,
                                                                );
                                                              handleUpdateFavoriteLanguages(
                                                                nextFavs,
                                                              );
                                                              handleTargetLanguagesChange(
                                                                targetLanguages.filter(
                                                                  (c) => c !== code,
                                                                ),
                                                              );
                                                            }}
                                                            className="hover:text-destructive hover:bg-destructive/10 rounded-full h-4 w-4 inline-flex items-center justify-center text-[12px] leading-none text-muted-foreground/70 hover:text-destructive transition ml-1 cursor-pointer"
                                                            title={`Remove ${meta?.name || code} from favorites`}
                                                            aria-label={`Remove ${meta?.name || code} from favorites`}
                                                          >
                                                            <X className="h-3 w-3" />
                                                          </button>
                                                        )}
                                                      </div>
                                                    );
                                                  })}
                                                </div>

                                                {/* Extend Favorite Languages Control - Stage 2 in-place (manual selection, no auto-add) */}
                                                <div
                                                  id="stage-2-extend-favorites-container"
                                                  data-testid="stage-2-extend-favorites-container"
                                                  className="pt-2 border-t border-border/50 mt-1.5 space-y-1.5"
                                                >
                                                  <div className="flex items-center justify-between text-xs">
                                                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                                                      <PlusCircle className="h-3.5 w-3.5 text-primary" />
                                                      <span>Add Language</span>
                                                    </span>
                                                    <button
                                                      type="button"
                                                      data-testid="stage-2-browse-languages-btn"
                                                      onClick={() =>
                                                        setShowStage2AddList((prev) => !prev)
                                                      }
                                                      className="text-[11px] text-primary hover:underline cursor-pointer"
                                                    >
                                                      {showStage2AddList ||
                                                      stage2AddFavoriteFilter.trim()
                                                        ? "Hide List"
                                                        : `Browse (${stage2FilteredAddCatalog.length})`}
                                                    </button>
                                                  </div>
                                                  <div className="flex items-center gap-1.5">
                                                    <input
                                                      type="text"
                                                      id="stage-2-filter-languages-input"
                                                      data-testid="stage-2-filter-languages-input"
                                                      placeholder="Filter languages, then click to select…"
                                                      value={stage2AddFavoriteFilter}
                                                      onChange={(e) => {
                                                        setStage2AddFavoriteFilter(e.target.value);
                                                        setShowAllStage2Matches(false);
                                                        if (e.target.value.trim()) {
                                                          setShowStage2AddList(true);
                                                        }
                                                      }}
                                                      className="rounded border border-input bg-background px-2.5 py-1 text-xs w-full sm:w-64 focus:outline-none focus:ring-1 focus:ring-primary"
                                                    />
                                                    {stage2AddFavoriteFilter && (
                                                      <button
                                                        type="button"
                                                        data-testid="stage-2-clear-filter-btn"
                                                        onClick={() => {
                                                          setStage2AddFavoriteFilter("");
                                                          setShowAllStage2Matches(false);
                                                        }}
                                                        className="text-[11px] text-muted-foreground hover:text-foreground px-2 py-0.5 rounded border border-border shrink-0 cursor-pointer"
                                                        title="Clear filter"
                                                      >
                                                        Clear
                                                      </button>
                                                    )}
                                                  </div>
                                                  <div
                                                    id="stage-2-languages-datalist"
                                                    data-testid="stage-2-languages-datalist"
                                                    role="listbox"
                                                    aria-label="Filtered languages list for manual selection"
                                                    className={
                                                      stage2AddFavoriteFilter.trim() ||
                                                      showStage2AddList
                                                        ? "flex flex-col space-y-1 max-h-36 overflow-y-auto pt-0.5 border border-border/50 rounded-md p-1 bg-background/70"
                                                        : "hidden"
                                                    }
                                                  >
                                                    {(stage2AddFavoriteFilter.trim() ||
                                                      showStage2AddList) && (
                                                      <>
                                                        {stage2FilteredAddCatalog.length === 0 ? (
                                                          <span className="text-[11px] text-muted-foreground px-2 py-1 italic">
                                                            No matching languages found.
                                                          </span>
                                                        ) : (
                                                          (showAllStage2Matches
                                                            ? stage2FilteredAddCatalog
                                                            : stage2FilteredAddCatalog.slice(0, 20)
                                                          ).map((c) => (
                                                            <button
                                                              key={c.code}
                                                              type="button"
                                                              role="option"
                                                              aria-selected={false}
                                                              data-testid={`stage-2-add-lang-item-${c.code}`}
                                                              onClick={() => {
                                                                const nextFavs = [
                                                                  ...favoriteLanguages,
                                                                  c.code,
                                                                ];
                                                                handleUpdateFavoriteLanguages(
                                                                  nextFavs,
                                                                );
                                                                if (
                                                                  !targetLanguages.includes(c.code)
                                                                ) {
                                                                  handleTargetLanguagesChange([
                                                                    ...targetLanguages,
                                                                    c.code,
                                                                  ]);
                                                                }
                                                                setStage2AddFavoriteFilter("");
                                                              }}
                                                              className="inline-flex items-center justify-between gap-1.5 rounded bg-secondary/70 hover:bg-primary/20 text-foreground px-2 py-1 text-xs border border-border/70 cursor-pointer transition-colors text-left"
                                                            >
                                                              <span className="inline-flex items-center gap-1.5">
                                                                <Plus className="h-3 w-3 text-primary shrink-0" />
                                                                <span>{c.name}</span>
                                                              </span>
                                                              <span className="text-[10px] text-muted-foreground font-mono">
                                                                ({c.code})
                                                              </span>
                                                            </button>
                                                          ))
                                                        )}
                                                        {!showAllStage2Matches &&
                                                          stage2FilteredAddCatalog.length > 20 && (
                                                            <button
                                                              type="button"
                                                              data-testid="stage-2-show-all-languages-btn"
                                                              onClick={() =>
                                                                setShowAllStage2Matches(true)
                                                              }
                                                              className="text-[11px] text-primary hover:underline py-1 text-center cursor-pointer"
                                                            >
                                                              Show all{" "}
                                                              {stage2FilteredAddCatalog.length}{" "}
                                                              matches
                                                            </button>
                                                          )}
                                                      </>
                                                    )}
                                                  </div>
                                                </div>
                                              </div>
                                            )}
                                          </MemoBlock>
                                        </LearningGoalAccordion>

                                        {/* 2. Blacklisted Languages */}
                                        <div>
                                          <LearningGoalAccordion
                                            id="narration-blacklist"
                                            title={`2. Blacklisted Languages (${ttsBlacklist.length})`}
                                            icon={<VolumeX className="h-3.5 w-3.5 text-primary" />}
                                            badge={
                                              <span className="text-[10px] text-muted-foreground font-mono truncate max-w-full block">
                                                {ttsBlacklist.length > 0
                                                  ? `${ttsBlacklist.join(", ")} (Skip sentence, allow word)`
                                                  : "Blacklisted (Skip sentence, allow word)"}
                                              </span>
                                            }
                                            defaultOpen={false}
                                            autoTimeout={false}
                                          >
                                            <MemoBlock deps={[blacklistKey, ttsBlacklist]}>
                                              {() => (
                                                <div
                                                  id="stage-2-blacklisted-languages-container"
                                                  data-testid="stage-2-ingredient-blacklist-section"
                                                  className="space-y-1.5"
                                                >
                                                  <div className="flex flex-col space-y-1">
                                                    {blacklistDisplayCodes.map((langCode, idx) => {
                                                      const meta =
                                                        LANGS.find((l) => l.code === langCode) ||
                                                        SUPPORTED_LANGUAGES_CATALOG.find(
                                                          (l) => l.code === langCode,
                                                        );
                                                      const isBlacklisted =
                                                        isLanguageTtsBlacklisted(
                                                          langCode,
                                                          ttsBlacklist,
                                                        );

                                                      return (
                                                        <div
                                                          key={`blacklist-${langCode}-${idx}`}
                                                          data-testid={`stage-2-blacklist-container-${langCode}`}
                                                          className="flex items-center justify-between gap-2 p-1.5 px-2.5 rounded-md bg-background/80 border border-border/60 text-xs"
                                                        >
                                                          <div className="flex items-center gap-2 min-w-0">
                                                            {isBlacklisted ? (
                                                              <VolumeX className="h-3.5 w-3.5 text-destructive shrink-0" />
                                                            ) : (
                                                              <Volume2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                                                            )}
                                                            <span className="font-medium text-foreground truncate">
                                                              {meta?.name || langCode.toUpperCase()}
                                                            </span>
                                                            <span className="text-[10px] text-muted-foreground font-mono">
                                                              ({langCode})
                                                            </span>
                                                          </div>

                                                          <button
                                                            type="button"
                                                            data-testid={`stage-2-toggle-blacklist-${langCode}`}
                                                            aria-label={`Toggle TTS sentence playback for ${meta?.name || langCode} (preserves word TTS)`}
                                                            title={
                                                              isBlacklisted
                                                                ? `Whitelisted (click to whitelist)`
                                                                : `Blacklist ${meta?.name || langCode}`
                                                            }
                                                            onClick={() =>
                                                              handleToggleTtsBlacklist(langCode)
                                                            }
                                                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                                                              isBlacklisted
                                                                ? "bg-destructive/15 text-destructive border-destructive/40 font-semibold"
                                                                : "bg-muted/60 text-muted-foreground hover:text-foreground border-border"
                                                            }`}
                                                          >
                                                            {isBlacklisted ? (
                                                              <>
                                                                <VolumeX className="h-3 w-3" />
                                                                <span>Muted</span>
                                                              </>
                                                            ) : (
                                                              <>
                                                                <Volume2 className="h-3 w-3 text-emerald-500" />
                                                                <span>Active</span>
                                                              </>
                                                            )}
                                                          </button>
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                              )}
                                            </MemoBlock>
                                          </LearningGoalAccordion>
                                        </div>

                                        {/* 3. Language Ratios & Narration */}
                                        <LearningGoalAccordion
                                          id="narration-ratios"
                                          title="3. Language Ratios & Narration"
                                          icon={<Sliders className="h-3.5 w-3.5 text-primary" />}
                                          badge={
                                            <span className="text-[10px] font-mono text-muted-foreground">
                                              {targetLanguages.length + 1} tracks
                                            </span>
                                          }
                                          defaultOpen={false}
                                          autoTimeout={false}
                                        >
                                          <MemoBlock
                                            deps={[
                                              activeRatioCompositionId,
                                              storedCompositions,
                                              learningCodesKey,
                                              activeLearningVideoBarIndex,
                                              ttsRatios,
                                              videoId,
                                              primaryTtsLang,
                                              baseLanguage,
                                              wordTranslationLang,
                                              baseLanguageName,
                                              zeroKnowledgeMap,
                                              pickWordStrategyState,
                                              pickWordStrategyTick,
                                              rates,
                                              ttsVolumes,
                                            ]}
                                          >
                                            {() => (
                                              <div
                                                id="stage-2-narration-ratios-container"
                                                data-testid="stage-2-narration-ratios-container"
                                                className="space-y-2 w-full"
                                              >
                                                <div className="flex items-center justify-end pb-1 border-b border-border/40">
                                                  <LanguageRatioCompositionSelector
                                                    activeCompositionId={activeRatioCompositionId}
                                                    onSelectComposition={
                                                      handleSelectRatioComposition
                                                    }
                                                    onSaveProfile={handleSaveComposition}
                                                    onUpdateProfile={handleUpdateRatioComposition}
                                                    onDuplicateProfile={
                                                      handleDuplicateRatioComposition
                                                    }
                                                    onDeleteProfile={handleDeleteRatioComposition}
                                                    compositions={storedCompositions}
                                                  />
                                                </div>
                                                <div
                                                  id="stage-2-language-ratios-container"
                                                  data-testid="stage-2-language-ratios-container"
                                                  className="space-y-2 pt-0.5"
                                                >
                                                  <div className="space-y-2">
                                                    {/* Ingredient 1: TTS-play ratio (slider control with plus/minus buttons on 2 edges) */}
                                                    <LearningGoalAccordion
                                                      id="narration-ratios-slider"
                                                      title="1. TTS Ratios"
                                                      icon={
                                                        <Gauge className="h-3.5 w-3.5 text-primary" />
                                                      }
                                                      defaultOpen={false}
                                                      autoTimeout={false}
                                                    >
                                                      <div
                                                        data-testid="stage-2-ingredient-ratios-section"
                                                        className="space-y-1.5"
                                                      >
                                                        <div className="flex flex-col space-y-1.5">
                                                          {orderedLearningCodes.map(
                                                            (langCode, idx) => {
                                                              const meta =
                                                                LANGS.find(
                                                                  (l) => l.code === langCode,
                                                                ) ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === langCode,
                                                                );
                                                              const currentRatio =
                                                                getLanguageTtsRatio(
                                                                  ttsRatios,
                                                                  langCode,
                                                                );

                                                              return (
                                                                <div
                                                                  key={`ratio-${langCode}-${idx}`}
                                                                  data-testid={`stage-2-ratio-row-${langCode}`}
                                                                  className="p-2 rounded-md bg-background/80 border border-border/60 space-y-1.5"
                                                                >
                                                                  <div
                                                                    data-testid={`stage-2-ratio-slider-container-${langCode}`}
                                                                    className="space-y-1.5"
                                                                  >
                                                                    <div className="flex items-center justify-between text-xs">
                                                                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                                        <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                        <span>
                                                                          {meta?.name ||
                                                                            langCode.toUpperCase()}
                                                                        </span>
                                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                                          ({langCode})
                                                                        </span>
                                                                      </div>
                                                                      <span
                                                                        data-testid={`stage-2-ratio-display-${langCode}`}
                                                                        className="font-mono text-xs font-bold text-primary"
                                                                      >
                                                                        1:{currentRatio}
                                                                      </span>
                                                                    </div>

                                                                    <div className="flex items-center gap-1.5">
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-ratio-decrement-${langCode}`}
                                                                        aria-label={`Decrease ratio for ${meta?.name || langCode}`}
                                                                        title="Decrease ratio by 1"
                                                                        disabled={currentRatio <= 1}
                                                                        onClick={() => {
                                                                          const nextRatio =
                                                                            Math.max(
                                                                              1,
                                                                              currentRatio - 1,
                                                                            );
                                                                          const next = {
                                                                            ...ttsRatios,
                                                                            [langCode]: nextRatio,
                                                                          };
                                                                          setTtsRatios(next);
                                                                          saveTtsRatioPreference(
                                                                            langCode,
                                                                            nextRatio,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRatios: {
                                                                                  [langCode]:
                                                                                    nextRatio,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Minus className="h-3 w-3" />
                                                                      </Button>

                                                                      <input
                                                                        type="range"
                                                                        min={1}
                                                                        max={20}
                                                                        step={1}
                                                                        value={currentRatio}
                                                                        data-testid={`stage-2-ratio-slider-${langCode}`}
                                                                        aria-label={`TTS ratio slider for ${meta?.name || langCode}`}
                                                                        onChange={(e) => {
                                                                          const val = Math.max(
                                                                            1,
                                                                            Math.min(
                                                                              20,
                                                                              Number(
                                                                                e.target.value,
                                                                              ),
                                                                            ),
                                                                          );
                                                                          const next = {
                                                                            ...ttsRatios,
                                                                            [langCode]: val,
                                                                          };
                                                                          setTtsRatios(next);
                                                                          saveTtsRatioPreference(
                                                                            langCode,
                                                                            val,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRatios: {
                                                                                  [langCode]: val,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="flex-1 h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                                      />

                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-ratio-increment-${langCode}`}
                                                                        aria-label={`Increase ratio for ${meta?.name || langCode}`}
                                                                        title="Increase ratio by 1"
                                                                        disabled={
                                                                          currentRatio >= 20
                                                                        }
                                                                        onClick={() => {
                                                                          const nextRatio =
                                                                            Math.min(
                                                                              20,
                                                                              currentRatio + 1,
                                                                            );
                                                                          const next = {
                                                                            ...ttsRatios,
                                                                            [langCode]: nextRatio,
                                                                          };
                                                                          setTtsRatios(next);
                                                                          saveTtsRatioPreference(
                                                                            langCode,
                                                                            nextRatio,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRatios: {
                                                                                  [langCode]:
                                                                                    nextRatio,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Plus className="h-3 w-3" />
                                                                      </Button>
                                                                    </div>

                                                                    {/* Quick Presets */}
                                                                    <div className="flex items-center gap-1 pt-0.5 overflow-x-auto">
                                                                      <span className="text-[9px] text-muted-foreground">
                                                                        Presets:
                                                                      </span>
                                                                      {[
                                                                        1, 2, 3, 4, 5, 7, 10, 15,
                                                                        20,
                                                                      ].map((ratioVal) => (
                                                                        <button
                                                                          key={ratioVal}
                                                                          type="button"
                                                                          data-testid={`stage-2-ratio-btn-${langCode}-${ratioVal}`}
                                                                          onClick={() => {
                                                                            const next = {
                                                                              ...ttsRatios,
                                                                              [langCode]: ratioVal,
                                                                            };
                                                                            setTtsRatios(next);
                                                                            saveTtsRatioPreference(
                                                                              langCode,
                                                                              ratioVal,
                                                                            );
                                                                            if (videoId)
                                                                              saveVideoSettings(
                                                                                videoId,
                                                                                {
                                                                                  ttsRatios: {
                                                                                    [langCode]:
                                                                                      ratioVal,
                                                                                  },
                                                                                },
                                                                              );
                                                                          }}
                                                                          className={`px-1.5 py-0.2 rounded text-[9px] font-mono transition-colors cursor-pointer ${
                                                                            currentRatio ===
                                                                            ratioVal
                                                                              ? "bg-primary text-primary-foreground font-bold shadow-xs"
                                                                              : "text-muted-foreground/70 hover:text-foreground bg-muted/30"
                                                                          }`}
                                                                          title={`Set ratio to 1:${ratioVal}`}
                                                                        >
                                                                          {ratioVal}
                                                                        </button>
                                                                      ))}
                                                                    </div>
                                                                  </div>
                                                                </div>
                                                              );
                                                            },
                                                          )}
                                                        </div>
                                                      </div>
                                                    </LearningGoalAccordion>

                                                    {/* Ingredient 2: Order of playing (together with the video-playing precedence bar) */}
                                                    <LearningGoalAccordion
                                                      id="narration-order"
                                                      title="2. Playback Order"
                                                      icon={
                                                        <ListOrdered className="h-3.5 w-3.5 text-primary" />
                                                      }
                                                      badge={
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                          {orderedLearningCodes.length} langs
                                                        </span>
                                                      }
                                                      defaultOpen={false}
                                                      autoTimeout={false}
                                                    >
                                                      <div
                                                        data-testid="stage-2-ingredient-order-section"
                                                        className="space-y-1.5"
                                                      >
                                                        <div className="flex flex-col space-y-1.5">
                                                          {activeLearningVideoBarIndex === 0 && (
                                                            <VideoPlaybackPrecedenceBar
                                                              currentPosition={0}
                                                              totalRecords={
                                                                orderedLearningCodes.length
                                                              }
                                                              onMoveUp={() =>
                                                                handleSetLearningVideoBarPosition(0)
                                                              }
                                                              onMoveDown={() =>
                                                                handleSetLearningVideoBarPosition(1)
                                                              }
                                                              onPlaceAtTop={() =>
                                                                handleSetLearningVideoBarPosition(0)
                                                              }
                                                              onPlaceAtBottom={() =>
                                                                handleSetLearningVideoBarPosition(
                                                                  orderedLearningCodes.length,
                                                                )
                                                              }
                                                            />
                                                          )}

                                                          {orderedLearningCodes.map(
                                                            (langCode, idx) => {
                                                              const isPrimary =
                                                                langCode === primaryTtsLang ||
                                                                (langCode === baseLanguage &&
                                                                  !primaryTtsLang);
                                                              const meta =
                                                                LANGS.find(
                                                                  (l) => l.code === langCode,
                                                                ) ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === langCode,
                                                                );

                                                              return (
                                                                <Fragment
                                                                  key={`order-${langCode}-${idx}`}
                                                                >
                                                                  <div
                                                                    data-testid={`stage-2-order-row-${langCode}`}
                                                                    className="flex items-center justify-between gap-2 p-1.5 px-2.5 rounded-md bg-background/80 border border-border/60"
                                                                  >
                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                      <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                      <span className="text-xs font-semibold text-foreground truncate">
                                                                        {idx + 1}.{" "}
                                                                        {meta?.name ||
                                                                          langCode.toUpperCase()}
                                                                      </span>
                                                                      <span className="text-[10px] text-muted-foreground font-mono">
                                                                        ({langCode})
                                                                      </span>
                                                                      {isPrimary && (
                                                                        <span
                                                                          data-testid={`stage-2-primary-badge-${langCode}`}
                                                                          className="bg-primary/20 text-primary border border-primary/40 px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider"
                                                                        >
                                                                          1x Source
                                                                        </span>
                                                                      )}
                                                                    </div>

                                                                    {/* Order controls */}
                                                                    <div
                                                                      data-testid={`stage-2-order-controls-${langCode}`}
                                                                      className="flex items-center gap-1 shrink-0"
                                                                    >
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground border border-border/50"
                                                                        disabled={idx === 0}
                                                                        onClick={() =>
                                                                          moveLanguage(langCode, -1)
                                                                        }
                                                                        title={`Move ${meta?.name || langCode} earlier`}
                                                                        aria-label={`Move ${meta?.name || langCode} earlier`}
                                                                        data-testid={`stage-2-btn-move-lang-up-${langCode}`}
                                                                      >
                                                                        <ChevronUp className="h-3.5 w-3.5" />
                                                                      </Button>
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-6 px-1.5 text-xs border ${
                                                                          activeLearningVideoBarIndex ===
                                                                          idx
                                                                            ? "text-primary bg-primary/10 border-primary/40 font-semibold"
                                                                            : "text-muted-foreground hover:text-foreground border-border/50"
                                                                        }`}
                                                                        onClick={() =>
                                                                          handleSetLearningVideoBarPosition(
                                                                            idx,
                                                                          )
                                                                        }
                                                                        title={`Place video before ${meta?.name || langCode}`}
                                                                        aria-label={`Place video before ${meta?.name || langCode}`}
                                                                        data-testid={`btn-place-video-before-${langCode}`}
                                                                      >
                                                                        <Film className="h-3 w-3" />
                                                                      </Button>
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground border border-border/50"
                                                                        disabled={
                                                                          idx ===
                                                                          orderedLearningCodes.length -
                                                                            1
                                                                        }
                                                                        onClick={() =>
                                                                          moveLanguage(langCode, 1)
                                                                        }
                                                                        title={`Move ${meta?.name || langCode} later`}
                                                                        aria-label={`Move ${meta?.name || langCode} later`}
                                                                        data-testid={`stage-2-btn-move-lang-down-${langCode}`}
                                                                      >
                                                                        <ChevronDown className="h-3.5 w-3.5" />
                                                                      </Button>
                                                                    </div>
                                                                  </div>

                                                                  {activeLearningVideoBarIndex ===
                                                                    idx + 1 && (
                                                                    <VideoPlaybackPrecedenceBar
                                                                      currentPosition={idx + 1}
                                                                      totalRecords={
                                                                        orderedLearningCodes.length
                                                                      }
                                                                      onMoveUp={() =>
                                                                        handleSetLearningVideoBarPosition(
                                                                          idx,
                                                                        )
                                                                      }
                                                                      onMoveDown={() =>
                                                                        handleSetLearningVideoBarPosition(
                                                                          Math.min(
                                                                            orderedLearningCodes.length,
                                                                            idx + 2,
                                                                          ),
                                                                        )
                                                                      }
                                                                      onPlaceAtTop={() =>
                                                                        handleSetLearningVideoBarPosition(
                                                                          0,
                                                                        )
                                                                      }
                                                                      onPlaceAtBottom={() =>
                                                                        handleSetLearningVideoBarPosition(
                                                                          orderedLearningCodes.length,
                                                                        )
                                                                      }
                                                                    />
                                                                  )}
                                                                </Fragment>
                                                              );
                                                            },
                                                          )}
                                                        </div>
                                                      </div>
                                                    </LearningGoalAccordion>

                                                    {/* Ingredient 3: Sentence or Word (List presentation) */}
                                                    <LearningGoalAccordion
                                                      id="narration-granularity"
                                                      title="3. Sentence or Word"
                                                      icon={
                                                        <Type className="h-3.5 w-3.5 text-primary" />
                                                      }
                                                      badge={
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                          Granularity
                                                        </span>
                                                      }
                                                      defaultOpen={false}
                                                      autoTimeout={false}
                                                    >
                                                      <div
                                                        data-testid="stage-2-ingredient-sentence-word-section"
                                                        className="space-y-1.5"
                                                      >
                                                        <WordTranslationLanguageSelector
                                                          value={wordTranslationLang}
                                                          subtitlesBaseLang={baseLanguage}
                                                          subtitlesBaseLangName={baseLanguageName}
                                                          prioritizedLanguages={orderedLearningCodes.map(
                                                            (code) => ({
                                                              code,
                                                              name:
                                                                LANGS.find((l) => l.code === code)
                                                                  ?.name ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === code,
                                                                )?.name ||
                                                                code.toUpperCase(),
                                                            }),
                                                          )}
                                                          onChange={handleSetWordTranslationLang}
                                                          testIdPrefix="word-translation-lang"
                                                        />
                                                        <div className="flex flex-col space-y-1">
                                                          {orderedLearningCodes.map(
                                                            (langCode, idx) => {
                                                              const meta =
                                                                LANGS.find(
                                                                  (l) => l.code === langCode,
                                                                ) ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === langCode,
                                                                );
                                                              const isWordMode =
                                                                getZeroKnowledgeInLang(langCode);

                                                              return (
                                                                <div
                                                                  key={`zk-${langCode}-${idx}`}
                                                                  data-testid={`stage-2-sentence-or-word-container-${langCode}`}
                                                                  className="flex items-center justify-between gap-2 p-1.5 px-2.5 rounded-md bg-background/80 border border-border/60 text-xs"
                                                                >
                                                                  <div className="flex items-center gap-2 min-w-0">
                                                                    {isWordMode ? (
                                                                      <Type className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                                                    ) : (
                                                                      <FileText className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                                                                    )}
                                                                    <span className="font-medium text-foreground truncate">
                                                                      {meta?.name ||
                                                                        langCode.toUpperCase()}
                                                                    </span>
                                                                    <span className="text-[10px] text-muted-foreground font-mono">
                                                                      ({langCode})
                                                                    </span>
                                                                  </div>

                                                                  <div className="flex items-center gap-1.5 shrink-0">
                                                                    {isWordMode && (
                                                                      <div className="flex items-center gap-1 bg-background/60 px-1 py-0.5 rounded border border-border/60">
                                                                        <button
                                                                          type="button"
                                                                          data-testid={`pick-word-strategy-longest-${langCode}`}
                                                                          onClick={() =>
                                                                            handleSetPickWordStrategy(
                                                                              "longest",
                                                                              langCode,
                                                                            )
                                                                          }
                                                                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                                                                            getPickWordStrategy(
                                                                              langCode,
                                                                            ) === "longest"
                                                                              ? "bg-primary text-primary-foreground font-bold shadow-xs"
                                                                              : "text-muted-foreground hover:text-foreground"
                                                                          }`}
                                                                          title="Pick longest word"
                                                                        >
                                                                          <Sparkles className="h-2.5 w-2.5" />
                                                                          <span>Longest</span>
                                                                        </button>
                                                                        <button
                                                                          type="button"
                                                                          data-testid={`pick-word-strategy-random-${langCode}`}
                                                                          onClick={() =>
                                                                            handleSetPickWordStrategy(
                                                                              "random",
                                                                              langCode,
                                                                            )
                                                                          }
                                                                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer ${
                                                                            getPickWordStrategy(
                                                                              langCode,
                                                                            ) === "random"
                                                                              ? "bg-primary text-primary-foreground font-bold shadow-xs"
                                                                              : "text-muted-foreground hover:text-foreground"
                                                                          }`}
                                                                          title="Pick random word"
                                                                        >
                                                                          <Shuffle className="h-2.5 w-2.5" />
                                                                          <span>Random</span>
                                                                        </button>
                                                                      </div>
                                                                    )}

                                                                    <button
                                                                      type="button"
                                                                      data-testid={`zero-knowledge-toggle-${langCode}`}
                                                                      id={`zero-knowledge-toggle-${langCode}`}
                                                                      aria-label={`Toggle sentence or word narration for ${meta?.name || langCode}`}
                                                                      title={
                                                                        isWordMode
                                                                          ? `${meta?.name || langCode}: Word mode (pronounces word before translation)`
                                                                          : `Sentence mode for ${meta?.name || langCode}`
                                                                      }
                                                                      onClick={() =>
                                                                        handleToggleZeroKnowledge(
                                                                          langCode,
                                                                        )
                                                                      }
                                                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors cursor-pointer ${
                                                                        isWordMode
                                                                          ? "bg-amber-500/20 text-amber-300 border-amber-500/50 font-semibold"
                                                                          : "bg-muted/60 text-muted-foreground hover:text-foreground border-border"
                                                                      }`}
                                                                    >
                                                                      {isWordMode ? (
                                                                        <Type className="h-3 w-3" />
                                                                      ) : (
                                                                        <FileText className="h-3 w-3" />
                                                                      )}
                                                                      <span>
                                                                        {isWordMode
                                                                          ? "Word"
                                                                          : "Sentence"}
                                                                      </span>
                                                                    </button>
                                                                  </div>
                                                                </div>
                                                              );
                                                            },
                                                          )}
                                                        </div>
                                                      </div>
                                                    </LearningGoalAccordion>

                                                    {/* Ingredient 4: TTS Speed Rate Per Language (Effective for both Native & External TTS) */}
                                                    <LearningGoalAccordion
                                                      id="narration-speed"
                                                      title="4. Speech Rate (Native & External TTS)"
                                                      icon={
                                                        <Gauge className="h-3.5 w-3.5 text-primary" />
                                                      }
                                                      badge={
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                          0.25x – 2.5x
                                                        </span>
                                                      }
                                                      defaultOpen={false}
                                                      autoTimeout={false}
                                                    >
                                                      <div
                                                        data-testid="stage-2-ingredient-speed-section"
                                                        className="space-y-1.5"
                                                      >
                                                        <div className="flex flex-col space-y-1.5">
                                                          {orderedLearningCodes.map(
                                                            (langCode, idx) => {
                                                              const meta =
                                                                LANGS.find(
                                                                  (l) => l.code === langCode,
                                                                ) ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === langCode,
                                                                );
                                                              const currentRate =
                                                                rates[langCode] ?? 1.0;

                                                              return (
                                                                <div
                                                                  key={`speed-${langCode}-${idx}`}
                                                                  data-testid={`stage-2-speed-row-${langCode}`}
                                                                  className="p-2 rounded-md bg-background/80 border border-border/60 space-y-1.5"
                                                                >
                                                                  <div
                                                                    data-testid={`stage-2-speed-slider-container-${langCode}`}
                                                                    className="space-y-1.5"
                                                                  >
                                                                    <div className="flex items-center justify-between text-xs">
                                                                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                                        <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                        <span>
                                                                          {meta?.name ||
                                                                            langCode.toUpperCase()}
                                                                        </span>
                                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                                          ({langCode})
                                                                        </span>
                                                                      </div>
                                                                      <span
                                                                        data-testid={`stage-2-speed-display-${langCode}`}
                                                                        className="font-mono text-xs font-bold text-primary"
                                                                      >
                                                                        {currentRate.toFixed(2)}x
                                                                      </span>
                                                                    </div>

                                                                    <div className="flex items-center gap-1.5">
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-speed-decrement-${langCode}`}
                                                                        aria-label={`Decrease speed for ${meta?.name || langCode}`}
                                                                        title="Decrease speed by 0.1x"
                                                                        disabled={
                                                                          currentRate <= 0.25
                                                                        }
                                                                        onClick={() => {
                                                                          const nextRate = Math.max(
                                                                            0.25,
                                                                            Math.round(
                                                                              (currentRate - 0.1) *
                                                                                100,
                                                                            ) / 100,
                                                                          );
                                                                          const next = {
                                                                            ...rates,
                                                                            [langCode]: nextRate,
                                                                          };
                                                                          setRates(next);
                                                                          saveTtsRatePreference(
                                                                            langCode,
                                                                            nextRate,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRates: {
                                                                                  [langCode]:
                                                                                    nextRate,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Minus className="h-3 w-3" />
                                                                      </Button>

                                                                      <input
                                                                        type="range"
                                                                        min={0.25}
                                                                        max={2.5}
                                                                        step={0.05}
                                                                        value={currentRate}
                                                                        data-testid={`stage-2-speed-slider-${langCode}`}
                                                                        aria-label={`TTS speed slider for ${meta?.name || langCode}`}
                                                                        onChange={(e) => {
                                                                          const val = Math.max(
                                                                            0.25,
                                                                            Math.min(
                                                                              2.5,
                                                                              Number(
                                                                                e.target.value,
                                                                              ),
                                                                            ),
                                                                          );
                                                                          const next = {
                                                                            ...rates,
                                                                            [langCode]: val,
                                                                          };
                                                                          setRates(next);
                                                                          saveTtsRatePreference(
                                                                            langCode,
                                                                            val,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRates: {
                                                                                  [langCode]: val,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="flex-1 h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                                      />

                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-speed-increment-${langCode}`}
                                                                        aria-label={`Increase speed for ${meta?.name || langCode}`}
                                                                        title="Increase speed by 0.1x"
                                                                        disabled={
                                                                          currentRate >= 2.5
                                                                        }
                                                                        onClick={() => {
                                                                          const nextRate = Math.min(
                                                                            2.5,
                                                                            Math.round(
                                                                              (currentRate + 0.1) *
                                                                                100,
                                                                            ) / 100,
                                                                          );
                                                                          const next = {
                                                                            ...rates,
                                                                            [langCode]: nextRate,
                                                                          };
                                                                          setRates(next);
                                                                          saveTtsRatePreference(
                                                                            langCode,
                                                                            nextRate,
                                                                          );
                                                                          if (videoId)
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsRates: {
                                                                                  [langCode]:
                                                                                    nextRate,
                                                                                },
                                                                              },
                                                                            );
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Plus className="h-3 w-3" />
                                                                      </Button>
                                                                    </div>

                                                                    {/* Quick Speed Presets */}
                                                                    <div className="flex items-center gap-1 pt-0.5 overflow-x-auto">
                                                                      <span className="text-[9px] text-muted-foreground">
                                                                        Presets:
                                                                      </span>
                                                                      {[
                                                                        0.5, 0.75, 1.0, 1.25, 1.5,
                                                                        2.0,
                                                                      ].map((rateVal) => (
                                                                        <button
                                                                          key={rateVal}
                                                                          type="button"
                                                                          data-testid={`stage-2-speed-btn-${langCode}-${rateVal}`}
                                                                          onClick={() => {
                                                                            const next = {
                                                                              ...rates,
                                                                              [langCode]: rateVal,
                                                                            };
                                                                            setRates(next);
                                                                            saveTtsRatePreference(
                                                                              langCode,
                                                                              rateVal,
                                                                            );
                                                                            if (videoId)
                                                                              saveVideoSettings(
                                                                                videoId,
                                                                                {
                                                                                  ttsRates: {
                                                                                    [langCode]:
                                                                                      rateVal,
                                                                                  },
                                                                                },
                                                                              );
                                                                          }}
                                                                          className={`px-1.5 py-0.2 rounded text-[9px] font-mono transition-colors cursor-pointer ${
                                                                            Math.abs(
                                                                              currentRate - rateVal,
                                                                            ) < 0.03
                                                                              ? "bg-primary text-primary-foreground font-bold shadow-xs"
                                                                              : "text-muted-foreground/70 hover:text-foreground bg-muted/30"
                                                                          }`}
                                                                          title={`Set speed to ${rateVal}x`}
                                                                        >
                                                                          {rateVal}x
                                                                        </button>
                                                                      ))}
                                                                    </div>
                                                                  </div>
                                                                </div>
                                                              );
                                                            },
                                                          )}
                                                        </div>
                                                      </div>
                                                    </LearningGoalAccordion>

                                                    {/* Ingredient 5: Custom Volume per Translation (0% – 100%) */}
                                                    <LearningGoalAccordion
                                                      id="narration-volume"
                                                      title="5. Volume per Translation (0% – 100%)"
                                                      icon={
                                                        <Volume2 className="h-3.5 w-3.5 text-primary" />
                                                      }
                                                      badge={
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                          Custom volume
                                                        </span>
                                                      }
                                                      defaultOpen={false}
                                                      autoTimeout={false}
                                                    >
                                                      <div
                                                        data-testid="stage-2-ingredient-volume-section"
                                                        className="space-y-1.5"
                                                      >
                                                        <div className="flex flex-col space-y-1.5">
                                                          {orderedLearningCodes.map(
                                                            (langCode, idx) => {
                                                              const meta =
                                                                LANGS.find(
                                                                  (l) => l.code === langCode,
                                                                ) ||
                                                                SUPPORTED_LANGUAGES_CATALOG.find(
                                                                  (l) => l.code === langCode,
                                                                );
                                                              const currentVolume =
                                                                getLanguageTtsVolume(
                                                                  ttsVolumes,
                                                                  langCode,
                                                                );
                                                              const volumePercent = Math.round(
                                                                currentVolume * 100,
                                                              );
                                                              const isMuted = volumePercent === 0;

                                                              return (
                                                                <div
                                                                  key={`volume-${langCode}-${idx}`}
                                                                  data-testid={`stage-2-volume-row-${langCode}`}
                                                                  className="p-2 rounded-md bg-background/80 border border-border/60 space-y-1.5"
                                                                >
                                                                  <div
                                                                    data-testid={`stage-2-volume-slider-container-${langCode}`}
                                                                    className="space-y-1.5"
                                                                  >
                                                                    <div className="flex items-center justify-between text-xs">
                                                                      <div className="flex items-center gap-1.5 font-medium text-foreground">
                                                                        <Languages className="h-3.5 w-3.5 text-primary shrink-0" />
                                                                        <span>
                                                                          {meta?.name ||
                                                                            langCode.toUpperCase()}
                                                                        </span>
                                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                                          ({langCode})
                                                                        </span>
                                                                      </div>
                                                                      <div className="flex items-center gap-1.5">
                                                                        <span
                                                                          data-testid={`stage-2-volume-display-${langCode}`}
                                                                          className={`font-mono text-xs font-bold ${
                                                                            isMuted
                                                                              ? "text-destructive"
                                                                              : "text-primary"
                                                                          }`}
                                                                        >
                                                                          {isMuted
                                                                            ? "0% (Muted)"
                                                                            : `${volumePercent}%`}
                                                                        </span>
                                                                        <Button
                                                                          type="button"
                                                                          variant="ghost"
                                                                          size="icon"
                                                                          data-testid={`stage-2-volume-mute-toggle-${langCode}`}
                                                                          aria-label={`Toggle mute for ${meta?.name || langCode}`}
                                                                          title={
                                                                            isMuted
                                                                              ? "Unmute (restore to 100%)"
                                                                              : "Mute (set to 0%)"
                                                                          }
                                                                          onClick={() => {
                                                                            const nextVol = isMuted
                                                                              ? 1.0
                                                                              : 0.0;
                                                                            const next = {
                                                                              ...ttsVolumes,
                                                                              [langCode]: nextVol,
                                                                            };
                                                                            setTtsVolumes(next);
                                                                            saveTtsVolumePreference(
                                                                              langCode,
                                                                              nextVol,
                                                                            );
                                                                            if (videoId) {
                                                                              saveVideoSettings(
                                                                                videoId,
                                                                                {
                                                                                  ttsVolumes: {
                                                                                    [langCode]:
                                                                                      nextVol,
                                                                                  },
                                                                                },
                                                                              );
                                                                            }
                                                                          }}
                                                                          className="h-5 w-5 rounded text-muted-foreground hover:text-foreground"
                                                                        >
                                                                          {isMuted ? (
                                                                            <VolumeX className="h-3 w-3 text-destructive" />
                                                                          ) : (
                                                                            <Volume2 className="h-3 w-3 text-emerald-500" />
                                                                          )}
                                                                        </Button>
                                                                      </div>
                                                                    </div>

                                                                    <div className="flex items-center gap-1.5">
                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-volume-decrement-${langCode}`}
                                                                        aria-label={`Decrease volume for ${meta?.name || langCode}`}
                                                                        title="Decrease volume by 10%"
                                                                        disabled={
                                                                          currentVolume <= 0
                                                                        }
                                                                        onClick={() => {
                                                                          const nextVol = Math.max(
                                                                            0,
                                                                            Math.round(
                                                                              (currentVolume -
                                                                                0.1) *
                                                                                100,
                                                                            ) / 100,
                                                                          );
                                                                          const next = {
                                                                            ...ttsVolumes,
                                                                            [langCode]: nextVol,
                                                                          };
                                                                          setTtsVolumes(next);
                                                                          saveTtsVolumePreference(
                                                                            langCode,
                                                                            nextVol,
                                                                          );
                                                                          if (videoId) {
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsVolumes: {
                                                                                  [langCode]:
                                                                                    nextVol,
                                                                                },
                                                                              },
                                                                            );
                                                                          }
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Minus className="h-3 w-3" />
                                                                      </Button>

                                                                      <input
                                                                        type="range"
                                                                        min={0}
                                                                        max={1}
                                                                        step={0.05}
                                                                        value={currentVolume}
                                                                        data-testid={`stage-2-volume-slider-${langCode}`}
                                                                        aria-label={`TTS volume slider for ${meta?.name || langCode}`}
                                                                        onChange={(e) => {
                                                                          const val = Math.max(
                                                                            0,
                                                                            Math.min(
                                                                              1,
                                                                              Math.round(
                                                                                Number(
                                                                                  e.target.value,
                                                                                ) * 100,
                                                                              ) / 100,
                                                                            ),
                                                                          );
                                                                          const next = {
                                                                            ...ttsVolumes,
                                                                            [langCode]: val,
                                                                          };
                                                                          setTtsVolumes(next);
                                                                          saveTtsVolumePreference(
                                                                            langCode,
                                                                            val,
                                                                          );
                                                                          if (videoId) {
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsVolumes: {
                                                                                  [langCode]: val,
                                                                                },
                                                                              },
                                                                            );
                                                                          }
                                                                        }}
                                                                        className="flex-1 h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                                                                      />

                                                                      <Button
                                                                        type="button"
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        data-testid={`stage-2-volume-increment-${langCode}`}
                                                                        aria-label={`Increase volume for ${meta?.name || langCode}`}
                                                                        title="Increase volume by 10%"
                                                                        disabled={
                                                                          currentVolume >= 1
                                                                        }
                                                                        onClick={() => {
                                                                          const nextVol = Math.min(
                                                                            1,
                                                                            Math.round(
                                                                              (currentVolume +
                                                                                0.1) *
                                                                                100,
                                                                            ) / 100,
                                                                          );
                                                                          const next = {
                                                                            ...ttsVolumes,
                                                                            [langCode]: nextVol,
                                                                          };
                                                                          setTtsVolumes(next);
                                                                          saveTtsVolumePreference(
                                                                            langCode,
                                                                            nextVol,
                                                                          );
                                                                          if (videoId) {
                                                                            saveVideoSettings(
                                                                              videoId,
                                                                              {
                                                                                ttsVolumes: {
                                                                                  [langCode]:
                                                                                    nextVol,
                                                                                },
                                                                              },
                                                                            );
                                                                          }
                                                                        }}
                                                                        className="h-6 w-6 rounded text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted"
                                                                      >
                                                                        <Plus className="h-3 w-3" />
                                                                      </Button>
                                                                    </div>

                                                                    {/* Quick Volume Presets */}
                                                                    <div className="flex items-center gap-1 pt-0.5 overflow-x-auto">
                                                                      <span className="text-[9px] text-muted-foreground">
                                                                        Presets:
                                                                      </span>
                                                                      {[
                                                                        0.0, 0.25, 0.5, 0.75, 1.0,
                                                                      ].map((volVal) => {
                                                                        const pctLabel = `${Math.round(volVal * 100)}%`;
                                                                        const isCurrent =
                                                                          Math.abs(
                                                                            currentVolume - volVal,
                                                                          ) < 0.03;
                                                                        return (
                                                                          <button
                                                                            key={volVal}
                                                                            type="button"
                                                                            data-testid={`stage-2-volume-btn-${langCode}-${Math.round(volVal * 100)}`}
                                                                            onClick={() => {
                                                                              const next = {
                                                                                ...ttsVolumes,
                                                                                [langCode]: volVal,
                                                                              };
                                                                              setTtsVolumes(next);
                                                                              saveTtsVolumePreference(
                                                                                langCode,
                                                                                volVal,
                                                                              );
                                                                              if (videoId) {
                                                                                saveVideoSettings(
                                                                                  videoId,
                                                                                  {
                                                                                    ttsVolumes: {
                                                                                      [langCode]:
                                                                                        volVal,
                                                                                    },
                                                                                  },
                                                                                );
                                                                              }
                                                                            }}
                                                                            className={`px-1.5 py-0.2 rounded text-[9px] font-mono transition-colors cursor-pointer ${
                                                                              isCurrent
                                                                                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                                                                                : "text-muted-foreground/70 hover:text-foreground bg-muted/30"
                                                                            }`}
                                                                            title={`Set volume to ${pctLabel}`}
                                                                          >
                                                                            {pctLabel}
                                                                          </button>
                                                                        );
                                                                      })}
                                                                    </div>
                                                                  </div>
                                                                </div>
                                                              );
                                                            },
                                                          )}
                                                        </div>
                                                      </div>
                                                    </LearningGoalAccordion>
                                                  </div>
                                                </div>
                                              </div>
                                            )}
                                          </MemoBlock>
                                        </LearningGoalAccordion>

                                        {/* 4. Default Source Language from Successfully Fetched Subtitles */}
                                        <div>
                                          <LearningGoalAccordion
                                            id="default-source-lang"
                                            title="4. Default Source Language"
                                            icon={<Globe className="h-3.5 w-3.5 text-primary" />}
                                            badge={
                                              <span className="text-primary font-mono text-[11px] font-medium inline-flex items-center gap-1 max-w-full min-w-0">
                                                <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                                <span className="truncate">
                                                  {LANGS.find((l) => l.code === baseLanguage)
                                                    ?.name ||
                                                    baseLanguage ||
                                                    "Awaiting fetch"}
                                                </span>
                                              </span>
                                            }
                                            defaultOpen={false}
                                            autoTimeout={false}
                                          >
                                            <MemoBlock
                                              deps={[fetchedSubtitleLanguages, baseLanguage]}
                                            >
                                              {() => (
                                                <div
                                                  id="stage-2-default-source-lang-container"
                                                  data-testid="stage-2-default-source-lang-container"
                                                  className="space-y-2"
                                                >
                                                  <div className="flex flex-col space-y-1">
                                                    {fetchedSubtitleLanguages.length > 0 ? (
                                                      fetchedSubtitleLanguages.map(
                                                        (langCode, idx) => {
                                                          const isDefault =
                                                            baseLanguage === langCode;
                                                          const langMeta = LANGS.find(
                                                            (l) => l.code === langCode,
                                                          );
                                                          return (
                                                            <button
                                                              key={`${langCode}-${idx}`}
                                                              type="button"
                                                              data-testid={`stage-2-default-lang-${langCode}`}
                                                              onClick={() => {
                                                                if (
                                                                  fetchedSubtitleLanguages.includes(
                                                                    langCode,
                                                                  )
                                                                ) {
                                                                  handleSelectDefaultSubtitle(
                                                                    langCode,
                                                                  );
                                                                }
                                                              }}
                                                              className={`w-full px-2.5 py-1.5 rounded-md text-xs font-medium border flex items-center justify-between transition-all cursor-pointer ${
                                                                isDefault
                                                                  ? "border-primary bg-primary/15 text-primary font-semibold shadow-xs ring-1 ring-primary/40"
                                                                  : "border-border/60 bg-background/80 hover:bg-muted text-foreground"
                                                              }`}
                                                            >
                                                              <div className="flex items-center gap-1.5">
                                                                {isDefault ? (
                                                                  <Check className="h-3.5 w-3.5 text-primary" />
                                                                ) : (
                                                                  <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                                                                )}
                                                                <span>
                                                                  {langMeta?.name ||
                                                                    langCode.toUpperCase()}
                                                                </span>
                                                                <span className="text-[10px] text-muted-foreground font-mono">
                                                                  ({langCode})
                                                                </span>
                                                              </div>
                                                              <span className="text-[9px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-mono px-1.5 py-0.2 rounded">
                                                                Fetched
                                                              </span>
                                                            </button>
                                                          );
                                                        },
                                                      )
                                                    ) : (
                                                      <div className="flex items-center gap-1.5 text-muted-foreground italic text-[11px] py-1">
                                                        <Info className="h-3.5 w-3.5" />
                                                        <span>No fetched tracks yet</span>
                                                      </div>
                                                    )}
                                                  </div>
                                                </div>
                                              )}
                                            </MemoBlock>
                                          </LearningGoalAccordion>
                                        </div>
                                      </div>
                                    );
                                  })()}
                                </div>

                                {/* Regular Languages Accordion Content */}
                                <div className="mb-4 space-y-3 border-b border-border pb-4">
                                  <LanguageBoxesSelector
                                    className="hidden"
                                    catalog={isAndroid ? SUPPORTED_LANGUAGES_CATALOG : LANGS}
                                    selectedLanguages={targetLanguages}
                                    onSelectionChange={handleTargetLanguagesChange}
                                    isAndroid={isAndroid}
                                    favoriteLanguages={favoriteLanguages}
                                    currentVideoId={videoId}
                                    loadedTracks={tracks}
                                    onSaveSubtitleUrl={handleSaveTrackFromUrl}
                                  />
                                  <GlobalFavoriteLanguagesPanel
                                    className="hidden"
                                    catalog={SUPPORTED_LANGUAGES_CATALOG}
                                    favoriteLanguages={favoriteLanguages}
                                    targetLanguages={targetLanguages}
                                    videoId={videoId}
                                    onFavoriteLanguagesChange={handleUpdateFavoriteLanguages}
                                    onApplyFavoritesToVideo={handleResetVideoToFavorites}
                                    onSaveCurrentSelectionAsFavorites={handleSaveCurrentAsFavorites}
                                  />
                                  <div className="hidden items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                    <div className="space-y-0.5">
                                      <label
                                        htmlFor="auto-speak-on-fetch-toggle"
                                        className="text-xs font-medium text-foreground cursor-pointer"
                                      >
                                        Auto speak language upon fetching
                                      </label>
                                      <div className="text-[11px] text-muted-foreground">
                                        Automatically enable the "Speak" checkbox for languages when
                                        their subtitles are loaded
                                      </div>
                                    </div>
                                    <input
                                      type="checkbox"
                                      id="auto-speak-on-fetch-toggle"
                                      data-testid="auto-speak-on-fetch-toggle"
                                      checked={autoSpeakOnFetch}
                                      onChange={(e) => {
                                        setAutoSpeakOnFetch(e.target.checked);
                                        setAutoSpeakOnFetchSetting(e.target.checked);
                                      }}
                                      className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                    />
                                  </div>
                                  <div className="hidden items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                    <div className="space-y-0.5">
                                      <label
                                        htmlFor="speak-language-name-on-fetch-toggle"
                                        className="text-xs font-medium text-foreground cursor-pointer"
                                      >
                                        TTS-play language name upon fetching
                                      </label>
                                      <div className="text-[11px] text-muted-foreground">
                                        When a new subtitle is fetched, speak aloud the name of the
                                        language used to fetch
                                      </div>
                                    </div>
                                    <input
                                      type="checkbox"
                                      id="speak-language-name-on-fetch-toggle"
                                      data-testid="speak-language-name-on-fetch-toggle"
                                      checked={speakLanguageNameOnFetch}
                                      onChange={(e) => {
                                        setSpeakLanguageNameOnFetchState(e.target.checked);
                                        setSpeakLanguageNameOnFetchSetting(e.target.checked);
                                      }}
                                      className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                                    />
                                  </div>
                                  <div className="hidden items-center justify-between p-2.5 rounded-lg border border-border bg-muted/20">
                                    <div className="space-y-0.5">
                                      <label
                                        htmlFor="fetch-window-seconds-input"
                                        className="text-xs font-medium text-foreground"
                                      >
                                        Subtitle fetch window pacing
                                      </label>
                                      <div className="text-[11px] text-muted-foreground">
                                        Never try to fetch more than 1 subtitle within this window
                                        frame (seconds)
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        id="fetch-window-seconds-input"
                                        data-testid="fetch-window-seconds-input"
                                        min={1}
                                        max={60}
                                        value={fetchWindowSeconds}
                                        onChange={(e) => {
                                          const val = Math.max(
                                            1,
                                            parseInt(e.target.value, 10) || 1,
                                          );
                                          setFetchWindowSecondsState(val);
                                          setSubtitleFetchWindowSeconds(val);
                                          subtitleRequestQueue.setWindowSeconds(val);
                                        }}
                                        className="w-16 rounded border border-input bg-background px-2 py-1 text-xs text-right"
                                      />
                                      <span className="text-xs text-muted-foreground">sec</span>
                                    </div>
                                  </div>
                                </div>
                                {spoken.length > 1 && (
                                  <div className="hidden items-center justify-between pb-1 text-xs">
                                    <span
                                      className="hidden text-[11px] text-muted-foreground flex-wrap items-center gap-1.5"
                                      data-testid="tts-primary-secondary-ratio-note"
                                    >
                                      <span
                                        data-testid="tts-primary-secondary-deprecated-badge"
                                        className="hidden px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase tracking-wider"
                                      >
                                        [Deprecated]
                                      </span>
                                      <span className="hidden">
                                        Primary leads; secondary languages speak relative to primary
                                        (absolute parent defined by Is-Primary column, ratio 1:
                                        {getLanguageTtsRatio(ttsRatios, primaryTtsLang)}).
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      data-testid="tts-switch-roles-button-advanced"
                                      className="hidden"
                                      aria-hidden="true"
                                      onClick={() => {}}
                                    >
                                      ⇄ Switch Primary/Secondary
                                    </button>
                                  </div>
                                )}
                                {(() => {
                                  const activeVideoBarIndex = getVideoBarIndex(
                                    orderedLangs.map((l) => l.code),
                                    ttsLanguageOrders,
                                    sectionOrder,
                                  );
                                  const handleSetVideoBarPosition = (newIndex: number) => {
                                    const {
                                      sectionOrder: nextSectionOrder,
                                      languageOrders: nextLanguageOrders,
                                    } = updatePrecedenceFromVideoBarIndex(
                                      orderedLangs.map((l) => l.code),
                                      newIndex,
                                    );
                                    handleSectionOrderChange(nextSectionOrder);
                                    for (const [code, ord] of Object.entries(nextLanguageOrders)) {
                                      handleTtsLanguageOrderChange(code, ord);
                                    }
                                  };

                                  return (
                                    <div className="overflow-x-auto hidden">
                                      <table
                                        className="w-full text-xs hidden"
                                        data-testid="unified-languages-table"
                                      >
                                        <thead>
                                          <tr className="text-xs text-muted-foreground border-b border-border">
                                            <th className="text-left font-normal py-1.5 px-2 hidden">
                                              Language
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              data-testid="th-is-primary"
                                              title="The only way to define the TTS-ratio absolute parent"
                                            >
                                              Is Primary
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              title="Speech rate (0.5x - 1.0x)"
                                            >
                                              Rate
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              data-testid="th-volume"
                                              title="TTS speech volume (0% - 100%)"
                                            >
                                              Vol
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              title="Foreign subtitle TTS play frequency ratio"
                                            >
                                              TTS Ratio
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              title="TTS-play (speak subtitle during playback)"
                                            >
                                              TTS-Play
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              title="Present in table (show subtitle column in table)"
                                            >
                                              Present in Table
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              data-testid="th-json3"
                                              title="Direct JSON3 subtitle status and manual video player caption toggle indication"
                                            >
                                              JSON3
                                            </th>
                                            <th
                                              className="font-normal text-center py-1.5 px-1.5 hidden"
                                              title="1 input per 1 favorite language for subtitle URL"
                                            >
                                              Subtitle URL
                                            </th>
                                            <th className="font-normal text-center py-1.5 px-1.5 hidden">
                                              Order
                                            </th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          <MemoBlock
                                            deps={[
                                              activeVideoBarIndex,
                                              orderedLangs,
                                              spoken,
                                              ttsRatios,
                                              favoriteLanguages,
                                              expandedTableUrlLang,
                                              tracks,
                                              tableFetchStatus,
                                              voices,
                                              primaryTtsLang,
                                              activePlayerCaptionLang,
                                              playerToggledLanguages,
                                              videoId,
                                              rates,
                                              ttsVolumes,
                                              ttsBlacklist,
                                              shown,
                                              tableUrlInputs,
                                              voiceSelections,
                                              sectionOrder,
                                              ttsLanguageOrders,
                                            ]}
                                          >
                                            {() => (
                                              <>
                                                {activeVideoBarIndex === 0 && (
                                                  <VideoPlaybackPrecedenceBar
                                                    asTableRow
                                                    colSpan={9}
                                                    currentPosition={0}
                                                    totalRecords={orderedLangs.length}
                                                    onMoveUp={() => handleSetVideoBarPosition(0)}
                                                    onMoveDown={() => handleSetVideoBarPosition(1)}
                                                    onPlaceAtTop={() =>
                                                      handleSetVideoBarPosition(0)
                                                    }
                                                    onPlaceAtBottom={() =>
                                                      handleSetVideoBarPosition(orderedLangs.length)
                                                    }
                                                  />
                                                )}
                                                {orderedLangs.map((lang, index) => {
                                                  const isSpoken = isLanguageSpoken(
                                                    lang.code,
                                                    spoken,
                                                  );
                                                  const ratio = getLanguageTtsRatio(
                                                    ttsRatios,
                                                    lang.code,
                                                  );
                                                  const isFavorite = favoriteLanguages.includes(
                                                    lang.code,
                                                  );
                                                  const isExpanded =
                                                    expandedTableUrlLang === lang.code;
                                                  const cueCount =
                                                    tracks?.[lang.code]?.events?.length;
                                                  const status = tableFetchStatus[lang.code];
                                                  const languageVoices = getLanguageVoices(
                                                    voices,
                                                    lang.tts,
                                                    true,
                                                  );
                                                  const isPrimary = lang.code === primaryTtsLang;
                                                  const isPlayerToggled =
                                                    activePlayerCaptionLang === lang.code ||
                                                    playerToggledLanguages.includes(lang.code);
                                                  const primaryLangObj = orderedLangs.find(
                                                    (l) =>
                                                      l.code ===
                                                      (primaryTtsLang || spoken[0] || ""),
                                                  );

                                                  return (
                                                    <Fragment key={`${lang.code}-${index}`}>
                                                      <tr
                                                        data-testid={`language-row-${lang.code}`}
                                                        className="border-b border-border/40 hover:bg-muted/10"
                                                      >
                                                        <td className="py-1.5 px-2">
                                                          <div
                                                            data-testid={`tts-settings-card-${lang.code}`}
                                                            className="flex flex-wrap sm:flex-nowrap items-center gap-2 sr-only"
                                                          />
                                                          <span className="flex items-center gap-1 font-medium">
                                                            {isSpoken ? (
                                                              isPrimary ? (
                                                                <span className="flex items-center gap-1 font-semibold text-primary">
                                                                  <span
                                                                    data-testid={`tts-switch-primary-${lang.code}`}
                                                                    title={`Click to set ${lang.name} as Primary`}
                                                                  >
                                                                    {lang.name}
                                                                  </span>
                                                                  <span
                                                                    data-testid={`tts-role-badge-${lang.code}`}
                                                                    className="rounded bg-primary/20 text-primary border border-primary/40 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider"
                                                                  >
                                                                    Primary
                                                                  </span>
                                                                </span>
                                                              ) : (
                                                                <span className="flex items-center gap-1 font-medium text-foreground">
                                                                  <span
                                                                    data-testid={`tts-switch-primary-${lang.code}`}
                                                                    title={`Click to set ${lang.name} as Primary`}
                                                                  >
                                                                    {lang.name}
                                                                  </span>
                                                                  <span
                                                                    data-testid={`tts-role-badge-${lang.code}`}
                                                                    className="rounded bg-muted text-muted-foreground px-1 py-0.2 text-[9px] font-normal uppercase tracking-wider"
                                                                  >
                                                                    Secondary
                                                                  </span>
                                                                </span>
                                                              )
                                                            ) : (
                                                              <span>{lang.name}</span>
                                                            )}
                                                            {isSharedLanguageForVideo(
                                                              videoId,
                                                              lang.code,
                                                            ) && (
                                                              <span
                                                                data-testid={`shared-lang-badge-${lang.code}`}
                                                                className="rounded bg-blue-500/20 text-blue-400 border border-blue-500/40 px-1 py-0.2 text-[9px] font-bold uppercase tracking-wider"
                                                              >
                                                                (shared)
                                                              </span>
                                                            )}
                                                            {isFavorite && (
                                                              <span
                                                                title="Saved language"
                                                                className="sr-only"
                                                                data-testid={`fav-table-star-${lang.code}`}
                                                              >
                                                                Saved
                                                              </span>
                                                            )}
                                                            <button
                                                              type="button"
                                                              data-testid={`fav-table-toggle-${lang.code}`}
                                                              onClick={() =>
                                                                handleToggleFavoriteLanguage(
                                                                  lang.code,
                                                                )
                                                              }
                                                              className="sr-only"
                                                              aria-hidden="true"
                                                              tabIndex={-1}
                                                            >
                                                              {isFavorite ? "Saved" : "Add"}
                                                            </button>
                                                          </span>
                                                        </td>
                                                        <td
                                                          className="text-center py-1 px-1.5"
                                                          data-testid={`col-is-primary-${lang.code}`}
                                                        >
                                                          <div className="flex items-center justify-center">
                                                            <input
                                                              type="radio"
                                                              name="is-primary-tts-parent"
                                                              id={`radio-is-primary-${lang.code}`}
                                                              data-testid={`radio-is-primary-${lang.code}`}
                                                              aria-label={`Is primary parent: ${lang.name}`}
                                                              title={`Set ${lang.name} as TTS-ratio absolute parent`}
                                                              checked={isPrimary}
                                                              onChange={() =>
                                                                handlePrimaryTtsLangChange(
                                                                  lang.code,
                                                                )
                                                              }
                                                              className="h-4 w-4 text-primary focus:ring-primary cursor-pointer accent-primary"
                                                            />
                                                          </div>
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          <select
                                                            aria-label={`${lang.name} speech rate`}
                                                            data-testid={`tts-rate-select-${lang.code}`}
                                                            value={(
                                                              rates[lang.code] ??
                                                              getDefaultLanguageTtsRate(lang.code)
                                                            ).toFixed(1)}
                                                            onChange={(e) => {
                                                              recordUserInteraction(Date.now());
                                                              const val = Number(e.target.value);
                                                              setRates((current) => ({
                                                                ...current,
                                                                [lang.code]: val,
                                                              }));
                                                              saveTtsRatePreference(lang.code, val);
                                                              if (videoId) {
                                                                saveVideoSettings(videoId, {
                                                                  ttsRates: { [lang.code]: val },
                                                                });
                                                              }
                                                            }}
                                                            className="rounded border border-input bg-background px-1.5 py-0.5 text-xs text-foreground cursor-pointer font-mono"
                                                          >
                                                            {[0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map(
                                                              (rateVal) => (
                                                                <option
                                                                  key={rateVal}
                                                                  value={rateVal.toFixed(1)}
                                                                >
                                                                  {rateVal.toFixed(1)}×
                                                                </option>
                                                              ),
                                                            )}
                                                          </select>
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          <select
                                                            aria-label={`${lang.name} speech volume`}
                                                            data-testid={`tts-volume-select-${lang.code}`}
                                                            value={Math.round(
                                                              getLanguageTtsVolume(
                                                                ttsVolumes,
                                                                lang.code,
                                                              ) * 100,
                                                            )}
                                                            onChange={(e) => {
                                                              recordUserInteraction(Date.now());
                                                              const val =
                                                                Number(e.target.value) / 100;
                                                              setTtsVolumes((current) => ({
                                                                ...current,
                                                                [lang.code]: val,
                                                              }));
                                                              saveTtsVolumePreference(
                                                                lang.code,
                                                                val,
                                                              );
                                                              if (videoId) {
                                                                saveVideoSettings(videoId, {
                                                                  ttsVolumes: { [lang.code]: val },
                                                                });
                                                              }
                                                            }}
                                                            className="rounded border border-input bg-background px-1.5 py-0.5 text-xs text-foreground cursor-pointer font-mono"
                                                          >
                                                            {[100, 80, 60, 40, 20, 0].map(
                                                              (volPct) => (
                                                                <option key={volPct} value={volPct}>
                                                                  {volPct}%
                                                                </option>
                                                              ),
                                                            )}
                                                          </select>
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          {isSpoken ? (
                                                            <div className="flex items-center justify-center gap-1">
                                                              <select
                                                                aria-label={`${lang.name} TTS sentence ratio`}
                                                                data-testid={`tts-ratio-slider-${lang.code}`}
                                                                value={ratio}
                                                                onChange={(e) => {
                                                                  const val = Math.max(
                                                                    1,
                                                                    Math.min(
                                                                      20,
                                                                      Number(e.target.value),
                                                                    ),
                                                                  );
                                                                  setTtsRatios((curr) => ({
                                                                    ...curr,
                                                                    [lang.code]: val,
                                                                  }));
                                                                  saveTtsRatioPreference(
                                                                    lang.code,
                                                                    val,
                                                                  );
                                                                  if (videoId)
                                                                    saveVideoSettings(videoId, {
                                                                      ttsRatios: {
                                                                        [lang.code]: val,
                                                                      },
                                                                    });
                                                                }}
                                                                className="rounded border border-input bg-background px-1 py-0.5 text-xs"
                                                              >
                                                                {[1, 2, 3, 4, 5, 7, 10, 15, 20].map(
                                                                  (n) => (
                                                                    <option
                                                                      key={n}
                                                                      value={n}
                                                                      data-testid={`tts-ratio-preset-${lang.code}-${n}`}
                                                                    >
                                                                      1:{n}
                                                                      {isPrimary
                                                                        ? " (Primary)"
                                                                        : ` (rel. ${orderedLangs.find((l) => l.code === (primaryTtsLang || spoken[0]))?.name || "Primary"})`}
                                                                    </option>
                                                                  ),
                                                                )}
                                                              </select>
                                                              <span
                                                                data-testid={`tts-ratio-badge-${lang.code}`}
                                                                className="sr-only"
                                                              >
                                                                1:{ratio}
                                                              </span>
                                                              <span
                                                                data-testid={`tts-ratio-label-${lang.code}`}
                                                                className="sr-only"
                                                              >
                                                                1:{ratio} ({Math.round(100 / ratio)}
                                                                % of sentences)
                                                              </span>
                                                            </div>
                                                          ) : (
                                                            <span className="text-[10px] text-muted-foreground">
                                                              —
                                                            </span>
                                                          )}
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          <div className="flex items-center justify-center gap-1">
                                                            <input
                                                              type="checkbox"
                                                              data-testid={`checkbox-tts-play-${lang.code}`}
                                                              aria-label={`TTS-play: ${lang.name}`}
                                                              title={`TTS-play: ${lang.name}`}
                                                              checked={
                                                                isSpoken &&
                                                                !isLanguageTtsBlacklisted(
                                                                  lang.code,
                                                                  ttsBlacklist,
                                                                )
                                                              }
                                                              onChange={() =>
                                                                handleToggleSpokenLanguage(
                                                                  lang.code,
                                                                )
                                                              }
                                                            />
                                                            <button
                                                              type="button"
                                                              data-testid={`tts-blacklist-toggle-${lang.code}`}
                                                              aria-label={`Toggle TTS blacklist for ${lang.name}`}
                                                              title={
                                                                isLanguageTtsBlacklisted(
                                                                  lang.code,
                                                                  ttsBlacklist,
                                                                )
                                                                  ? `${lang.name} is BLACKLISTED from TTS-play (click to whitelist)`
                                                                  : `Click to blacklist ${lang.name} from TTS-play`
                                                              }
                                                              onClick={() =>
                                                                handleToggleTtsBlacklist(lang.code)
                                                              }
                                                              className={`p-1 rounded text-xs transition-colors cursor-pointer ${
                                                                isLanguageTtsBlacklisted(
                                                                  lang.code,
                                                                  ttsBlacklist,
                                                                )
                                                                  ? "bg-destructive/20 text-destructive border border-destructive/40"
                                                                  : "text-muted-foreground hover:text-foreground"
                                                              }`}
                                                            >
                                                              {isLanguageTtsBlacklisted(
                                                                lang.code,
                                                                ttsBlacklist,
                                                              ) ? (
                                                                <VolumeX className="h-3.5 w-3.5" />
                                                              ) : (
                                                                <Volume2 className="h-3.5 w-3.5" />
                                                              )}
                                                            </button>
                                                          </div>
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          <input
                                                            type="checkbox"
                                                            data-testid={`checkbox-present-in-table-${lang.code}`}
                                                            aria-label={`Present in table: ${lang.name}`}
                                                            title={`Present in table: ${lang.name}`}
                                                            checked={shown.includes(lang.code)}
                                                            onChange={() =>
                                                              toggle(shown, setShown, lang.code)
                                                            }
                                                          />
                                                        </td>
                                                        <td
                                                          className="text-center py-1 px-1.5"
                                                          data-testid={`col-json3-${lang.code}`}
                                                        >
                                                          <div className="flex flex-col items-center justify-center gap-1">
                                                            {cueCount && cueCount > 0 ? (
                                                              <span
                                                                data-testid={`json3-badge-${lang.code}`}
                                                                className="inline-flex items-center rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 px-1 py-0.2 text-[9px] font-semibold"
                                                                title={`Direct JSON3 fetched: ${cueCount} cues`}
                                                              >
                                                                JSON3 ({cueCount})
                                                              </span>
                                                            ) : (
                                                              <span
                                                                data-testid={`json3-badge-${lang.code}`}
                                                                className="text-[10px] text-muted-foreground"
                                                                title="No direct JSON3 loaded yet"
                                                              >
                                                                —
                                                              </span>
                                                            )}
                                                            <Button
                                                              type="button"
                                                              variant={
                                                                isPlayerToggled
                                                                  ? "default"
                                                                  : "outline"
                                                              }
                                                              size="sm"
                                                              id={`btn-toggle-player-json3-${lang.code}`}
                                                              data-testid={`btn-toggle-player-json3-${lang.code}`}
                                                              onClick={() =>
                                                                handleTogglePlayerCaptionTrack(
                                                                  lang.code,
                                                                )
                                                              }
                                                              className={`h-5 px-1.5 text-[9px] gap-0.5 ${
                                                                isPlayerToggled
                                                                  ? "bg-primary text-primary-foreground font-semibold"
                                                                  : "text-muted-foreground"
                                                              }`}
                                                              title={`Toggle ${lang.name} captions on video player (indicates direct fetching)`}
                                                            >
                                                              <span
                                                                data-testid={`player-caption-status-${lang.code}`}
                                                              >
                                                                {isPlayerToggled
                                                                  ? "Player: ON"
                                                                  : "Player: OFF"}
                                                              </span>
                                                            </Button>
                                                          </div>
                                                        </td>
                                                        <td className="text-center py-1 px-1.5">
                                                          <Button
                                                            type="button"
                                                            variant={
                                                              isExpanded ? "default" : "outline"
                                                            }
                                                            size="sm"
                                                            id={`table-btn-subtitle-url-${lang.code}`}
                                                            data-testid={`table-btn-subtitle-url-${lang.code}`}
                                                            aria-expanded={isExpanded}
                                                            onClick={() =>
                                                              setExpandedTableUrlLang((cur) =>
                                                                cur === lang.code
                                                                  ? null
                                                                  : lang.code,
                                                              )
                                                            }
                                                            className="h-6 px-1.5 text-[11px] gap-1"
                                                            title={`Supply subtitle URL for ${lang.name}`}
                                                          >
                                                            <Link2 className="h-3 w-3" />
                                                            <span>
                                                              {cueCount
                                                                ? `${cueCount} cues`
                                                                : "URL"}
                                                            </span>
                                                          </Button>
                                                        </td>
                                                        <td className="py-1 px-1.5">
                                                          <div className="flex justify-center items-center gap-0.5">
                                                            <Button
                                                              type="button"
                                                              variant="ghost"
                                                              size="icon"
                                                              className="h-6 w-6"
                                                              disabled={index === 0}
                                                              onClick={() =>
                                                                moveLanguage(lang.code, -1)
                                                              }
                                                              title={`Move ${lang.name} earlier`}
                                                              aria-label={`Move ${lang.name} earlier`}
                                                            >
                                                              <ChevronUp
                                                                className="h-3 w-3"
                                                                aria-hidden="true"
                                                              />
                                                            </Button>
                                                            <Button
                                                              type="button"
                                                              variant="ghost"
                                                              size="icon"
                                                              className={`h-6 w-6 ${activeVideoBarIndex === index ? "text-primary bg-primary/10 border border-primary/30" : "text-muted-foreground hover:text-foreground"}`}
                                                              onClick={() =>
                                                                handleSetVideoBarPosition(index)
                                                              }
                                                              title={`Place video playing precedence before ${lang.name}`}
                                                              aria-label={`Place video playing precedence before ${lang.name}`}
                                                              data-testid={`btn-place-video-before-${lang.code}`}
                                                            >
                                                              <Film
                                                                className="h-3 w-3"
                                                                aria-hidden="true"
                                                              />
                                                            </Button>
                                                            <Button
                                                              type="button"
                                                              variant="ghost"
                                                              size="icon"
                                                              className="h-6 w-6"
                                                              disabled={
                                                                index === orderedLangs.length - 1
                                                              }
                                                              onClick={() =>
                                                                moveLanguage(lang.code, 1)
                                                              }
                                                              title={`Move ${lang.name} later`}
                                                              aria-label={`Move ${lang.name} later`}
                                                            >
                                                              <ChevronDown
                                                                className="h-3 w-3"
                                                                aria-hidden="true"
                                                              />
                                                            </Button>
                                                          </div>
                                                        </td>
                                                      </tr>
                                                      {isExpanded && (
                                                        <tr
                                                          key={`${lang.code}-url-drawer-${index}`}
                                                          data-testid={`url-input-row-${lang.code}`}
                                                          className="bg-primary/5 border-y border-primary/20"
                                                        >
                                                          <td colSpan={9} className="p-2.5">
                                                            <div className="space-y-2 max-w-xl text-xs">
                                                              <div className="flex items-center justify-between">
                                                                <span className="font-semibold text-foreground flex items-center gap-1.5">
                                                                  <Link2 className="h-3.5 w-3.5 text-primary" />
                                                                  <span>
                                                                    Subtitle URL for {lang.name} (
                                                                    {lang.code})
                                                                  </span>
                                                                </span>
                                                                <button
                                                                  type="button"
                                                                  onClick={() =>
                                                                    setExpandedTableUrlLang(null)
                                                                  }
                                                                  className="text-muted-foreground hover:text-foreground text-[11px]"
                                                                >
                                                                  ✕ Close
                                                                </button>
                                                              </div>

                                                              <div className="flex items-center gap-2">
                                                                <input
                                                                  type="text"
                                                                  id={`table-url-input-${lang.code}`}
                                                                  data-testid={`table-url-input-${lang.code}`}
                                                                  value={
                                                                    tableUrlInputs[lang.code] ?? ""
                                                                  }
                                                                  onChange={(e) =>
                                                                    setTableUrlInputs((prev) => ({
                                                                      ...prev,
                                                                      [lang.code]: e.target.value,
                                                                    }))
                                                                  }
                                                                  placeholder={`e.g. /fixtures/${videoId || "L2Ryrr6txwA"}/${lang.code}.json or https://...`}
                                                                  className="flex-1 rounded-md border border-input bg-background px-2.5 py-1 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                                                                />
                                                                <Button
                                                                  type="button"
                                                                  size="sm"
                                                                  id={`table-fetch-url-${lang.code}`}
                                                                  data-testid={`table-fetch-url-${lang.code}`}
                                                                  disabled={
                                                                    status?.loading ||
                                                                    !(
                                                                      tableUrlInputs[lang.code] ||
                                                                      ""
                                                                    ).trim()
                                                                  }
                                                                  onClick={() =>
                                                                    handleFetchTableUrl(
                                                                      lang.code,
                                                                      lang.name,
                                                                    )
                                                                  }
                                                                  className="h-7 text-xs px-2.5 shrink-0"
                                                                >
                                                                  {status?.loading ? (
                                                                    <>
                                                                      <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                                                                      Loading…
                                                                    </>
                                                                  ) : (
                                                                    "Fetch Subtitles"
                                                                  )}
                                                                </Button>
                                                              </div>

                                                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                                                <button
                                                                  type="button"
                                                                  onClick={() => {
                                                                    const sample = `/fixtures/${videoId || "L2Ryrr6txwA"}/${lang.code}.json`;
                                                                    setTableUrlInputs((prev) => ({
                                                                      ...prev,
                                                                      [lang.code]: sample,
                                                                    }));
                                                                  }}
                                                                  className="text-primary hover:underline flex items-center gap-1"
                                                                >
                                                                  <FileText className="h-3 w-3" />
                                                                  <span>Use sample fixture</span>
                                                                </button>
                                                                {cueCount ? (
                                                                  <span className="text-muted-foreground font-mono">
                                                                    Active track: {cueCount} cues
                                                                  </span>
                                                                ) : null}
                                                              </div>

                                                              {/* Voice selection */}
                                                              <div className="flex items-center gap-2 pt-1.5 border-t border-border/50 text-xs">
                                                                <span className="text-muted-foreground shrink-0">
                                                                  Voice:
                                                                </span>
                                                                <select
                                                                  aria-label={`${lang.name} voice`}
                                                                  value={
                                                                    voiceSelections[lang.code] ?? ""
                                                                  }
                                                                  onChange={(e) => {
                                                                    const value = e.target.value;
                                                                    setVoiceSelections(
                                                                      (current) => {
                                                                        const next = {
                                                                          ...current,
                                                                          [lang.code]: value,
                                                                        };
                                                                        try {
                                                                          localStorage.setItem(
                                                                            "yt_tts_voice_selections_v1",
                                                                            JSON.stringify(next),
                                                                          );
                                                                        } catch {
                                                                          // ignore storage write errors
                                                                        }
                                                                        return next;
                                                                      },
                                                                    );
                                                                  }}
                                                                  disabled={
                                                                    languageVoices.length === 0
                                                                  }
                                                                  className="w-full sm:w-64 truncate rounded border border-input bg-background px-1.5 py-0.5 text-xs disabled:opacity-60"
                                                                >
                                                                  <option value="">
                                                                    {languageVoices.length === 0
                                                                      ? "Device voice"
                                                                      : "Default voice"}
                                                                  </option>
                                                                  {languageVoices.map(
                                                                    (voice, voiceIndex) => (
                                                                      <option
                                                                        key={getUniqueVoiceKey(
                                                                          voice,
                                                                          voiceIndex,
                                                                        )}
                                                                        value={
                                                                          voice.voiceURI ||
                                                                          voice.name
                                                                        }
                                                                      >
                                                                        {voice.name}{" "}
                                                                        {voice.lang
                                                                          ? `(${voice.lang})`
                                                                          : ""}
                                                                      </option>
                                                                    ),
                                                                  )}
                                                                </select>
                                                              </div>

                                                              {status?.message && (
                                                                <div
                                                                  data-testid={`table-url-status-${lang.code}`}
                                                                  className={`p-2 rounded text-[11px] flex items-start gap-1.5 border ${
                                                                    status.type === "success"
                                                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800"
                                                                      : status.type === "error"
                                                                        ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800"
                                                                        : "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-800"
                                                                  }`}
                                                                >
                                                                  {status.type === "success" ? (
                                                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                                                  ) : status.type === "error" ? (
                                                                    <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                                                                  ) : (
                                                                    <RefreshCw className="h-3.5 w-3.5 text-blue-600 animate-spin shrink-0 mt-0.5" />
                                                                  )}
                                                                  <span className="flex-1">
                                                                    {status.message}
                                                                  </span>
                                                                </div>
                                                              )}
                                                            </div>
                                                          </td>
                                                        </tr>
                                                      )}
                                                      {activeVideoBarIndex === index + 1 && (
                                                        <VideoPlaybackPrecedenceBar
                                                          asTableRow
                                                          colSpan={9}
                                                          currentPosition={index + 1}
                                                          totalRecords={orderedLangs.length}
                                                          onMoveUp={() =>
                                                            handleSetVideoBarPosition(index)
                                                          }
                                                          onMoveDown={() =>
                                                            handleSetVideoBarPosition(
                                                              Math.min(
                                                                orderedLangs.length,
                                                                index + 2,
                                                              ),
                                                            )
                                                          }
                                                          onPlaceAtTop={() =>
                                                            handleSetVideoBarPosition(0)
                                                          }
                                                          onPlaceAtBottom={() =>
                                                            handleSetVideoBarPosition(
                                                              orderedLangs.length,
                                                            )
                                                          }
                                                        />
                                                      )}
                                                    </Fragment>
                                                  );
                                                })}
                                              </>
                                            )}
                                          </MemoBlock>
                                        </tbody>
                                      </table>
                                    </div>
                                  );
                                })()}
                                {(() => {
                                  const pendingFetchAgainLangs =
                                    activeFailedToFetch.length > 0
                                      ? activeFailedToFetch
                                      : failedLangs.length > 0
                                        ? languagesToFetchNext
                                        : [];
                                  if (pendingFetchAgainLangs.length === 0) return null;
                                  return (
                                    <div
                                      id="subtitles-failed-fetch-alert"
                                      data-testid="subtitles-failed-fetch-alert"
                                      className="mt-3 flex items-center justify-between p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-xs"
                                    >
                                      <span className="text-destructive font-medium">
                                        Failed to fetch subtitles:{" "}
                                        {pendingFetchAgainLangs.join(", ")}
                                      </span>
                                      <button
                                        type="button"
                                        data-testid="subtitles-manual-fetch"
                                        onClick={manualFetchFailed}
                                        className="inline-flex items-center gap-1 rounded bg-destructive/20 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/30 cursor-pointer"
                                      >
                                        <RefreshCw className="h-3 w-3" />
                                        Fetch again ({pendingFetchAgainLangs.join(", ")})
                                      </button>
                                    </div>
                                  );
                                })()}
                              </>
                            )}

                            {panelId === "subtitles" && (
                              <section
                                className="space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3"
                                aria-label="Parallel subtitles table"
                                data-testid="advanced-parallel-subtitles"
                                data-control-category="daily-usage"
                              >
                                <h3 className="text-xs font-semibold text-foreground">
                                  Parallel subtitles
                                </h3>
                                <SubtitlesTablePanel
                                  isAndroid={isAndroid}
                                  rows={rows}
                                  displayedRows={displayedRows}
                                  cols={cols}
                                  baseLanguage={baseLanguage}
                                  subtitlesLimit={subtitlesLimit}
                                  setSubtitlesLimit={setSubtitlesLimit}
                                  subtitlesPage={subtitlesPage}
                                  setSubtitlesPage={setSubtitlesPage}
                                  active={active}
                                  speakingRow={speakingRow}
                                  allFavoritesAligned={allFavoritesAligned}
                                  targetLanguages={targetLanguages}
                                  speechProgress={speechProgress}
                                  tracks={tracks}
                                  onSeek={seek}
                                  onSelectBaseLanguage={handleSelectDefaultSubtitle}
                                  spokenLangs={spoken}
                                  ttsRatios={ttsRatios}
                                  primaryTtsLang={primaryTtsLang}
                                  hasCachedAi={hasCachedAi}
                                  onLoadCachedAiSubtitles={handleLoadCachedAiFromViewer}
                                  parserConfig={simpleParserConfig}
                                  onParserConfigChange={handleSimpleParserConfigChange}
                                  onScrollToActivePosition={handleScrollToActivePosition}
                                  onSpeakCue={handleSpeakCue}
                                  blacklist={ttsBlacklist}
                                  onTablePlay={handlePlayVideo}
                                  tableDisplayMode={tableDisplayMode}
                                  onTableDisplayModeChange={handleTableDisplayModeChange}
                                  criteriaMatchAction={criteriaMatchAction}
                                  onCriteriaMatchActionChange={handleCriteriaMatchActionChange}
                                  languageMaxWords={languageMaxWords}
                                  onLanguageMaxWordsChange={handleLanguageMaxWordsChange}
                                  languageSkipIncomplete={languageSkipIncomplete}
                                  onLanguageSkipIncompleteChange={
                                    handleLanguageSkipIncompleteChange
                                  }
                                  onResetAllLanguageCriteria={handleResetAllLanguageCriteria}
                                />
                                {currentAccordionStage === 2 && (
                                  <div
                                    id="stage-2-table-navigation"
                                    data-testid="stage-2-table-navigation"
                                    className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border mt-3"
                                  >
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setShowOtherSettingsAccordions(false);
                                        setCurrentAccordionStage(1);
                                        setOpenPanels((prev) => ({ ...prev, languages: true }));
                                      }}
                                      className="gap-1.5 text-xs h-8"
                                    >
                                      <ArrowLeft className="h-3.5 w-3.5" />
                                      <span>Back to Learning Goals</span>
                                    </Button>
                                    <Button
                                      id="stage-2-to-video-button"
                                      data-testid="stage-2-to-video-button"
                                      type="button"
                                      size="sm"
                                      onClick={() => {
                                        setShowOtherSettingsAccordions(false);
                                        setShowWordBalloonLearningView(false);
                                        try {
                                          localStorage.setItem(
                                            "subtitle_sync_word_balloon_learning_view",
                                            "false",
                                          );
                                        } catch {
                                          // ignore storage error
                                        }
                                        setCurrentAccordionStage(3);
                                        setOpenPanels((prev) => ({
                                          ...prev,
                                          player: true,
                                        }));
                                      }}
                                      className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold px-4 text-xs h-8 shadow-sm flex items-center gap-1.5"
                                    >
                                      <span>NEXT to Video (Stage 3)</span>
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                )}
                              </section>
                            )}
                          </AccordionSection>
                        </div>
                      );
                    })}
                </div>

                {debugMode && currentAccordionStage === 6 && (
                  <div className="px-4 md:px-6 pb-6" data-testid="advanced-history-stage-container">
                    <TtsPlayHistoryPanel
                      currentVideoId={videoId}
                      onReplayEntry={handleReplayHistoryEntry}
                      onNavigateToVideo={handleNavigateToHistoryVideo}
                    />
                  </div>
                )}

                <div
                  id="version-details-container"
                  data-testid="version-details-container"
                  className={showVersionDetails ? "block" : "hidden"}
                >
                  <ApkReleasesFooter
                    apkReleaseLinks={apkReleaseLinks}
                    onOpenApkModal={() => setApkModalOpen(true)}
                  />
                </div>
              </div>
            </>
          )}

          {/* Universal Log Element: placed on the bottom of every page/stage */}
          <div
            id="bottom-log-viewer-container"
            data-testid="bottom-log-viewer-container"
            className={showBottomLogViewer ? "block" : "hidden"}
          >
            <BottomLogViewer
              isVisible={showBottomLogViewer}
              dockToViewport={true}
              defaultExpanded={true}
              onClose={() => {
                setShowBottomLogViewer(false);
                try {
                  sessionStorage.setItem("yt_show_bottom_log", "false");
                  localStorage.setItem("yt_show_bottom_log", "false");
                } catch {
                  // ignore storage errors
                }
              }}
            />
          </div>

          {isDeveloperMode && debugMode && networkInspectorOpen && (
            <NetworkRequestsInspector
              isOpen={networkInspectorOpen}
              onClose={() => setNetworkInspectorOpen(false)}
              onFetchAgainWithSession={(url) => handleFetchAgain(url, true)}
              onFetchAgainAnon={(url) => handleFetchAgain(url, false)}
              onFetchAgainViaServer={handleFetchAgainViaServer}
              onUseTheseSubtitles={handleUseTheseSubtitles}
              isAndroid={isAndroid}
              useFetchServer={useFetchServer}
              onToggleUseFetchServer={handleToggleUseFetchServer}
              fetchServerUrl={fetchServerUrl}
              onUpdateFetchServerUrl={handleUpdateFetchServerUrl}
            />
          )}
          {isDeveloperMode && debugMode && actionLogsOpen && (
            <StateMachineActionLogsInspector
              isOpen={actionLogsOpen}
              onClose={() => setActionLogsOpen(false)}
            />
          )}
          {urlModalLang !== null && (
            <LanguageSubtitleUrlModal
              isOpen={urlModalLang !== null}
              onClose={() => setUrlModalLang(null)}
              langCode={urlModalLang}
              langName={urlModalLang ? getLanguageMeta(urlModalLang).name : ""}
              currentVideoId={videoId}
              onSaveTrack={handleSaveTrackFromUrl}
              existingTrack={urlModalLang && tracks ? tracks[urlModalLang] : null}
            />
          )}
          {apkModalOpen && (
            <ApkReleaseModal isOpen={apkModalOpen} onClose={() => setApkModalOpen(false)} />
          )}
          {shareModalOpen && (
            <ShareStateModal
              open={shareModalOpen}
              onOpenChange={setShareModalOpen}
              videoId={videoId}
              baseLanguage={baseLanguage || "en"}
              targetLanguages={targetLanguages}
              favoriteLanguages={favoriteLanguages}
              observedUrl={
                observedUrl ||
                (typeof window !== "undefined"
                  ? window.AndroidNativeShell?.getLastObservedTimedTextUrl?.()
                  : undefined)
              }
              rawJson3Track={tracks && baseLanguage ? tracks[baseLanguage] : null}
              openRouterApiKey={getOpenRouterApiKeySetting()}
              ttsProvider={lovableTtsProviderState}
              isAndroid={isAndroid}
            />
          )}
          {ttsValidationModalOpen && (
            <TtsLanguageValidationModal
              open={ttsValidationModalOpen}
              onOpenChange={setTtsValidationModalOpen}
              baseLanguage={baseLanguage || "en"}
              primaryTtsLang={primaryTtsLang}
              targetLanguages={targetLanguages}
              spokenLanguages={spoken}
              rates={rates}
              voiceSelections={voiceSelections}
              blacklistedLanguages={ttsBlacklist}
              isAndroid={isAndroid}
              useAlternativeTts={useAlternativeTtsState}
              alternativeTtsMode={alternativeTtsModeState}
              onReportUpdated={setTtsScanReport}
            />
          )}
          {isSettingsBackupModalOpen && (
            <SettingsBackupModal
              isOpen={isSettingsBackupModalOpen}
              initialTab={settingsBackupModalTab}
              onClose={() => setIsSettingsBackupModalOpen(false)}
              onSettingsImported={handleSettingsImported}
            />
          )}
          <SubtitleFetchToast
            floating={true}
            onViewSubtitles={() => {
              setOpenPanels((prev) => ({ ...prev, subtitles: true }));
            }}
          />
          <FloatingDraggablePauseButton
            isSetupPaused={isSetupPaused}
            onToggleSetupPause={toggleSetupPause}
            isAutoScrollEnabled={autoFocus}
            onToggleAutoScroll={handleFloatingToggleAutoScroll}
            isTtsPlayEnabled={isTtsPlayEnabled}
            onToggleTtsPlay={handleFloatingToggleTtsPlay}
            isVideoPlaying={isVideoPlaying}
            isSpeaking={Boolean(speakingLang)}
            pauseReason={pauseReason}
            onTogglePlay={handleTogglePlay}
            onPlay={handleFloatingPlayVideo}
            onPause={handlePauseVideo}
            currentTimeSec={playbackCurrentTime}
            durationSec={playbackDuration}
            nativeTtsLang={currentTtsPlayLang || targetLanguages[0] || baseLanguage || "en"}
            nativeTtsRate={
              rates[currentTtsPlayLang || targetLanguages[0] || baseLanguage || "en"] ?? 1.0
            }
            onOpenOpenRouterSettings={handleNavigateToOpenRouterSetup}
            onOpenTtsServiceSettings={handleNavigateToTtsSetup}
            isListeningGameOpen={isListeningGameActiveInView}
            isListeningGamePlaying={listeningGamePlaybackState.isPlaying}
            listeningGameProgressLabel={
              listeningGamePlaybackState.isPlaying &&
              listeningGamePlaybackState.current &&
              listeningGamePlaybackState.total
                ? `${listeningGamePlaybackState.current}/${listeningGamePlaybackState.total}`
                : null
            }
            onPlayListeningGame={handlePlayListeningGameFromFloating}
            onStopListeningGame={handleStopListeningGameFromFloating}
            onToggleListeningGame={handleToggleListeningGameFromFloating}
          />
          <FloatingErrorButton />
          <PerformanceLevelGraphWidget
            isOpen={showPerformanceGraph}
            onClose={() => setShowPerformanceGraph(false)}
          />
          {/* Auto-Fetching Subtitles widget: folded and hidden by default on refresh */}
          <div
            id="autofetch-subtitles-container"
            data-testid="autofetch-subtitles-container"
            className={showAutoFetchSubtitles ? "block" : "hidden"}
          >
            <FloatingSubtitleRetryIndicator
              targetLanguages={targetLanguages}
              tracks={tracks}
              onFetchLanguage={handleFloatingFetchSingleLanguage}
              isFetching={isFetchingSubtitles || queueIsExecuting || isSubtitlesPending}
              autoRetryEnabled={autoRetrySubtitles}
              minPacingSec={retryPacingMinSec}
              maxPacingSec={retryPacingMaxSec}
              onToggleAutoRetry={handleToggleAutoRetry}
              debugMode={debugMode}
              defaultMinimized={true}
              isVisible={showAutoFetchSubtitles}
            />
          </div>
          {videoMetadataModalOpen && (
            <VideoMetadataModal
              open={videoMetadataModalOpen}
              onOpenChange={setVideoMetadataModalOpen}
              metadata={videoMetadata}
              videoId={videoId}
              onRefreshMetadata={() => {
                if (!videoId) return;
                fetchVideoMetadata(videoId, {
                  forceRefresh: true,
                  player: player.current,
                }).then((meta) => {
                  if (meta) {
                    setVideoMetadata({ ...meta });
                  }
                });
              }}
            />
          )}
          {debugMode && showCanvasBalloonGame && (
            <CanvasBalloonGame
              currentSentence={currentAlternativeSentence}
              baseLanguage={baseLanguage}
              baseLanguageName={baseLanguageName}
              targetLanguage={currentTtsPlayLang || targetLanguages[0] || "he"}
              targetLanguageName={currentTtsPlayLangName || "Target"}
              targetTranslation={currentAlternativeTranslation}
              availableTargetLanguages={availableAlternativeTtsLanguages}
              onSelectTargetLanguage={setSelectedAlternativeTtsLang}
              activeRowIndex={active >= 0 ? active : 0}
              totalRows={rows.length}
              onPrevSentence={handlePrevSection}
              onNextSentence={handleNextSection}
              onReplaySentence={handleReplaySection}
              onCloseGame={() => setShowCanvasBalloonGame(false)}
              onSpeakText={handleSpeakTextFromAlternativeView}
              initialFullScreen={true}
            />
          )}
        </>
      )}
    </div>
  );
}

export { AccordionSection } from "@/components/AccordionSection";
export { SubtitleRow } from "@/components/SubtitleRow";
export { HighlightedSubtitle } from "@/components/HighlightedSubtitle";
export { SubtitlesTablePanel } from "@/components/SubtitlesTablePanel";
export { ApkReleasesFooter } from "@/components/ApkReleasesFooter";
export { VideoPlayground } from "@/components/VideoPlayground";
