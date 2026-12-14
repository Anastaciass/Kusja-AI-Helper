import { createDefaultActivities } from '../src/domain/defaults';
import { mulberry32 } from '../src/domain/random';
import { hasBlockedClaim } from '../src/ai/guard';
import { parseModelIdea } from '../src/ai/schema';
import { catalogFor } from '../src/ideas/offline';
import { podcastCatalog } from '../src/ideas/podcasts';
import { createIdea } from '../src/ideas/createIdea';
import type { Activity } from '../src/domain/types';
import { jsonResponse } from './helpers';

const activities = createDefaultActivities();
const drawing = activities.find((item) => item.id === 'drawing') as Activity;
const painting = activities.find((item) => item.id === 'painting') as Activity;
const apps = activities.find((item) => item.id === 'app-dev') as Activity;
const podcast = activities.find((item) => item.id === 'podcast') as Activity;

const validIdea = {
  categoryId: 'drawing',
  title: 'A staircase as a rhythm of shadows',
  description: 'Draw only the dark triangles between the steps you can see.',
  researchQuestions: ['Where is the light coming from?'],
  language: 'en',
};

function geminiBody(payload: unknown) {
  return { candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] };
}

describe('AI validation', () => {
  test('accepts a well-shaped idea and rejects a broken one', () => {
    expect(parseModelIdea(validIdea, { categoryId: 'drawing', language: 'en', strictCategory: true })?.title).toBe(
      validIdea.title,
    );
    expect(
      parseModelIdea({ ...validIdea, title: 'no' }, { categoryId: 'drawing', language: 'en', strictCategory: true }),
    ).toBeNull();
    expect(
      parseModelIdea(
        { ...validIdea, description: 'You have ADHD and should meditate.' },
        { categoryId: 'drawing', language: 'en', strictCategory: true },
      ),
    ).toBeNull();
    expect(hasBlockedClaim('закон притяжения всё решит')).toBe(true);
  });
});

