import type { SqlDb } from './sql';
import { StartupError, logInit } from './startup';

export const SCHEMA_VERSION = 1;

export const MIGRATIONS: { version: number; statements: string[] }[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY NOT NULL,
        name_en TEXT NOT NULL,
        name_ru TEXT NOT NULL,
        chip_en TEXT NOT NULL DEFAULT '',
        chip_ru TEXT NOT NULL DEFAULT '',
        icon TEXT,
        type TEXT NOT NULL,
        static_text_en TEXT,
        static_text_ru TEXT,
        ai_category TEXT,
        ai_instructions TEXT NOT NULL DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL,
        built_in INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS alternatives (
        id TEXT PRIMARY KEY NOT NULL,
        activity_id TEXT NOT NULL,
        text_en TEXT NOT NULL,
        text_ru TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS completions (
        id TEXT PRIMARY KEY NOT NULL,
        activity_id TEXT,
        activity_name TEXT NOT NULL,
        icon TEXT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        research_questions_json TEXT NOT NULL DEFAULT '[]',
        source TEXT NOT NULL,
        language TEXT NOT NULL,
        completed_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS generation_history (
        id TEXT PRIMARY KEY NOT NULL,
        activity_id TEXT NOT NULL,
        title TEXT NOT NULL,
        language TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS generation_history_lookup
        ON generation_history (activity_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      )`,
    ],
  },
];

export async function migrate(db: SqlDb): Promise<void> {
  try {
    logInit('pragma', 'foreign_keys=ON');
    await db.exec('PRAGMA foreign_keys = ON');
  } catch (error) {
    throw new StartupError('pragma-foreign-keys', error);
  }
  let current: number;
  try {
    const row = await db.get<{ user_version: number }>('PRAGMA user_version');
    current = Number(row?.user_version ?? 0);
    logInit('schema', `user_version ${current}`);
  } catch (error) {
    throw new StartupError('pragma-user-version', error);
  }
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    if (migration.version !== current + 1) {
      throw new StartupError('migrate', new Error(`Migration ${migration.version} is out of order.`));
    }
    logInit('migration', `apply ${migration.version} (${migration.statements.length} statements)`);
    try {
      await db.transaction(async () => {
        for (const statement of migration.statements) {
          await db.exec(statement);
        }
      });
      await db.exec(`PRAGMA user_version = ${migration.version}`);
    } catch (error) {
      throw new StartupError(`migration-${migration.version}`, error);
    }
    current = migration.version;
    logInit('migration', `applied ${migration.version}`);
  }
}

export async function schemaVersion(db: SqlDb): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return Number(row?.user_version ?? 0);
}
