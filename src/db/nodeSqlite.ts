import type { SqlDb, SqlValue } from './sql';

type Statement = {
  run(...params: SqlValue[]): unknown;
  get(...params: SqlValue[]): unknown;
  all(...params: SqlValue[]): unknown[];
};

type SyncDatabase = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
};

type SqliteModule = {
  DatabaseSync: new (path: string) => SyncDatabase;
};

declare const require: (name: string) => SqliteModule;

/**
 * In-memory database for tests. The app itself uses expo-sqlite.
 * Node's built-in sqlite is enough to run the same SQL.
 */
export function openMemoryDatabase(): SqlDb {
  const { DatabaseSync } = require('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  return wrap(raw);
}

function wrap(raw: SyncDatabase): SqlDb {
  let depth = 0;
  const call = <T>(sql: string, params: SqlValue[] | undefined, method: 'get' | 'all' | 'run'): T => {
    const statement = raw.prepare(sql);
    const values = params ?? [];
    return statement[method](...values) as T;
  };
  return {
    async exec(sql) {
      raw.exec(sql);
    },
    async run(sql, params) {
      call(sql, params, 'run');
    },
    async get<T>(sql: string, params?: SqlValue[]) {
      const row = call<T | undefined>(sql, params, 'get');
      return row ?? null;
    },
    async all<T>(sql: string, params?: SqlValue[]) {
      return call<T[]>(sql, params, 'all');
    },
    async transaction<T>(fn: () => Promise<T>) {
      if (depth > 0) return fn();
      depth += 1;
      try {
        raw.exec('BEGIN');
        const result = await fn();
        raw.exec('COMMIT');
        return result;
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      } finally {
        depth -= 1;
      }
    },
  };
}
