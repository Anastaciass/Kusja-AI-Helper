import type { Language } from '../domain/types';
import { fetchWithTimeout } from './http';

export type ItunesHit = {
  title: string;
  description: string;
  appleUrl: string;
  collectionName: string;
};

type ItunesItem = {
  kind?: string;
  wrapperType?: string;
  collectionId?: number;
  collectionName?: string;
  artistName?: string;
  trackName?: string;
  trackViewUrl?: string;
  collectionViewUrl?: string;
};

function httpsUrl(value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith('https://') ? value : undefined;
}

function showSentence(language: Language, artist: string): string {
  const credit = artist ? ` (${artist})` : '';
  if (language === 'ru') {
    return `Шоу${credit} есть в Apple Podcasts. Открой его и выбери выпуск. Куся не придумывает выпуски.`;
  }
  return `This show${credit} is on Apple Podcasts. Open it and choose an episode yourself.`;
}

export function hitFromItem(item: ItunesItem, language: Language): ItunesHit | null {
  const apple = httpsUrl(item.trackViewUrl) ?? httpsUrl(item.collectionViewUrl);
  const collection = item.collectionName?.trim();
  if (!apple || !collection) return null;
  const episode = item.trackName?.trim();
  const artist = item.artistName?.trim() ?? '';
  if (episode && item.kind === 'podcast-episode') {
    const description = [collection, artist].filter(Boolean).join(' · ');
    return { title: episode, description, appleUrl: apple, collectionName: collection };
  }
  return {
    title: collection,
    description: showSentence(language, artist),
    appleUrl: apple,
    collectionName: collection,
  };
}

async function search(
  fetchImpl: typeof fetch,
  term: string,
  entity: 'podcastEpisode' | 'podcast',
  signal?: AbortSignal,
): Promise<ItunesItem[]> {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', term);
  url.searchParams.set('media', 'podcast');
  url.searchParams.set('entity', entity);
  url.searchParams.set('limit', '5');
  const response = await fetchWithTimeout(fetchImpl, url.toString(), { method: 'GET' }, signal, 12_000);
  if (!response.ok) return [];
  const body = (await response.json()) as { results?: ItunesItem[] };
  return body.results ?? [];
}

/** Uses only fields Apple returned. Invented titles never come back from here. */
export async function findVerifiedPodcast(
  query: string,
  language: Language,
  fetchImpl: typeof fetch,
  signal?: AbortSignal,
): Promise<ItunesHit | null> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return null;
  try {
    const episodes = await search(fetchImpl, trimmed, 'podcastEpisode', signal);
    for (const item of episodes) {
      const hit = hitFromItem({ ...item, kind: item.kind ?? 'podcast-episode' }, language);
      if (hit && item.trackName) return hit;
    }
    const shows = await search(fetchImpl, trimmed, 'podcast', signal);
    for (const item of shows) {
      const hit = hitFromItem(item, language);
      if (hit) return hit;
    }
    return null;
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}
