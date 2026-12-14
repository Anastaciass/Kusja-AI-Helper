import { isNearDuplicate, normalizeTitle } from '../domain/duplicates';
import { pickIndex } from '../domain/random';
import type { Activity, IdeaCard, Language } from '../domain/types';
import { pickLocale } from '../domain/types';
import { AbortedError, isUserAbort } from '../ai/http';
import { findVerifiedPodcast } from '../ai/itunes';
import { buildPrompt } from '../ai/prompts';
import { providerPlan } from '../ai/providers';
import { parseModelIdea, parsePodcastQuery } from '../ai/schema';
import { catalogFor } from './offline';
import { textOf, type OfflineIdea } from './offline/types';
import { podcastCatalog, type VerifiedShow } from './podcasts';

export type CreateIdeaInput = {
  activity: Activity;
  language: Language;
  recentTitles: readonly string[];
  geminiKey?: string;
  mistralKey?: string;
  /** Must be explicit. Mistral is not a free API. */
  allowMistral: boolean;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  rng?: () => number;
};

function cardBase(activity: Activity, language: Language, source: IdeaCard['source']): Omit<IdeaCard, 'title' | 'description' | 'researchQuestions' | 'appleUrl'> {
  const canRefreshIdea =
    activity.type === 'ai' || (activity.type === 'localRandom' && activity.alternatives.length > 1);
  return {
    activityId: activity.id,
    activityName: pickLocale(activity.name, language),
    chip: pickLocale(activity.chip, language),
    icon: activity.icon,
    source,
    language,
    canRefreshIdea,
  };
}

function fromOffline(activity: Activity, language: Language, idea: OfflineIdea): IdeaCard {
  const text = textOf(idea, language);
  return {
    ...cardBase(activity, language, 'offline'),
    title: text.title,
    description: text.description,
    researchQuestions: text.questions,
  };
}

function pickFresh(ideas: readonly OfflineIdea[], recent: readonly string[], rng: () => number): OfflineIdea | null {
  if (ideas.length === 0) return null;
  const fresh = ideas.filter(
    (idea) => !isNearDuplicate(idea.title.en, recent) && !isNearDuplicate(idea.title.ru, recent),
  );
  const pool = fresh.length > 0 ? fresh : ideas;
  return pool[pickIndex(pool.length, rng)] ?? null;
}

function pickShow(language: Language, recent: readonly string[], rng: () => number): VerifiedShow | null {
  const preferred = podcastCatalog.filter((show) => show.language === language);
  const pool = preferred.length > 0 ? preferred : podcastCatalog;
  const fresh = pool.filter((show) => !isNearDuplicate(show.collectionName, recent));
  const usable = fresh.length > 0 ? fresh : pool;
  return usable[pickIndex(usable.length, rng)] ?? null;
}

function showCard(activity: Activity, language: Language, show: VerifiedShow): IdeaCard {
  return {
    ...cardBase(activity, language, 'offline'),
    title: show.collectionName,
    description: show.blurb[language],
    researchQuestions: [],
    appleUrl: show.collectionViewUrl,
  };
}

function localCard(activity: Activity, language: Language, recent: readonly string[], rng: () => number): IdeaCard {
  const last = normalizeTitle(recent[0] ?? '');
  let pool = activity.alternatives;
  if (pool.length > 1 && last) {
    const filtered = pool.filter((item) => normalizeTitle(pickLocale(item.text, language)) !== last);
    if (filtered.length > 0) pool = filtered;
  }
  const choice = pool[pickIndex(pool.length, rng)] ?? pool[0];
  const sentence = choice ? pickLocale(choice.text, language) : pickLocale(activity.name, language);
  return {
    ...cardBase(activity, language, 'localRandom'),
    title: sentence,
    description: '',
    researchQuestions: [],
  };
}

