import { createDefaultActivities } from '../src/domain/defaults';
import { mulberry32 } from '../src/domain/random';
import { selectActivity } from '../src/domain/selectActivity';
import type { Activity } from '../src/domain/types';

const NAMES = [
  'Pencil drawing',
  'Painting',
  'Sport',
  'Reading',
  'Telegram content creation',
  'Application development',
  'Learn a new topic',
  'Listen to a podcast',
  'Cleaning',
  'Self-care',
  'Meditation',
  'LEGO',
  'Dancing',
  'Dutch',
  'Spanish',
  'Italian',
  'Psychology',
  'Design portfolio',
  'Art discovery',
];

describe('default activities', () => {
  const activities = createDefaultActivities();

  test('there are exactly these 19, and no Cooking', () => {
    expect(activities.map((item) => item.name.en)).toEqual(NAMES);
    expect(activities.some((item) => /cook/i.test(item.name.en))).toBe(false);
    expect(activities.filter((item) => item.type === 'ai').map((item) => item.id)).toEqual([
      'drawing',
      'telegram',
      'learn',
      'podcast',
      'psychology',
      'design',
      'art',
    ]);
    expect(activities.find((item) => item.id === 'app-dev')?.type).toBe('localRandom');
    expect(activities.find((item) => item.id === 'painting')?.staticText?.en).toBe(
      'Continue working on your painting.',
    );
    expect(activities.find((item) => item.id === 'app-dev')?.alternatives.map((item) => item.text.en)).toEqual([
      'Continue working on your Fitness Application.',
      'Continue working on your Tutoring Platform.',
    ]);
    for (const activity of activities) {
      expect(activity.name.ru.trim().length).toBeGreaterThan(0);
      if (activity.staticText) expect(activity.staticText.ru.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('selectActivity', () => {
  const activities = createDefaultActivities();

  test('picks enabled activities with roughly equal frequency', () => {
    const rng = mulberry32(42);
    const tally = new Map<string, number>();
    const draws = 19000;
    for (let index = 0; index < draws; index += 1) {
      const picked = selectActivity(activities, null, rng);
      expect(picked).not.toBeNull();
      tally.set(picked!.id, (tally.get(picked!.id) ?? 0) + 1);
    }
    const expected = draws / activities.length;
    for (const activity of activities) {
      const count = tally.get(activity.id) ?? 0;
      expect(count).toBeGreaterThan(expected * 0.75);
      expect(count).toBeLessThan(expected * 1.25);
    }
  });

  test('does not repeat the previous activity when more than one is enabled', () => {
    const rng = mulberry32(7);
    let previous: string | null = null;
    for (let index = 0; index < 500; index += 1) {
      const picked = selectActivity(activities, previous, rng);
      expect(picked).not.toBeNull();
      expect(picked!.id).not.toBe(previous);
      previous = picked!.id;
    }
  });

  test('ignores disabled activities', () => {
    const rng = mulberry32(3);
    const mixed: Activity[] = activities.map((activity) => ({
      ...activity,
      enabled: activity.id === 'reading' || activity.id === 'lego',
    }));
    const seen = new Set<string>();
    for (let index = 0; index < 40; index += 1) {
      const picked = selectActivity(mixed, null, rng);
      expect(picked).not.toBeNull();
      seen.add(picked!.id);
    }
    expect(seen).toEqual(new Set(['reading', 'lego']));
  });

  test('returns null when everything is disabled', () => {
    const disabled = activities.map((activity) => ({ ...activity, enabled: false }));
    expect(selectActivity(disabled, null, mulberry32(1))).toBeNull();
  });

  test('the only enabled activity may repeat', () => {
    const only = activities.map((activity) => ({ ...activity, enabled: activity.id === 'dutch' }));
    const first = selectActivity(only, null, () => 0.2);
    const second = selectActivity(only, first?.id ?? null, () => 0.8);
    expect(first?.id).toBe('dutch');
    expect(second?.id).toBe('dutch');
  });
});
