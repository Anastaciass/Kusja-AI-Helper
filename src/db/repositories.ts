import { cloneActivity, createDefaultActivities } from '../domain/defaults';
import { createId } from '../domain/id';
import type {
  Activity,
  AiCategory,
  Alternative,
  Completion,
  GenerationRecord,
  IdeaSource,
  Language,
  Settings,
} from '../domain/types';
import { defaultSettings } from '../domain/types';
import { migrate } from './migrate';
import type { SqlDb, SqlValue } from './sql';
import { logInit } from './startup';

type ActivityRow = {
  id: string;
  name_en: string;
  name_ru: string;
  chip_en: string;
  chip_ru: string;
  icon: string | null;
  type: Activity['type'];
  static_text_en: string | null;
  static_text_ru: string | null;
  ai_category: string | null;
  ai_instructions: string | null;
  enabled: number;
  sort_order: number;
  built_in: number;
};

type AlternativeRow = {
  id: string;
  activity_id: string;
  text_en: string;
  text_ru: string;
  sort_order: number;
};

const AI_CATEGORIES = new Set<AiCategory>([
  'drawing',
  'telegram',
  'learn',
  'podcast',
  'psychology',
  'design',
  'art',
  'custom',
]);

function asCategory(value: string | null): AiCategory | null {
  if (value && AI_CATEGORIES.has(value as AiCategory)) return value as AiCategory;
  return null;
}

function mapActivity(row: ActivityRow, alternatives: Alternative[]): Activity {
  const hasStatic = row.static_text_en !== null || row.static_text_ru !== null;
  return {
    id: row.id,
    name: { en: row.name_en, ru: row.name_ru },
    chip: {
      en: row.chip_en || row.name_en,
      ru: row.chip_ru || row.name_ru,
    },
    icon: row.icon,
    type: row.type,
    staticText: hasStatic
      ? { en: row.static_text_en ?? '', ru: row.static_text_ru ?? '' }
      : null,
    aiCategory: asCategory(row.ai_category),
    aiInstructions: row.ai_instructions ?? '',
    enabled: row.enabled === 1,
    sortOrder: row.sort_order,
    builtIn: row.built_in === 1,
    alternatives,
  };
}

export async function listActivities(db: SqlDb): Promise<Activity[]> {
  const rows = await db.all<ActivityRow>(
    'SELECT * FROM activities ORDER BY sort_order ASC, name_en ASC',
  );
  const alternatives = await db.all<AlternativeRow>(
    'SELECT * FROM alternatives ORDER BY sort_order ASC',
  );
  const byActivity = new Map<string, Alternative[]>();
  for (const row of alternatives) {
    const list = byActivity.get(row.activity_id) ?? [];
    list.push({
      id: row.id,
      sortOrder: row.sort_order,
      text: { en: row.text_en, ru: row.text_ru },
    });
    byActivity.set(row.activity_id, list);
  }
  return rows.map((row) => mapActivity(row, byActivity.get(row.id) ?? []));
}

export async function saveActivity(db: SqlDb, activity: Activity): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction(async () => {
    await db.run(
      `INSERT INTO activities (
        id, name_en, name_ru, chip_en, chip_ru, icon, type,
        static_text_en, static_text_ru, ai_category, ai_instructions,
        enabled, sort_order, built_in, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name_en = excluded.name_en,
        name_ru = excluded.name_ru,
        chip_en = excluded.chip_en,
        chip_ru = excluded.chip_ru,
        icon = excluded.icon,
        type = excluded.type,
        static_text_en = excluded.static_text_en,
        static_text_ru = excluded.static_text_ru,
        ai_category = excluded.ai_category,
        ai_instructions = excluded.ai_instructions,
        enabled = excluded.enabled,
        sort_order = excluded.sort_order,
        built_in = excluded.built_in,
        updated_at = excluded.updated_at`,
      [
        activity.id,
        activity.name.en,
        activity.name.ru,
        activity.chip.en,
        activity.chip.ru,
        activity.icon,
        activity.type,
        activity.staticText?.en ?? null,
        activity.staticText?.ru ?? null,
        activity.aiCategory,
        activity.aiInstructions,
        activity.enabled ? 1 : 0,
        activity.sortOrder,
        activity.builtIn ? 1 : 0,
        now,
        now,
      ],
    );
    await db.run('DELETE FROM alternatives WHERE activity_id = ?', [activity.id]);
    for (const alternative of activity.alternatives) {
      await db.run(
        `INSERT INTO alternatives (id, activity_id, text_en, text_ru, sort_order)
         VALUES (?, ?, ?, ?, ?)`,
        [
          alternative.id,
          activity.id,
          alternative.text.en,
          alternative.text.ru,
          alternative.sortOrder,
        ],
      );
    }
  });
}

export async function deleteActivity(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM activities WHERE id = ?', [id]);
}

export async function nextSortOrder(db: SqlDb): Promise<number> {
  const row = await db.get<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM activities',
  );
  return Number(row?.max_order ?? 0) + 1;
}

/** Puts the original 19 back. Custom activities and history stay. */
export async function restoreDefaultActivities(db: SqlDb): Promise<void> {
  const defaults = createDefaultActivities();
  await db.transaction(async () => {
    for (const activity of defaults) {
      await saveActivity(db, activity);
    }
  });
}

export async function seedIfNeeded(db: SqlDb): Promise<void> {
  // The phone used to query `settings` before any CREATE TABLE. Tests had
  // already called migrate(), so they never saw the missing table.
  await migrate(db);
  const seeded = await getSetting(db, 'seeded');
  if (seeded === '1') {
    logInit('seed', 'already present');
    return;
  }
  logInit('seed', 'writing default activities');
  await restoreDefaultActivities(db);
  await setSetting(db, 'seeded', '1');
  logInit('seed', 'done');
}

