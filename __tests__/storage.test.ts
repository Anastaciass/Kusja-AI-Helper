import { parseBackup } from '../src/domain/backup';
import { localDayKey } from '../src/domain/calendar';
import { createDefaultActivities } from '../src/domain/defaults';
import { createId } from '../src/domain/id';
import { schemaVersion } from '../src/db/migrate';
import {
  addCompletion,
  deleteActivity,
  deleteCompletion,
  exportData,
  importData,
  listActivities,
  listCompletions,
  nextSortOrder,
  readSettings,
  restoreDefaultActivities,
  saveActivity,
  seedIfNeeded,
  writeSettings,
} from '../src/db/repositories';
import { freshDb } from './helpers';

describe('migrations and settings', () => {
  test('applies version 1 once and keeps data on a second run', async () => {
    const db = await freshDb();
    expect(await schemaVersion(db)).toBe(1);
    await seedIfNeeded(db);
    expect((await listActivities(db)).length).toBe(19);
    const { migrate } = await import('../src/db/migrate');
    await migrate(db);
    expect(await schemaVersion(db)).toBe(1);
    expect((await listActivities(db)).length).toBe(19);
  });

  test('settings round-trip, including defaults', async () => {
    const db = await freshDb();
    const initial = await readSettings(db);
    expect(initial.shakeEnabled).toBe(false);
    expect(initial.hapticsEnabled).toBe(true);
    expect(initial.mistralFallback).toBe(false);
    expect(initial.soundEnabled).toBe(false);
    await writeSettings(db, {
      ...initial,
      language: 'ru',
      shakeEnabled: true,
      reducedMotion: true,
      lastActivityId: 'reading',
    });
    const stored = await readSettings(db);
    expect(stored.language).toBe('ru');
    expect(stored.shakeEnabled).toBe(true);
    expect(stored.reducedMotion).toBe(true);
    expect(stored.lastActivityId).toBe('reading');
  });
});

describe('completions', () => {
  test('adds and removes a record without erasing history when the activity is deleted', async () => {
    const db = await freshDb();
    await seedIfNeeded(db);
    const when = new Date(2026, 11, 9, 12, 0).toISOString();
    await addCompletion(db, {
      id: 'c1',
      activityId: 'reading',
      activityName: 'Reading',
      icon: 'BookOpen',
      title: 'Continue reading your book.',
      description: '',
      researchQuestions: [],
      source: 'static',
      language: 'en',
      completedAt: when,
    });
    await addCompletion(db, {
      id: 'c2',
      activityId: 'reading',
      activityName: 'Reading',
      icon: 'BookOpen',
      title: 'Another sitting',
      description: 'Chapter four',
      researchQuestions: ['What changed?'],
      source: 'static',
      language: 'en',
      completedAt: new Date(2026, 11, 9, 18, 0).toISOString(),
    });
    expect(localDayKey(when)).toBe('2026-12-09');
    expect((await listCompletions(db)).map((item) => item.id)).toEqual(['c1', 'c2']);
    await deleteCompletion(db, 'c1');
    expect((await listCompletions(db)).map((item) => item.id)).toEqual(['c2']);
    await deleteActivity(db, 'reading');
    const remaining = await listCompletions(db);
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.title).toBe('Another sitting');
    expect(remaining[0]?.researchQuestions).toEqual(['What changed?']);
    const activities = await listActivities(db);
    expect(activities.find((item) => item.id === 'reading')).toBeUndefined();
  });

  test('restore defaults brings a deleted built-in back and keeps custom work', async () => {
    const db = await freshDb();
    await seedIfNeeded(db);
    await deleteActivity(db, 'lego');
    const custom = createDefaultActivities()[0]!;
    await saveActivity(db, {
      ...custom,
      id: 'my-walk',
      name: { en: 'Evening walk', ru: 'Вечерняя прогулка' },
      chip: { en: 'Walk', ru: 'Прогулка' },
      type: 'static',
      staticText: { en: 'Walk around the block.', ru: 'Пройдись вокруг квартала.' },
      aiCategory: null,
      builtIn: false,
      sortOrder: 100,
      alternatives: [],
    });
    expect(await nextSortOrder(db)).toBeGreaterThan(19);
    await restoreDefaultActivities(db);
    const activities = await listActivities(db);
    expect(activities.find((item) => item.id === 'lego')?.enabled).toBe(true);
    expect(activities.find((item) => item.id === 'my-walk')?.name.en).toBe('Evening walk');
  });
});

describe('backup', () => {
  test('round-trips data and drops key fields', async () => {
    const db = await freshDb();
    await seedIfNeeded(db);
    await addCompletion(db, {
      id: createId(),
      activityId: 'sport',
      activityName: 'Sport',
      icon: null,
      title: 'Do some sport.',
      description: '',
      researchQuestions: [],
      source: 'static',
      language: 'en',
      completedAt: new Date(2026, 0, 2, 9, 0).toISOString(),
    });
    const exported = await exportData(db, '2026-12-13T00:00:00.000Z');
    const poisoned = {
      ...exported,
      geminiKey: 'super-secret-key',
      settings: { ...exported.settings, apiKey: 'nope-not-a-key' },
    };
    const parsed = parseBackup(poisoned);
    expect(JSON.stringify(parsed)).not.toContain('super-secret-key');
    expect(JSON.stringify(parsed)).not.toContain('nope-not-a-key');

    const other = await freshDb();
    await importData(other, parsed);
    expect((await listActivities(other)).map((item) => item.id).sort()).toEqual(
      (await listActivities(db)).map((item) => item.id).sort(),
    );
    expect((await listCompletions(other))[0]?.title).toBe('Do some sport.');
    expect((await readSettings(other)).language).toBe(exported.settings.language);
  });

  test('rejects a newer backup version', () => {
    expect(() => parseBackup({ format: 'kusja-backup', version: 2 })).toThrow();
  });
});