export async function createIdea(input: CreateIdeaInput): Promise<IdeaCard> {
  const rng = input.rng ?? Math.random;
  const fetchImpl = input.fetchImpl ?? fetch;
  const { activity, language } = input;
  if (input.signal?.aborted) throw new AbortedError();

  if (activity.type === 'static') {
    const sentence = activity.staticText ? pickLocale(activity.staticText, language) : pickLocale(activity.name, language);
    return {
      ...cardBase(activity, language, 'static'),
      title: sentence,
      description: '',
      researchQuestions: [],
      canRefreshIdea: false,
    };
  }

  if (activity.type === 'localRandom') {
    return localCard(activity, language, input.recentTitles, rng);
  }

  const category = activity.aiCategory ?? 'custom';
  if (category === 'podcast') {
    return podcastIdea(input, fetchImpl, rng);
  }

  const plan = providerPlan({
    geminiKey: input.geminiKey,
    mistralKey: input.mistralKey,
    allowMistral: input.allowMistral,
  });
  let recent = [...input.recentTitles];
  for (const step of plan) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (input.signal?.aborted) throw new AbortedError();
      try {
        const bundle = buildPrompt(activity, language, recent);
        const raw = await step.provider.generate(bundle, step.key, input.signal, fetchImpl);
        const idea = parseModelIdea(raw, {
          categoryId: bundle.categoryId,
          language,
          strictCategory: bundle.strictCategory,
        });
        if (!idea) continue;
        if (isNearDuplicate(idea.title, recent)) {
          recent = [idea.title, ...recent];
          continue;
        }
        return {
          ...cardBase(activity, language, 'ai'),
          title: idea.title,
          description: idea.description,
          researchQuestions: idea.researchQuestions,
        };
      } catch (error) {
        if (error instanceof AbortedError || isUserAbort(input.signal)) throw new AbortedError();
        break;
      }
    }
  }

  const offline = pickFresh(catalogFor(category), recent, rng);
  if (!offline) {
    return {
      ...cardBase(activity, language, 'offline'),
      title: language === 'ru' ? 'Сделай один маленький шаг' : 'Take one small step',
      description:
        language === 'ru'
          ? 'Свежую идею сейчас не достать. Открой это занятие и сделай самый очевидный следующий кусок.'
          : 'A fresh idea is not available right now. Open the activity and do the most obvious next piece.',
      researchQuestions: [],
    };
  }
  return fromOffline(activity, language, offline);
}

async function podcastIdea(input: CreateIdeaInput, fetchImpl: typeof fetch, rng: () => number): Promise<IdeaCard> {
  const { activity, language } = input;
  const plan = providerPlan({
    geminiKey: input.geminiKey,
    mistralKey: input.mistralKey,
    allowMistral: input.allowMistral,
  });
  let query: string | null = null;
  for (const step of plan) {
    if (input.signal?.aborted) throw new AbortedError();
    try {
      const bundle = buildPrompt(activity, language, input.recentTitles);
      const raw = await step.provider.generate(bundle, step.key, input.signal, fetchImpl);
      query = parsePodcastQuery(raw);
      if (query) break;
    } catch (error) {
      if (error instanceof AbortedError || isUserAbort(input.signal)) throw new AbortedError();
    }
  }

  if (query) {
    try {
      const hit = await findVerifiedPodcast(query, language, fetchImpl, input.signal);
      if (
        hit &&
        !isNearDuplicate(hit.title, input.recentTitles) &&
        !isNearDuplicate(hit.collectionName, input.recentTitles)
      ) {
        return {
          ...cardBase(activity, language, 'ai'),
          title: hit.title,
          description: hit.description,
          researchQuestions: [],
          appleUrl: hit.appleUrl,
        };
      }
    } catch (error) {
      if (error instanceof AbortedError || isUserAbort(input.signal)) throw new AbortedError();
    }
  }

  const show = pickShow(language, input.recentTitles, rng);
  if (!show) {
    return {
      ...cardBase(activity, language, 'offline'),
      title: language === 'ru' ? 'Открой подкаст, который у тебя уже есть' : 'Open a podcast you already have',
      description:
        language === 'ru'
          ? 'Проверенный список сейчас недоступен. Выбери шоу, которое ты и так слушаешь.'
          : 'The verified list is unavailable. Choose a show you already listen to.',
      researchQuestions: [],
    };
  }
  return showCard(activity, language, show);
}