export async function getSetting(db: SqlDb, key: string): Promise<string | null> {
  const row = await db.get<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: SqlDb, key: string, value: string): Promise<void> {
  await db.run(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value],
  );
}

function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === '1';
}

export async function readSettings(db: SqlDb): Promise<Settings> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const language = map.get('language') === 'ru' ? 'ru' : 'en';
  return {
    language,
    soundEnabled: flag(map.get('soundEnabled'), defaultSettings.soundEnabled),
    hapticsEnabled: flag(map.get('hapticsEnabled'), defaultSettings.hapticsEnabled),
    shakeEnabled: flag(map.get('shakeEnabled'), defaultSettings.shakeEnabled),
    reducedMotion: flag(map.get('reducedMotion'), defaultSettings.reducedMotion),
    mistralFallback: flag(map.get('mistralFallback'), defaultSettings.mistralFallback),
    lastActivityId: map.get('lastActivityId') || null,
  };
}

export async function writeSettings(db: SqlDb, settings: Settings): Promise<void> {
  const pairs: [string, string][] = [
    ['language', settings.language],
    ['soundEnabled', settings.soundEnabled ? '1' : '0'],
    ['hapticsEnabled', settings.hapticsEnabled ? '1' : '0'],
    ['shakeEnabled', settings.shakeEnabled ? '1' : '0'],
    ['reducedMotion', settings.reducedMotion ? '1' : '0'],
    ['mistralFallback', settings.mistralFallback ? '1' : '0'],
    ['lastActivityId', settings.lastActivityId ?? ''],
  ];
  await db.transaction(async () => {
    for (const [key, value] of pairs) {
      await setSetting(db, key, value);
    }
  });
}

export async function ensureLanguage(db: SqlDb, deviceLanguage: Language): Promise<void> {
  const existing = await getSetting(db, 'language');
  if (!existing) await setSetting(db, 'language', deviceLanguage);
}

export async function addCompletion(db: SqlDb, completion: Completion): Promise<void> {
  await db.run(
    `INSERT INTO completions (
      id, activity_id, activity_name, icon, title, description,
      research_questions_json, source, language, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      completion.id,
      completion.activityId,
      completion.activityName,
      completion.icon,
      completion.title,
      completion.description,
      JSON.stringify(completion.researchQuestions),
      completion.source,
      completion.language,
      completion.completedAt,
    ],
  );
}

export async function deleteCompletion(db: SqlDb, id: string): Promise<void> {
  await db.run('DELETE FROM completions WHERE id = ?', [id]);
}

type CompletionRow = {
  id: string;
  activity_id: string | null;
  activity_name: string;
  icon: string | null;
  title: string;
  description: string;
  research_questions_json: string;
  source: IdeaSource;
  language: Language;
  completed_at: string;
};

export async function listCompletions(db: SqlDb): Promise<Completion[]> {
  const rows = await db.all<CompletionRow>(
    'SELECT * FROM completions ORDER BY completed_at ASC',
  );
  return rows.map((row) => ({
    id: row.id,
    activityId: row.activity_id,
    activityName: row.activity_name,
    icon: row.icon,
    title: row.title,
    description: row.description,
    researchQuestions: parseQuestions(row.research_questions_json),
    source: row.source,
    language: row.language,
    completedAt: row.completed_at,
  }));
}

function parseQuestions(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export async function addGeneration(db: SqlDb, record: GenerationRecord): Promise<void> {
  await db.run(
    `INSERT INTO generation_history (id, activity_id, title, language, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [record.id, record.activityId, record.title, record.language, record.source, record.createdAt],
  );
}

export async function recentTitles(db: SqlDb, activityId: string, limit = 20): Promise<string[]> {
  const rows = await db.all<{ title: string }>(
    `SELECT title FROM generation_history
     WHERE activity_id = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    [activityId, limit],
  );
  return rows.map((row) => row.title);
}

export type BackupData = {
  format: 'kusja-backup';
  version: 1;
  exportedAt: string;
  activities: Activity[];
  completions: Completion[];
  generationHistory: GenerationRecord[];
  settings: Settings;
};

export async function exportData(db: SqlDb, exportedAt = new Date().toISOString()): Promise<BackupData> {
  const history = await db.all<{
    id: string;
    activity_id: string;
    title: string;
    language: Language;
    source: IdeaSource;
    created_at: string;
  }>('SELECT * FROM generation_history ORDER BY created_at ASC');
  return {
    format: 'kusja-backup',
    version: 1,
    exportedAt,
    activities: (await listActivities(db)).map(cloneActivity),
    completions: await listCompletions(db),
    generationHistory: history.map((row) => ({
      id: row.id,
      activityId: row.activity_id,
      title: row.title,
      language: row.language,
      source: row.source,
      createdAt: row.created_at,
    })),
    settings: await readSettings(db),
  };
}

export async function importData(db: SqlDb, data: BackupData): Promise<void> {
  await db.transaction(async () => {
    await db.exec('DELETE FROM alternatives');
    await db.exec('DELETE FROM activities');
    await db.exec('DELETE FROM completions');
    await db.exec('DELETE FROM generation_history');
    for (const activity of data.activities) {
      await saveActivity(db, activity);
    }
    for (const completion of data.completions) {
      await addCompletion(db, completion);
    }
    for (const record of data.generationHistory) {
      await addGeneration(db, record);
    }
    await writeSettings(db, data.settings);
    await setSetting(db, 'seeded', '1');
  });
}

export async function replaceAllForTests(db: SqlDb): Promise<void> {
  await seedIfNeeded(db);
}

export function newCompletionId(): string {
  return createId();
}

export type { SqlValue };
