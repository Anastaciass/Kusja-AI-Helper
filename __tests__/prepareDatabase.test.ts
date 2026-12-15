import { schemaVersion } from '../src/db/migrate';
import { openMemoryDatabase } from '../src/db/nodeSqlite';
import { getSetting, listActivities, seedIfNeeded } from '../src/db/repositories';

describe('app startup against node:sqlite', () => {
  test('seedIfNeeded creates the schema on an empty database', async () => {
    const db = openMemoryDatabase();
    await expect(getSetting(db, 'seeded')).rejects.toThrow(/no such table/i);
    await seedIfNeeded(db);
    expect(await schemaVersion(db)).toBe(1);
    expect(await getSetting(db, 'seeded')).toBe('1');
    expect((await listActivities(db)).length).toBe(19);
  });

  test('a second startup leaves the seeded rows in place', async () => {
    const db = openMemoryDatabase();
    await seedIfNeeded(db);
    await seedIfNeeded(db);
    expect(await schemaVersion(db)).toBe(1);
    expect((await listActivities(db)).length).toBe(19);
  });
});
