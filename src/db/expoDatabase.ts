import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { SqlDb, SqlValue } from './sql';

/** Opens the on-device database. Keys never go in here. */
export async function openAppDatabase(): Promise<SqlDb> {
  const db = await openDatabaseAsync('kusja.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');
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
