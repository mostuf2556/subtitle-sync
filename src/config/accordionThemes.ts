export type PanelId =
  | "fetchedSubtitles"
  | "player"
  | "playback"
  | "charsRemoval"
  | "parser"
  | "languages"
  | "subtitles"
  | "library";

export interface PanelConfig {
  id: PanelId;
  title: string;
}

export const PANELS: PanelConfig[] = [
  { id: "fetchedSubtitles", title: "Fetched Subtitles & Statistics" },
  { id: "player", title: "Video" },
  { id: "playback", title: "Settings" },
  { id: "charsRemoval", title: "Special characters removal" },
  { id: "parser", title: "Parser" },
  { id: "languages", title: "Languages" },
  { id: "subtitles", title: "Parallel subtitles" },
  { id: "library", title: "Video library" },
];

export interface AccordionTheme {
  borderLeft: string;
  summaryBg: string;
  badgeBg: string;
  dotBg: string;
  tagColor: string;
  panelBg: string;
  titleText?: string;
  iconText?: string;
}

export const ACCORDION_THEMES: Record<PanelId, AccordionTheme> = {
  fetchedSubtitles: {
    borderLeft: "border-l-4 border-l-cyan-500",
    summaryBg:
      "bg-cyan-100/75 hover:bg-cyan-200/70 dark:bg-cyan-950/55 dark:hover:bg-cyan-900/60",
    badgeBg: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35",
    dotBg: "bg-cyan-500",
    tagColor: "cyan",
    panelBg: "bg-cyan-50/35 dark:bg-cyan-950/30 border-cyan-300/60 dark:border-cyan-800/50",
    titleText: "text-cyan-900 dark:text-cyan-200",
    iconText: "text-cyan-600 dark:text-cyan-400",
  },
  player: {
    borderLeft: "border-l-4 border-l-blue-500",
    summaryBg:
      "bg-blue-100/75 hover:bg-blue-200/70 dark:bg-blue-950/55 dark:hover:bg-blue-900/60",
    badgeBg: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/35",
    dotBg: "bg-blue-500",
    tagColor: "blue",
    panelBg: "bg-blue-50/35 dark:bg-blue-950/30 border-blue-300/60 dark:border-blue-800/50",
    titleText: "text-blue-900 dark:text-blue-200",
    iconText: "text-blue-600 dark:text-blue-400",
  },
  playback: {
    borderLeft: "border-l-4 border-l-emerald-500",
    summaryBg:
      "bg-emerald-100/75 hover:bg-emerald-200/70 dark:bg-emerald-950/55 dark:hover:bg-emerald-900/60",
    badgeBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    dotBg: "bg-emerald-500",
    tagColor: "emerald",
    panelBg:
      "bg-emerald-50/35 dark:bg-emerald-950/30 border-emerald-300/60 dark:border-emerald-800/50",
    titleText: "text-emerald-900 dark:text-emerald-200",
    iconText: "text-emerald-600 dark:text-emerald-400",
  },
  charsRemoval: {
    borderLeft: "border-l-4 border-l-indigo-500",
    summaryBg:
      "bg-indigo-100/75 hover:bg-indigo-200/70 dark:bg-indigo-950/55 dark:hover:bg-indigo-900/60",
    badgeBg: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
    dotBg: "bg-indigo-500",
    tagColor: "indigo",
    panelBg:
      "bg-indigo-50/35 dark:bg-indigo-950/30 border-indigo-300/60 dark:border-indigo-800/50",
    titleText: "text-indigo-900 dark:text-indigo-200",
    iconText: "text-indigo-600 dark:text-indigo-400",
  },
  parser: {
    borderLeft: "border-l-4 border-l-amber-500",
    summaryBg:
      "bg-amber-100/75 hover:bg-amber-200/70 dark:bg-amber-950/55 dark:hover:bg-amber-900/60",
    badgeBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
    dotBg: "bg-amber-500",
    tagColor: "amber",
    panelBg: "bg-amber-50/35 dark:bg-amber-950/30 border-amber-300/60 dark:border-amber-800/50",
    titleText: "text-amber-900 dark:text-amber-200",
    iconText: "text-amber-600 dark:text-amber-400",
  },
  languages: {
    borderLeft: "border-l-4 border-l-purple-500",
    summaryBg:
      "bg-purple-100/75 hover:bg-purple-200/70 dark:bg-purple-950/55 dark:hover:bg-purple-900/60",
    badgeBg: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
    dotBg: "bg-purple-500",
    tagColor: "purple",
    panelBg:
      "bg-purple-50/35 dark:bg-purple-950/30 border-purple-300/60 dark:border-purple-800/50",
    titleText: "text-purple-900 dark:text-purple-200",
    iconText: "text-purple-600 dark:text-purple-400",
  },
  subtitles: {
    borderLeft: "border-l-4 border-l-teal-500",
    summaryBg:
      "bg-teal-100/75 hover:bg-teal-200/70 dark:bg-teal-950/55 dark:hover:bg-teal-900/60",
    badgeBg: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35",
    dotBg: "bg-teal-500",
    tagColor: "teal",
    panelBg: "bg-teal-50/35 dark:bg-teal-950/30 border-teal-300/60 dark:border-teal-800/50",
    titleText: "text-teal-900 dark:text-teal-200",
    iconText: "text-teal-600 dark:text-teal-400",
  },
  library: {
    borderLeft: "border-l-4 border-l-rose-500",
    summaryBg:
      "bg-rose-100/75 hover:bg-rose-200/70 dark:bg-rose-950/55 dark:hover:bg-rose-900/60",
    badgeBg: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
    dotBg: "bg-rose-500",
    tagColor: "rose",
    panelBg: "bg-rose-50/35 dark:bg-rose-950/30 border-rose-300/60 dark:border-rose-800/50",
    titleText: "text-rose-900 dark:text-rose-200",
    iconText: "text-rose-600 dark:text-rose-400",
  },
};

