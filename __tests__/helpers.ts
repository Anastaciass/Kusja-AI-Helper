import { migrate } from '../src/db/migrate';
import { openMemoryDatabase } from '../src/db/nodeSqlite';
import type { SqlDb } from '../src/db/sql';

export async function freshDb(): Promise<SqlDb> {
  const db = openMemoryDatabase();
  await migrate(db);
  return db;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
