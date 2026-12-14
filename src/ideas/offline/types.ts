import type { Language } from '../../domain/types';

export type OfflineIdea = {
  id: string;
  title: { en: string; ru: string };
  description: { en: string; ru: string };
  researchQuestions?: { en: string[]; ru: string[] };
};

type Row = [string, string, string, string, string[]?, string[]?];

export function rows(prefix: string, items: Row[]): OfflineIdea[] {
  return items.map((item, index) => {
    const [titleEn, titleRu, bodyEn, bodyRu, questionsEn, questionsRu] = item;
    return {
      id: `${prefix}-${String(index + 1).padStart(2, '0')}`,
      title: { en: titleEn, ru: titleRu },
      description: { en: bodyEn, ru: bodyRu },
      researchQuestions:
        questionsEn && questionsRu ? { en: questionsEn, ru: questionsRu } : undefined,
    };
  });
}

export function textOf(idea: OfflineIdea, language: Language): { title: string; description: string; questions: string[] } {
  return {
    title: idea.title[language],
    description: idea.description[language],
    questions: idea.researchQuestions?.[language] ?? [],
  };
}