export type SettingsAccordionType =
  | "openrouter"
  | "ttsService"
  | "playback"
  | "charsRemoval"
  | "parser"
  | "fetchedSubtitles"
  | "subtitleFetching";

/**
 * Distinct color themes for Settings sub-accordions across both Advanced and Beginner modes.
 */
export const SETTINGS_ACCORDION_THEMES: Record<SettingsAccordionType, AccordionTheme> = {
  openrouter: {
    borderLeft: "border-l-4 border-l-fuchsia-500",
    summaryBg:
      "bg-fuchsia-100/65 hover:bg-fuchsia-200/60 dark:bg-fuchsia-950/45 dark:hover:bg-fuchsia-900/55",
    badgeBg: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/35",
    dotBg: "bg-fuchsia-500",
    tagColor: "fuchsia",
    panelBg:
      "bg-fuchsia-50/25 dark:bg-fuchsia-950/25 border-fuchsia-300/55 dark:border-fuchsia-800/45",
    titleText: "text-fuchsia-800 dark:text-fuchsia-200",
    iconText: "text-fuchsia-600 dark:text-fuchsia-400",
  },
  ttsService: {
    borderLeft: "border-l-4 border-l-violet-500",
    summaryBg:
      "bg-violet-100/65 hover:bg-violet-200/60 dark:bg-violet-950/45 dark:hover:bg-violet-900/55",
    badgeBg: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35",
    dotBg: "bg-violet-500",
    tagColor: "violet",
    panelBg:
      "bg-violet-50/25 dark:bg-violet-950/25 border-violet-300/55 dark:border-violet-800/45",
    titleText: "text-violet-800 dark:text-violet-200",
    iconText: "text-violet-600 dark:text-violet-400",
  },
  playback: {
    borderLeft: "border-l-4 border-l-emerald-500",
    summaryBg:
      "bg-emerald-100/65 hover:bg-emerald-200/60 dark:bg-emerald-950/45 dark:hover:bg-emerald-900/55",
    badgeBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
    dotBg: "bg-emerald-500",
    tagColor: "emerald",
    panelBg:
      "bg-emerald-50/25 dark:bg-emerald-950/25 border-emerald-300/55 dark:border-emerald-800/45",
    titleText: "text-emerald-800 dark:text-emerald-200",
    iconText: "text-emerald-600 dark:text-emerald-400",
  },
  charsRemoval: {
    borderLeft: "border-l-4 border-l-indigo-500",
    summaryBg:
      "bg-indigo-100/65 hover:bg-indigo-200/60 dark:bg-indigo-950/45 dark:hover:bg-indigo-900/55",
    badgeBg: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
    dotBg: "bg-indigo-500",
    tagColor: "indigo",
    panelBg:
      "bg-indigo-50/25 dark:bg-indigo-950/25 border-indigo-300/55 dark:border-indigo-800/45",
    titleText: "text-indigo-800 dark:text-indigo-200",
    iconText: "text-indigo-600 dark:text-indigo-400",
  },
  parser: {
    borderLeft: "border-l-4 border-l-amber-500",
    summaryBg:
      "bg-amber-100/65 hover:bg-amber-200/60 dark:bg-amber-950/45 dark:hover:bg-amber-900/55",
    badgeBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
    dotBg: "bg-amber-500",
    tagColor: "amber",
    panelBg: "bg-amber-50/25 dark:bg-amber-950/25 border-amber-300/55 dark:border-amber-800/45",
    titleText: "text-amber-800 dark:text-amber-200",
    iconText: "text-amber-600 dark:text-amber-400",
  },
  fetchedSubtitles: {
    borderLeft: "border-l-4 border-l-sky-500",
    summaryBg: "bg-sky-100/65 hover:bg-sky-200/60 dark:bg-sky-950/45 dark:hover:bg-sky-900/55",
    badgeBg: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
    dotBg: "bg-sky-500",
    tagColor: "sky",
    panelBg: "bg-sky-50/25 dark:bg-sky-950/25 border-sky-300/55 dark:border-sky-800/45",
    titleText: "text-sky-800 dark:text-sky-200",
    iconText: "text-sky-600 dark:text-sky-400",
  },
  subtitleFetching: {
    borderLeft: "border-l-4 border-l-rose-500",
    summaryBg:
      "bg-rose-100/65 hover:bg-rose-200/60 dark:bg-rose-950/45 dark:hover:bg-rose-900/55",
    badgeBg: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
    dotBg: "bg-rose-500",
    tagColor: "rose",
    panelBg: "bg-rose-50/25 dark:bg-rose-950/25 border-rose-300/55 dark:border-rose-800/45",
    titleText: "text-rose-800 dark:text-rose-200",
    iconText: "text-rose-600 dark:text-rose-400",
  },
};

