import type { Activity, Language } from './types';

export type DraftIssue = 'name' | 'static' | 'alternatives' | 'instructions';

function fill(primary: string, fallback: string): string {
  return primary.trim() || fallback.trim();
}

/** Copy a filled language into an empty one so switching language never shows a blank. */
export function normalizeDraft(draft: Activity): Activity {
  const name = {
    en: fill(draft.name.en, draft.name.ru),
    ru: fill(draft.name.ru, draft.name.en),
  };
  const chip = {
    en: fill(draft.chip.en, draft.chip.ru || name.en),
    ru: fill(draft.chip.ru, draft.chip.en || name.ru),
  };
  const staticText = draft.staticText
    ? {
        en: fill(draft.staticText.en, draft.staticText.ru),
        ru: fill(draft.staticText.ru, draft.staticText.en),
      }
    : null;
  return {
    ...draft,
    name,
    chip,
    staticText,
    aiInstructions: draft.aiInstructions.trim(),
    alternatives: draft.alternatives.map((alternative, index) => ({
      ...alternative,
      sortOrder: index,
      text: {
        en: fill(alternative.text.en, alternative.text.ru),
        ru: fill(alternative.text.ru, alternative.text.en),
      },
    })),
  };
}

export function draftIssue(draft: Activity, language: Language): DraftIssue | null {
  const normalized = normalizeDraft(draft);
  if (!normalized.name[language].trim()) return 'name';
  if (normalized.type === 'static' && !normalized.staticText?.[language].trim()) return 'static';
  if (normalized.type === 'localRandom') {
    const usable = normalized.alternatives.filter((item) => item.text[language].trim());
    if (usable.length === 0) return 'alternatives';
  }
  if (normalized.type === 'ai' && normalized.aiCategory === 'custom' && !normalized.aiInstructions) {
    return 'instructions';
  }
  return null;
}
