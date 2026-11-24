/** @jest-environment node */
import { initializeDatabase } from '../migrations';
import {
  createSpecies,
  deleteSpecies,
  getSpeciesById,
  listSpecies,
  toggleSpeciesFavorite,
  updateSpecies,
} from '../repositories/speciesRepository';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/speciesRepository', () => {
  it('lists preloaded species sorted by favorite first then English name', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const initial = await listSpecies(db);
      expect(initial.map((s) => s.nameEn)).toEqual([
        'Acacia',
        'Gamhar',
        'Mahogany',
        'Mango',
        'Sal',
        'Segun',
      ]);

      const segun = initial.find((s) => s.nameEn === 'Segun')!;
      await toggleSpeciesFavorite(db, segun.id);

      const afterFav = await listSpecies(db);
      expect(afterFav[0]?.nameEn).toBe('Segun');
      expect(afterFav[0]?.isFavorite).toBe(true);
    } finally {
      db.close();
    }
  });

  it('supports create, update, delete, and rejects empty names or negative rates', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const created = await createSpecies(db, {
        nameEn: '  Jackfruit  ',
        nameBn: ' কাঁঠাল ',
        defaultRatePerCft: 950,
        isFavorite: true,
      });

      expect(created.nameEn).toBe('Jackfruit');
      expect(created.nameBn).toBe('কাঁঠাল');
      expect(created.defaultRatePerCft).toBe(950);
      expect(created.isFavorite).toBe(true);

      const updated = await updateSpecies(db, created.id, { defaultRatePerCft: 1100 });
      expect(updated?.defaultRatePerCft).toBe(1100);

      await expect(
        createSpecies(db, { nameEn: '   ', nameBn: 'কাঠ' }),
      ).rejects.toThrow();

      await expect(
        createSpecies(db, { nameEn: 'Teak', nameBn: 'সেগুন', defaultRatePerCft: -10 }),
      ).rejects.toThrow();

      const deleted = await deleteSpecies(db, created.id);
      expect(deleted).toBe(true);
      expect(await getSpeciesById(db, created.id)).toBeNull();
    } finally {
      db.close();
    }
  });
});