const GOAL_THEME_PURPLE: AccordionTheme = {
  borderLeft: "border-l-4 border-l-purple-500",
  summaryBg:
    "bg-purple-100/65 hover:bg-purple-200/60 dark:bg-purple-950/45 dark:hover:bg-purple-900/55",
  badgeBg: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35",
  dotBg: "bg-purple-500",
  tagColor: "purple",
  panelBg: "bg-purple-50/25 dark:bg-purple-950/25 border-purple-300/55 dark:border-purple-800/45",
  titleText: "text-purple-900 dark:text-purple-200",
  iconText: "text-purple-600 dark:text-purple-400",
};

const GOAL_THEME_ROSE: AccordionTheme = {
  borderLeft: "border-l-4 border-l-rose-500",
  summaryBg: "bg-rose-100/65 hover:bg-rose-200/60 dark:bg-rose-950/45 dark:hover:bg-rose-900/55",
  badgeBg: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35",
  dotBg: "bg-rose-500",
  tagColor: "rose",
  panelBg: "bg-rose-50/25 dark:bg-rose-950/25 border-rose-300/55 dark:border-rose-800/45",
  titleText: "text-rose-900 dark:text-rose-200",
  iconText: "text-rose-600 dark:text-rose-400",
};

const GOAL_THEME_EMERALD: AccordionTheme = {
  borderLeft: "border-l-4 border-l-emerald-500",
  summaryBg:
    "bg-emerald-100/65 hover:bg-emerald-200/60 dark:bg-emerald-950/45 dark:hover:bg-emerald-900/55",
  badgeBg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35",
  dotBg: "bg-emerald-500",
  tagColor: "emerald",
  panelBg:
    "bg-emerald-50/25 dark:bg-emerald-950/25 border-emerald-300/55 dark:border-emerald-800/45",
  titleText: "text-emerald-900 dark:text-emerald-200",
  iconText: "text-emerald-600 dark:text-emerald-400",
};

