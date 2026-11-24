/** @jest-environment node */
import { initializeDatabase } from '../migrations';
import {
  deleteSetting,
  getAllSettings,
  getSetting,
  setSetting,
} from '../repositories/settingsRepository';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/settingsRepository', () => {
  it('reads seeded defaults, upserts updates, lists all, and deletes keys', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      expect(await getSetting(db, 'language')).toBe('en');
      expect(await getSetting(db, 'shop_name')).toBeNull();

      await setSetting(db, 'language', 'bn');
      await setSetting(db, 'shop_name', 'Hait Timber Mart');

      expect(await getSetting(db, 'language')).toBe('bn');
      expect(await getSetting(db, 'shop_name')).toBe('Hait Timber Mart');

      const all = await getAllSettings(db);
      expect(all).toEqual({
        currency_code: 'INR',
        language: 'bn',
        shop_name: 'Hait Timber Mart',
        theme: 'system',
        unit_system: 'imperial',
      });

      await deleteSetting(db, 'shop_name');
      expect(await getSetting(db, 'shop_name')).toBeNull();
    } finally {
      db.close();
    }
  });
});
