import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { SqlDb, SqlValue } from './sql';
import { StartupError, logInit } from './startup';

/**
 * Opens kusja.db in expo-sqlite's default directory (the app's Documents/SQLite
 * folder). No app group and no custom path: a Sideloadly re-sign drops app
 * groups, and this file does not use one.
 * Keys never go in here.
 */
export async function openAppDatabase(): Promise<SqlDb> {
  let db: SQLiteDatabase;
  try {
    logInit('open', 'kusja.db');
    db = await openDatabaseAsync('kusja.db');
  } catch (error) {
    throw new StartupError('open', error);
  }
  try {
    logInit('pragma', 'journal_mode=WAL');
    await db.execAsync('PRAGMA journal_mode = WAL');
  } catch (error) {
    throw new StartupError('pragma-journal', error);
  }
  return wrapExpo(db);
}

export function wrapExpo(db: SQLiteDatabase): SqlDb {
  let depth = 0;
  return {
    exec: (sql) => db.execAsync(sql),
    async run(sql, params = []) {
      await db.runAsync(sql, ...params);
    },
    get: (sql, params = []) => db.getFirstAsync(sql, ...params),
    all: (sql, params = []) => db.getAllAsync(sql, ...params),
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      if (depth > 0) return fn();
      depth += 1;
      try {
        let result: T | undefined;
        await db.withTransactionAsync(async () => {
          result = await fn();
        });
        return result as T;
      } finally {
        depth -= 1;
      }
    },
  };
}

export type { SqlValue };