const GOAL_THEME_TEAL: AccordionTheme = {
  borderLeft: "border-l-4 border-l-teal-500",
  summaryBg: "bg-teal-100/65 hover:bg-teal-200/60 dark:bg-teal-950/45 dark:hover:bg-teal-900/55",
  badgeBg: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35",
  dotBg: "bg-teal-500",
  tagColor: "teal",
  panelBg: "bg-teal-50/25 dark:bg-teal-950/25 border-teal-300/55 dark:border-teal-800/45",
  titleText: "text-teal-900 dark:text-teal-200",
  iconText: "text-teal-600 dark:text-teal-400",
};

const GOAL_THEME_BLUE: AccordionTheme = {
  borderLeft: "border-l-4 border-l-blue-500",
  summaryBg: "bg-blue-100/65 hover:bg-blue-200/60 dark:bg-blue-950/45 dark:hover:bg-blue-900/55",
  badgeBg: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/35",
  dotBg: "bg-blue-500",
  tagColor: "blue",
  panelBg: "bg-blue-50/25 dark:bg-blue-950/25 border-blue-300/55 dark:border-blue-800/45",
  titleText: "text-blue-900 dark:text-blue-200",
  iconText: "text-blue-600 dark:text-blue-400",
};

const GOAL_THEME_AMBER: AccordionTheme = {
  borderLeft: "border-l-4 border-l-amber-500",
  summaryBg:
    "bg-amber-100/65 hover:bg-amber-200/60 dark:bg-amber-950/45 dark:hover:bg-amber-900/55",
  badgeBg: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35",
  dotBg: "bg-amber-500",
  tagColor: "amber",
  panelBg: "bg-amber-50/25 dark:bg-amber-950/25 border-amber-300/55 dark:border-amber-800/45",
  titleText: "text-amber-900 dark:text-amber-200",
  iconText: "text-amber-600 dark:text-amber-400",
};

const GOAL_THEME_ORANGE: AccordionTheme = {
  borderLeft: "border-l-4 border-l-orange-500",
  summaryBg:
    "bg-orange-100/65 hover:bg-orange-200/60 dark:bg-orange-950/45 dark:hover:bg-orange-900/55",
  badgeBg: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35",
  dotBg: "bg-orange-500",
  tagColor: "orange",
  panelBg: "bg-orange-50/25 dark:bg-orange-950/25 border-orange-300/55 dark:border-orange-800/45",
  titleText: "text-orange-900 dark:text-orange-200",
  iconText: "text-orange-600 dark:text-orange-400",
};

const GOAL_THEME_CYAN: AccordionTheme = {
  borderLeft: "border-l-4 border-l-cyan-500",
  summaryBg: "bg-cyan-100/65 hover:bg-cyan-200/60 dark:bg-cyan-950/45 dark:hover:bg-cyan-900/55",
  badgeBg: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/35",
  dotBg: "bg-cyan-500",
  tagColor: "cyan",
  panelBg: "bg-cyan-50/25 dark:bg-cyan-950/25 border-cyan-300/55 dark:border-cyan-800/45",
  titleText: "text-cyan-900 dark:text-cyan-200",
  iconText: "text-cyan-600 dark:text-cyan-400",
};

const GOAL_THEME_SKY: AccordionTheme = {
  borderLeft: "border-l-4 border-l-sky-500",
  summaryBg: "bg-sky-100/65 hover:bg-sky-200/60 dark:bg-sky-950/45 dark:hover:bg-sky-900/55",
  badgeBg: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35",
  dotBg: "bg-sky-500",
  tagColor: "sky",
  panelBg: "bg-sky-50/25 dark:bg-sky-950/25 border-sky-300/55 dark:border-sky-800/45",
  titleText: "text-sky-900 dark:text-sky-200",
  iconText: "text-sky-600 dark:text-sky-400",
};

