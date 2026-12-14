export type Language = 'en' | 'ru';

export type ActivityType = 'static' | 'localRandom' | 'ai';

/** Built-in AI prompts. `custom` uses the text the owner wrote. */
export type AiCategory =
  | 'drawing'
  | 'telegram'
  | 'learn'
  | 'podcast'
  | 'psychology'
  | 'design'
  | 'art'
  | 'custom';

export type Localized = { en: string; ru: string };

export type Alternative = {
  id: string;
  text: Localized;
  sortOrder: number;
};

export type Activity = {
  id: string;
  name: Localized;
  /** Short label on the card chip. Falls back to the name when blank. */
  chip: Localized;
  icon: string | null;
  type: ActivityType;
  staticText: Localized | null;
  aiCategory: AiCategory | null;
  /** Extra note appended to a built-in prompt, or the whole prompt for custom AI. */
  aiInstructions: string;
  enabled: boolean;
  sortOrder: number;
  builtIn: boolean;
  alternatives: Alternative[];
};

export type IdeaSource = 'static' | 'localRandom' | 'ai' | 'offline';

export type IdeaCard = {
  activityId: string;
  activityName: string;
  chip: string;
  icon: string | null;
  source: IdeaSource;
  title: string;
  description: string;
  researchQuestions: string[];
  appleUrl?: string;
  language: Language;
  canRefreshIdea: boolean;
};

export type Completion = {
  id: string;
  activityId: string | null;
  activityName: string;
  icon: string | null;
  title: string;
  description: string;
  researchQuestions: string[];
  source: IdeaSource;
  language: Language;
  completedAt: string;
};

export type GenerationRecord = {
  id: string;
  activityId: string;
  title: string;
  language: Language;
  source: IdeaSource;
  createdAt: string;
};

export type Settings = {
  language: Language;
  /** Saved for later. No audio files are shipped yet. */
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  /** Off unless the owner turns it on. */
  shakeEnabled: boolean;
  /** Extra calm motion. iOS Reduce Motion is always honored as well. */
  reducedMotion: boolean;
  /**
   * Mistral's API is not on the free plan (see README). Calls happen only
   * when this is true and a key is saved.
   */
  mistralFallback: boolean;
  lastActivityId: string | null;
};

export const defaultSettings: Settings = {
  language: 'en',
  soundEnabled: false,
  hapticsEnabled: true,
  shakeEnabled: false,
  reducedMotion: false,
  mistralFallback: false,
  lastActivityId: null,
};

export function pickLocale(text: Localized, language: Language): string {
  const preferred = text[language].trim();
  if (preferred) return preferred;
  const other = language === 'en' ? text.ru : text.en;
  return other.trim();
}
