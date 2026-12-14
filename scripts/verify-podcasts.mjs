/**
 * Re-check the bundled podcast catalog against Apple's iTunes Search API.
 * Run: npm run verify-podcasts
 * No API key. Writes src/data/podcasts.verified.json
 *
 * A show is kept only when the search result's name matches the query.
 * Episode titles are not stored: they change, and we will not invent them.
 */
import { writeFileSync } from 'node:fs';

const queries = [
  { term: 'Radiolab WNYC', country: 'us', language: 'en', match: /radiolab/i },
  { term: '99% Invisible Roman Mars', country: 'us', language: 'en', match: /99% invisible/i },
  { term: 'Hidden Brain Shankar Vedantam', country: 'us', language: 'en', match: /hidden brain/i },
  { term: 'The Daily New York Times', country: 'us', language: 'en', match: /^the daily$/i },
  { term: 'Stuff You Should Know', country: 'us', language: 'en', match: /stuff you should know/i },
  { term: 'TED Radio Hour', country: 'us', language: 'en', match: /ted radio hour/i },
  { term: 'Science Vs Wendy Zukerman', country: 'us', language: 'en', match: /science vs/i },
  { term: 'Freakonomics Radio', country: 'us', language: 'en', match: /freakonomics radio/i },
  { term: 'Planet Money NPR', country: 'us', language: 'en', match: /^planet money$/i },
  { term: 'Short Wave NPR', country: 'us', language: 'en', match: /short wave/i },
  { term: 'Hardcore History Dan Carlin', country: 'us', language: 'en', match: /hardcore history/i },
  { term: 'The Ezra Klein Show', country: 'us', language: 'en', match: /ezra klein show/i },
  { term: 'In Our Time BBC Melvyn Bragg', country: 'us', language: 'en', match: /in our time/i },
  { term: 'Arzamas', country: 'ru', language: 'ru', match: /арзамас|arzamas/i },
  { term: 'Либо/Либо', country: 'ru', language: 'ru', match: /либо\/либо|либо либо/i },
  { term: 'Книжный базар', country: 'ru', language: 'ru', match: /книжный базар/i },
  { term: 'А поговорить', country: 'ru', language: 'ru', match: /поговорить/i },
  { term: 'Подкаст Полка', country: 'ru', language: 'ru', match: /^полка$/i },
  { term: 'Медуза Что случилось', country: 'ru', language: 'ru', match: /что случилось/i },
  { term: 'Норм', country: 'ru', language: 'ru', match: /^норм$/i },
  { term: 'Заварили бизнес', country: 'ru', language: 'ru', match: /заварили/i },
  { term: 'Подкаст Розенталь и Гильденстерн', country: 'ru', language: 'ru', match: /розенталь/i },
  { term: 'Подкаст «Сила слова»', country: 'ru', language: 'ru', match: /сила слова/i },
];

function blurb(name, artist) {
  const credit = artist ? ` (${artist})` : '';
  return {
    en: `${name}${credit} is listed on Apple Podcasts. Open the show and choose an episode yourself.`,
    ru: `«${name}»${credit} есть в каталоге Apple Podcasts. Открой шоу и выбери выпуск. Куся не придумывает выпуски.`,
  };
}

async function search(term, country) {
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', term);
  url.searchParams.set('media', 'podcast');
  url.searchParams.set('entity', 'podcast');
  url.searchParams.set('limit', '8');
  url.searchParams.set('country', country);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`iTunes search failed: ${response.status}`);
  }
  const body = await response.json();
  return body.results ?? [];
}

async function lookup(collectionId) {
  const url = new URL('https://itunes.apple.com/lookup');
  url.searchParams.set('id', String(collectionId));
  url.searchParams.set('entity', 'podcast');
  const response = await fetch(url);
  if (!response.ok) return null;
  const body = await response.json();
  return (body.results ?? []).find((item) => item.wrapperType === 'track' || item.kind === 'podcast') ?? body.results?.[0] ?? null;
}

function usable(item) {
  const apple = item.collectionViewUrl;
  if (typeof item.collectionId !== 'number') return false;
  if (typeof item.collectionName !== 'string' || item.collectionName.length < 2) return false;
  if (typeof apple !== 'string' || !apple.startsWith('https://')) return false;
  return true;
}

const kept = [];
const seen = new Set();

for (const query of queries) {
  await new Promise((resolve) => setTimeout(resolve, 350));
  let results = [];
  try {
    results = await search(query.term, query.country);
  } catch (error) {
    console.log('SKIP network', query.term, error.message);
    continue;
  }
  const hit = results.find((item) => usable(item) && query.match.test(item.collectionName));
  if (!hit) {
    console.log('SKIP no match', query.term, results.map((item) => item.collectionName).slice(0, 3).join(' | '));
    continue;
  }
  await new Promise((resolve) => setTimeout(resolve, 350));
  const fresh = (await lookup(hit.collectionId)) ?? hit;
  if (!usable(fresh) || !query.match.test(fresh.collectionName)) {
    console.log('SKIP lookup mismatch', query.term, fresh.collectionName);
    continue;
  }
  if (seen.has(fresh.collectionId)) {
    console.log('SKIP duplicate', fresh.collectionName);
    continue;
  }
  seen.add(fresh.collectionId);
  const show = {
    collectionId: fresh.collectionId,
    collectionName: fresh.collectionName,
    artistName: typeof fresh.artistName === 'string' ? fresh.artistName : '',
    feedUrl: typeof fresh.feedUrl === 'string' && fresh.feedUrl.startsWith('http') ? fresh.feedUrl : null,
    collectionViewUrl: fresh.collectionViewUrl,
    language: query.language,
    blurb: blurb(fresh.collectionName, typeof fresh.artistName === 'string' ? fresh.artistName : ''),
  };
  kept.push(show);
  console.log('KEEP', show.language, show.collectionId, show.collectionName, 'feed', Boolean(show.feedUrl));
}

const document = {
  source: 'https://itunes.apple.com/search',
  verifiedAt: new Date().toISOString().slice(0, 10),
  note: 'Fields come from the iTunes lookup response. Blurbs are written by this project and do not name episodes.',
  shows: kept,
};

writeFileSync(new URL('../src/data/podcasts.verified.json', import.meta.url), `${JSON.stringify(document, null, 2)}\n`);
console.log(`Wrote ${kept.length} shows`);
if (kept.length < 8) {
  process.exitCode = 1;
}