const GOAL_THEME_INDIGO: AccordionTheme = {
  borderLeft: "border-l-4 border-l-indigo-500",
  summaryBg:
    "bg-indigo-100/65 hover:bg-indigo-200/60 dark:bg-indigo-950/45 dark:hover:bg-indigo-900/55",
  badgeBg: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35",
  dotBg: "bg-indigo-500",
  tagColor: "indigo",
  panelBg: "bg-indigo-50/25 dark:bg-indigo-950/25 border-indigo-300/55 dark:border-indigo-800/45",
  titleText: "text-indigo-900 dark:text-indigo-200",
  iconText: "text-indigo-600 dark:text-indigo-400",
};

const GOAL_THEME_VIOLET: AccordionTheme = {
  borderLeft: "border-l-4 border-l-violet-500",
  summaryBg:
    "bg-violet-100/65 hover:bg-violet-200/60 dark:bg-violet-950/45 dark:hover:bg-violet-900/55",
  badgeBg: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35",
  dotBg: "bg-violet-500",
  tagColor: "violet",
  panelBg: "bg-violet-50/25 dark:bg-violet-950/25 border-violet-300/55 dark:border-violet-800/45",
  titleText: "text-violet-900 dark:text-violet-200",
  iconText: "text-violet-600 dark:text-violet-400",
};

/**
 * Distinct color themes for LearningGoalAccordion instances across Advanced & Beginner modes.
 */
export const LEARNING_GOAL_ACCORDION_THEMES: Record<string, AccordionTheme> = {
  "approved-languages": GOAL_THEME_PURPLE,
  "beginner-favorite-languages": GOAL_THEME_PURPLE,
  "narration-blacklist": GOAL_THEME_ROSE,
  "beginner-blacklisted-languages": GOAL_THEME_ROSE,
  "narration-ratios": GOAL_THEME_EMERALD,
  "beginner-narration-ratios": GOAL_THEME_EMERALD,
  "narration-ratios-slider": GOAL_THEME_TEAL,
  "narration-order": GOAL_THEME_BLUE,
  "narration-granularity": GOAL_THEME_AMBER,
  "narration-speed": GOAL_THEME_ORANGE,
  "narration-volume": GOAL_THEME_CYAN,
  "default-source-lang": GOAL_THEME_SKY,
  "beginner-default-language": GOAL_THEME_SKY,
  "beginner-global-features": GOAL_THEME_INDIGO,
  "beginner-tts-speed-voice": GOAL_THEME_VIOLET,
};

const GOAL_THEME_FALLBACK_POOL: AccordionTheme[] = [
  GOAL_THEME_BLUE,
  GOAL_THEME_EMERALD,
  GOAL_THEME_PURPLE,
  GOAL_THEME_AMBER,
  GOAL_THEME_CYAN,
  GOAL_THEME_ROSE,
  GOAL_THEME_INDIGO,
  GOAL_THEME_TEAL,
  GOAL_THEME_ORANGE,
  GOAL_THEME_VIOLET,
];

/**
 * Resolves a distinct color theme for any LearningGoalAccordion by ID.
 */
export function resolveLearningGoalAccordionTheme(id: string): AccordionTheme {
  if (LEARNING_GOAL_ACCORDION_THEMES[id]) {
    return LEARNING_GOAL_ACCORDION_THEMES[id];
  }
  const normalized = id.toLowerCase();
  if (normalized.includes("blacklist")) return GOAL_THEME_ROSE;
  if (normalized.includes("ratio")) return GOAL_THEME_TEAL;
  if (normalized.includes("order")) return GOAL_THEME_BLUE;
  if (normalized.includes("granularity") || normalized.includes("word")) return GOAL_THEME_AMBER;
  if (normalized.includes("speed") || normalized.includes("rate")) return GOAL_THEME_ORANGE;
  if (normalized.includes("volume")) return GOAL_THEME_CYAN;
  if (normalized.includes("source") || normalized.includes("default")) return GOAL_THEME_SKY;
  if (normalized.includes("favorite") || normalized.includes("approved")) return GOAL_THEME_PURPLE;

  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return GOAL_THEME_FALLBACK_POOL[hash % GOAL_THEME_FALLBACK_POOL.length];
}
