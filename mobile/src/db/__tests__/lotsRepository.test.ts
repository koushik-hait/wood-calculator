/** @jest-environment node */
import { formatCbm, formatCft } from '../../domain/math';
import { initializeDatabase } from '../migrations';
import {
  addItemToLot,
  createLotWithItems,
  deleteLot,
  deleteLotItem,
  getLotById,
  listLots,
  updateLotItem,
  updateLotMetadata,
} from '../repositories/lotsRepository';
import { deleteSpecies, listSpecies } from '../repositories/speciesRepository';
import { LotValidationError } from '../types';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/lotsRepository', () => {
  it('creates a lot with 5 mixed items, persists exact IEEE 754 totals, and reloads intact', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const species = await listSpecies(db);
      const segunId = species.find((s) => s.nameEn === 'Segun')!.id;

      const created = await createLotWithItems(
        db,
        {
          title: 'Yard Purchase #1',
          customerName: 'Rahim Mia',
          notes: 'Paid advance',
          currencyCode: 'INR',
        },
        [
          {
            calcType: 'round_log',
            woodSpeciesId: segunId,
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            ratePerCft: 1000,
            inputSource: 'manual',
          },
          {
            calcType: 'sawn_timber',
            woodSpeciesId: segunId,
            unitSystem: 'imperial',
            lengthFt: 10,
            widthIn: 6,
            thicknessIn: 2,
            quantity: 4,
            ratePerCft: 1200,
            inputSource: 'manual',
          },
          {
            calcType: 'standing_tree',
            woodSpeciesId: null,
            unitSystem: 'imperial',
            lengthFt: 20,
            girthIn: 48,
            taperFactor: 0.85,
            quantity: 1,
            ratePerCft: 800,
            inputSource: 'voice',
            rawTranscript: 'গাছ লম্বা ২০ ফুট বেড় ৪৮ ইঞ্চি',
          },
          {
            calcType: 'round_log',
            unitSystem: 'metric',
            lengthFt: 12,
            girthIn: 36,
            quantity: 2,
            ratePerCft: 900,
            inputSource: 'manual',
          },
          {
            calcType: 'sawn_timber',
            unitSystem: 'imperial',
            lengthFt: 8,
            widthIn: 4,
            thicknessIn: 2,
            quantity: 6,
            ratePerCft: 1100,
            inputSource: 'manual',
          },
        ],
      );

      expect(created.items).toHaveLength(5);
      expect(formatCft(created.items[0]!.volumeCft)).toBe('6.94');
      expect(formatCft(created.items[1]!.volumeCft)).toBe('3.33');
      expect(created.items[2]!.taperFactor).toBe(0.85);
      expect(created.items[2]!.rawTranscript).toBe('গাছ লম্বা ২০ ফুট বেড় ৪৮ ইঞ্চি');

      const reloaded = await getLotById(db, created.id);
      expect(reloaded).not.toBeNull();
      expect(reloaded!.items).toHaveLength(5);

      const expectedCft = reloaded!.items.reduce((sum, item) => sum + item.volumeCft, 0);
      const expectedAmount = reloaded!.items.reduce((sum, item) => sum + item.amount, 0);
      expect(reloaded!.totalCft).toBeCloseTo(expectedCft, 12);
      expect(reloaded!.totalAmount).toBeCloseTo(expectedAmount, 12);
      expect(formatCbm(reloaded!.totalCbm)).toBe(formatCbm(expectedCft * 0.0283168466));
    } finally {
      db.close();
    }
  });

  it('rolls back the entire lot transaction when an error occurs mid-batch', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Item #3 references a nonexistent wood_species_id -> triggers real SQLite FK error mid-batch
      await expect(
        createLotWithItems(
          db,
          { title: 'Should Rollback' },
          [
            {
              calcType: 'round_log',
              unitSystem: 'imperial',
              lengthFt: 10,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
            {
              calcType: 'sawn_timber',
              unitSystem: 'imperial',
              lengthFt: 10,
              widthIn: 6,
              thicknessIn: 2,
              quantity: 2,
              inputSource: 'manual',
            },
            {
              calcType: 'round_log',
              woodSpeciesId: 999999,
              unitSystem: 'imperial',
              lengthFt: 10,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
          ],
        ),
      ).rejects.toThrow();

      const lotCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM lots');
      const itemCount = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM lot_items',
      );
      expect(lotCount?.count).toBe(0);
      expect(itemCount?.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('rejects empty lot title or invalid item dimensions before writing anything', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      await expect(
        createLotWithItems(db, { title: '   ' }, []),
      ).rejects.toThrow(LotValidationError);

      await expect(
        createLotWithItems(
          db,
          { title: 'Invalid Item Lot' },
          [
            {
              calcType: 'round_log',
              unitSystem: 'imperial',
              lengthFt: 0,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
          ],
        ),
      ).rejects.toThrow(LotValidationError);

      expect(await listLots(db)).toEqual([]);
    } finally {
      db.close();
    }
  });

  it('supports ON DELETE SET NULL for wood_species and ON DELETE CASCADE for lots', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const species = await listSpecies(db);
      const mangoId = species.find((s) => s.nameEn === 'Mango')!.id;

      const lot = await createLotWithItems(
        db,
        { title: 'Cascade Check' },
        [
          {
            calcType: 'round_log',
            woodSpeciesId: mangoId,
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            inputSource: 'manual',
          },
        ],
      );

      // Deleting species keeps lot_item intact with woodSpeciesId = null
      await deleteSpecies(db, mangoId);
      const afterSpeciesDelete = await getLotById(db, lot.id);
      expect(afterSpeciesDelete?.items[0]?.woodSpeciesId).toBeNull();

      // Deleting lot cascades to lot_items
      const deleted = await deleteLot(db, lot.id);
      expect(deleted).toBe(true);
      expect(await getLotById(db, lot.id)).toBeNull();

      const remainingItems = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM lot_items',
      );
      expect(remainingItems?.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('recomputes lot totals atomically on addItemToLot, updateLotItem, and deleteLotItem', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Create empty draft lot first
      const draft = await createLotWithItems(db, { title: 'Editable Lot' }, []);
      expect(draft.totalCft).toBe(0);
      expect(draft.items).toEqual([]);

      const added = await addItemToLot(db, draft.id, {
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 2,
        ratePerCft: 500,
        inputSource: 'manual',
      });
      // (12 * 6 * 2 / 144) * 2 = 2 CFT, amount = 1000
      expect(added.volumeCft).toBe(2);
      let lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(2);
      expect(lot?.totalAmount).toBe(1000);

      await updateLotItem(db, added.id, {
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 5,
        ratePerCft: 500,
        inputSource: 'manual',
      });
      lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(5);
      expect(lot?.totalAmount).toBe(2500);

      const removed = await deleteLotItem(db, added.id);
      expect(removed).toBe(true);
      lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(0);
      expect(lot?.totalCbm).toBe(0);
      expect(lot?.totalAmount).toBe(0);
      expect(lot?.items).toEqual([]);
    } finally {
      db.close();
    }
  });

  it('searches lots by title, customer name, and date substring with LIKE wildcard escaping', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const lotA = await createLotWithItems(
        db,
        { title: '100% Segun Deal', customerName: 'Karim Traders' },
        [],
      );
      const lotB = await createLotWithItems(
        db,
        { title: 'Mahogany Lot', customerName: 'Ananya Woodworks' },
        [],
      );
      await updateLotMetadata(db, lotB.id, { notes: 'Updated note', currencyCode: 'BDT' });

      const byPercent = await listLots(db, { query: '100%' });
      expect(byPercent.map((l) => l.id)).toEqual([lotA.id]);

      const byCustomer = await listLots(db, { query: 'ananya' });
      expect(byCustomer.map((l) => l.id)).toEqual([lotB.id]);
      expect(byCustomer[0]?.currencyCode).toBe('BDT');

      const datePrefix = lotA.createdAt.slice(0, 10);
      const byDate = await listLots(db, { query: datePrefix });
      expect(byDate).toHaveLength(2);
    } finally {
      db.close();
    }
  });

  it('reports REQUIRED instead of NOT_FINITE when required dimensions are null or omitted', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const draft = await createLotWithItems(db, { title: 'Validation Check' }, []);

      let roundLogError: unknown;
      try {
        await addItemToLot(db, draft.id, {
          calcType: 'round_log',
          unitSystem: 'imperial',
          lengthFt: 10,
          girthIn: null,
          quantity: 1,
          inputSource: 'manual',
        });
      } catch (err) {
        roundLogError = err;
      }

      expect(roundLogError).toBeInstanceOf(LotValidationError);
      expect((roundLogError as LotValidationError).errors).toContainEqual({
        field: 'girthIn',
        code: 'REQUIRED',
      });
      expect((roundLogError as LotValidationError).errors).not.toContainEqual({
        field: 'girthIn',
        code: 'NOT_FINITE',
      });

      let sawnTimberError: unknown;
      try {
        await addItemToLot(db, draft.id, {
          calcType: 'sawn_timber',
          unitSystem: 'imperial',
          lengthFt: 10,
          thicknessIn: 2,
          quantity: 1,
          inputSource: 'manual',
        });
      } catch (err) {
        sawnTimberError = err;
      }

      expect(sawnTimberError).toBeInstanceOf(LotValidationError);
      expect((sawnTimberError as LotValidationError).errors).toContainEqual({
        field: 'widthIn',
        code: 'REQUIRED',
      });
      expect((sawnTimberError as LotValidationError).errors).not.toContainEqual({
        field: 'widthIn',
        code: 'NOT_FINITE',
      });
    } finally {
      db.close();
    }
  });

  it('handles nonexistent itemId safely in updateLotItem and deleteLotItem without mutating existing lots', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const existingLot = await createLotWithItems(
        db,
        { title: 'Existing Lot' },
        [
          {
            calcType: 'sawn_timber',
            unitSystem: 'imperial',
            lengthFt: 12,
            widthIn: 6,
            thicknessIn: 2,
            quantity: 2,
            ratePerCft: 500,
            inputSource: 'manual',
          },
        ],
      );

      const updatedMissing = await updateLotItem(db, 999999, {
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
        ratePerCft: 1000,
        inputSource: 'manual',
      });
      expect(updatedMissing).toBeNull();

      await expect(
        updateLotItem(db, 999999, {
          calcType: 'round_log',
          unitSystem: 'imperial',
          lengthFt: 10,
          girthIn: null,
          quantity: 1,
          inputSource: 'manual',
        }),
      ).rejects.toThrow(LotValidationError);

      const deletedMissing = await deleteLotItem(db, 999999);
      expect(deletedMissing).toBe(false);

      const reloaded = await getLotById(db, existingLot.id);
      expect(reloaded).toEqual(existingLot);
    } finally {
      db.close();
    }
  });
});