describe('offline catalogs', () => {
  test('each built-in AI category except podcasts has at least 50 ideas in both languages', () => {
    for (const category of ['drawing', 'telegram', 'learn', 'psychology', 'design', 'art'] as const) {
      const ideas = catalogFor(category);
      expect(ideas.length).toBeGreaterThanOrEqual(50);
      const titles = new Set(ideas.map((idea) => idea.title.en));
      expect(titles.size).toBe(ideas.length);
      for (const idea of ideas) {
        expect(idea.title.ru.trim().length).toBeGreaterThan(0);
        expect(idea.description.en.trim().length).toBeGreaterThan(0);
        expect(idea.description.ru.trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('the podcast catalog is small, real, and has Apple urls', () => {
    expect(podcastCatalog.length).toBeGreaterThanOrEqual(8);
    for (const show of podcastCatalog) {
      expect(show.collectionViewUrl.startsWith('https://')).toBe(true);
      expect(show.feedUrl === null || show.feedUrl.startsWith('https://')).toBe(true);
      expect(show.collectionName.length).toBeGreaterThan(1);
    }
  });
});

describe('createIdea', () => {
  test('static and local-random ideas do not call the network', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new Error('network should not be used');
    }) as unknown as typeof fetch;
    const painted = await createIdea({
      activity: painting,
      language: 'en',
      recentTitles: [],
      allowMistral: false,
      fetchImpl,
    });
    expect(painted.source).toBe('static');
    expect(painted.title).toBe('Continue working on your painting.');
    expect(painted.canRefreshIdea).toBe(false);
    const rng = mulberry32(2);
    const first = await createIdea({
      activity: apps,
      language: 'ru',
      recentTitles: [],
      allowMistral: false,
      fetchImpl,
      rng,
    });
    const second = await createIdea({
      activity: apps,
      language: 'ru',
      recentTitles: [first.title],
      allowMistral: false,
      fetchImpl,
      rng,
    });
    expect(first.source).toBe('localRandom');
    expect(second.title).not.toBe(first.title);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('a valid Gemini idea is shown as AI', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse(geminiBody(validIdea))) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: drawing,
      language: 'en',
      recentTitles: [],
      geminiKey: 'test-key',
      allowMistral: false,
      fetchImpl,
    });
    expect(idea.source).toBe('ai');
    expect(idea.title).toBe(validIdea.title);
    expect(idea.researchQuestions).toEqual(['Where is the light coming from?']);
  });

  test('invalid model output falls back offline without an error object', async () => {
    const fetchImpl = jest.fn(async () => jsonResponse(geminiBody({ nope: true }))) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: drawing,
      language: 'en',
      recentTitles: ['Draw your morning coffee in five lines'],
      geminiKey: 'test-key',
      allowMistral: false,
      fetchImpl,
      rng: () => 0,
    });
    expect(idea.source).toBe('offline');
    expect(idea.title.length).toBeGreaterThan(3);
  });

  test('does not call Mistral unless the owner opted in', async () => {
    const urls: string[] = [];
    const fetchImpl = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      if (url.includes('mistral')) throw new Error('Mistral must not be called');
      return jsonResponse({ error: true }, 500);
    }) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: drawing,
      language: 'en',
      recentTitles: [],
      geminiKey: 'gemini-key',
      mistralKey: 'mistral-key',
      allowMistral: false,
      fetchImpl,
      rng: () => 0.2,
    });
    expect(idea.source).toBe('offline');
    expect(urls.some((url) => url.includes('mistral.ai'))).toBe(false);
  });

  test('uses Mistral only after an explicit opt-in when Gemini fails', async () => {
    const fetchImpl = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('generativelanguage')) return jsonResponse({}, 429);
      if (url.includes('mistral')) {
        return jsonResponse({
          choices: [{ message: { content: JSON.stringify({ ...validIdea, title: 'A kettle in three volumes' }) } }],
        });
      }
      throw new Error(url);
    }) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: drawing,
      language: 'en',
      recentTitles: [],
      geminiKey: 'gemini-key',
      mistralKey: 'mistral-key',
      allowMistral: true,
      fetchImpl,
    });
    expect(idea.source).toBe('ai');
    expect(idea.title).toBe('A kettle in three volumes');
  });

  test('a near-duplicate model title is rejected', async () => {
    let calls = 0;
    const fetchImpl = jest.fn(async () => {
      calls += 1;
      const title = calls === 1 ? 'Draw your morning coffee in five lines' : 'A key filling the whole page';
      return jsonResponse(geminiBody({ ...validIdea, title }));
    }) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: drawing,
      language: 'en',
      recentTitles: ['Draw your morning coffee in five lines!'],
      geminiKey: 'gemini-key',
      allowMistral: false,
      fetchImpl,
    });
    expect(idea.title).toBe('A key filling the whole page');
  });

  test('podcast cards use iTunes fields, never the model’s invented title', async () => {
    const invented = 'Totally Invented Episode 9000 That Does Not Exist';
    const fetchImpl = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('generativelanguage')) {
        return jsonResponse({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ categoryId: 'podcast', searchQuery: 'Radiolab', language: 'en' }) }],
              },
            },
          ],
        });
      }
      if (url.includes('entity=podcastEpisode')) {
        return jsonResponse({
          results: [
            {
              kind: 'podcast-episode',
              trackName: 'A real episode title from Apple',
              collectionName: 'Radiolab',
              artistName: 'WNYC Studios',
              trackViewUrl: 'https://podcasts.apple.com/us/podcast/example/id1?i=2',
              collectionViewUrl: 'https://podcasts.apple.com/us/podcast/radiolab/id152249110',
            },
          ],
        });
      }
      return jsonResponse({ results: [] });
    }) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: podcast,
      language: 'en',
      recentTitles: [],
      geminiKey: 'gemini-key',
      allowMistral: false,
      fetchImpl,
    });
    expect(idea.source).toBe('ai');
    expect(idea.title).toBe('A real episode title from Apple');
    expect(idea.description).toContain('Radiolab');
    expect(JSON.stringify(idea)).not.toContain(invented);
    expect(idea.appleUrl?.startsWith('https://')).toBe(true);
  });

  test('an unverifiable podcast suggestion falls back to the verified catalog', async () => {
    const fetchImpl = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('generativelanguage')) {
        return jsonResponse({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      categoryId: 'podcast',
                      searchQuery: 'Made Up Show Nowhere',
                      language: 'en',
                    }),
                  },
                ],
              },
            },
          ],
        });
      }
      return jsonResponse({ results: [] });
    }) as unknown as typeof fetch;
    const idea = await createIdea({
      activity: podcast,
      language: 'en',
      recentTitles: [],
      geminiKey: 'gemini-key',
      allowMistral: false,
      fetchImpl,
      rng: () => 0,
    });
    expect(idea.source).toBe('offline');
    expect(podcastCatalog.some((show) => show.collectionName === idea.title)).toBe(true);
    expect(idea.title).not.toBe('Made Up Show Nowhere');
  });

  test('abort does not become an offline card', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      createIdea({
        activity: drawing,
        language: 'en',
        recentTitles: [],
        geminiKey: 'gemini-key',
        allowMistral: false,
        signal: controller.signal,
        fetchImpl: jest.fn() as unknown as typeof fetch,
      }),
    ).rejects.toMatchObject({ name: 'AbortedError' });
  });
});
