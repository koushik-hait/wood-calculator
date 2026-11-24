/** @jest-environment node */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SQLiteDatabase } from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, DATABASE_NAME, initializeDatabase } from '../migrations';
import type { SQLiteExecutor } from '../types';
import { createTestDatabase } from './sqliteTestAdapter';

// Compile-time guarantee: expo-sqlite's SQLiteDatabase satisfies SQLiteExecutor.
type _AssertExpoSqliteAssignable = SQLiteDatabase extends SQLiteExecutor ? true : never;
const _expoSqliteCheck: _AssertExpoSqliteAssignable = true;

describe('db/migrations', () => {
  it('exposes the exact TRD database name and schema version 1', () => {
    expect(_expoSqliteCheck).toBe(true);
    expect(DATABASE_NAME).toBe('wood_calc_local.db');
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
  });

  it('migrates a fresh database, enables foreign keys, sets user_version=1, and seeds 6 species + defaults', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      expect(versionRow?.user_version).toBe(1);

      const fkRow = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
      expect(fkRow?.foreign_keys).toBe(1);

      const species = await db.getAllAsync<{
        name_en: string;
        name_bn: string;
        default_rate_per_cft: number;
        is_favorite: number;
      }>('SELECT name_en, name_bn, default_rate_per_cft, is_favorite FROM wood_species ORDER BY id ASC');

      expect(species).toEqual([
        { name_en: 'Segun', name_bn: 'সেগুন', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Mahogany', name_bn: 'মেহগনি', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Sal', name_bn: 'শাল', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Gamhar', name_bn: 'গামার', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Mango', name_bn: 'আম', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Acacia', name_bn: 'আকাশমণি', default_rate_per_cft: 0, is_favorite: 0 },
      ]);

      const settings = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings ORDER BY key ASC',
      );
      expect(settings).toEqual([
        { key: 'currency_code', value: 'INR' },
        { key: 'language', value: 'en' },
        { key: 'theme', value: 'system' },
        { key: 'unit_system', value: 'imperial' },
      ]);
    } finally {
      db.close();
    }
  });

  it('enables WAL mode on a file-backed database and re-enables foreign_keys on subsequent opens', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wood-calc-db-'));
    const dbFile = path.join(tmpDir, DATABASE_NAME);

    try {
      const firstOpen = createTestDatabase(dbFile);
      await initializeDatabase(firstOpen);
      const journalRow = await firstOpen.getFirstAsync<{ journal_mode: string }>(
        'PRAGMA journal_mode',
      );
      expect(journalRow?.journal_mode.toLowerCase()).toBe('wal');
      firstOpen.close();

      // Re-open existing migrated database: foreign_keys must still be turned ON unconditionally
      const secondOpen = createTestDatabase(dbFile);
      await initializeDatabase(secondOpen);
      const fkRow = await secondOpen.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
      expect(fkRow?.foreign_keys).toBe(1);

      // Idempotency check: still exactly 6 species
      const countRow = await secondOpen.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) as count FROM wood_species',
      );
      expect(countRow?.count).toBe(6);
      secondOpen.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces CHECK constraints and foreign keys on lot_items', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Insert a valid lot first
      const lotInsert = await db.runAsync(
        `INSERT INTO lots (title, created_at, updated_at) VALUES (?, ?, ?)`,
        'Constraint Test Lot',
        '2026-11-24T00:00:00.000Z',
        '2026-11-24T00:00:00.000Z',
      );
      const lotId = lotInsert.lastInsertRowId;

      // Invalid calc_type
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'plywood', 'imperial', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Invalid unit_system
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'round_log', 'yard', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Invalid input_source
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'round_log', 'imperial', 10, 40, 1, 0, 6.94, 0, 'camera', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Out-of-range taper_factor
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, taper_factor, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'standing_tree', 'imperial', 10, 40, 0.5, 1, 0, 3.47, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Foreign key violation (nonexistent lot_id)
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (99999, 'round_log', 'imperial', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
        ),
      ).rejects.toThrow();
    } finally {
      db.close();
    }
  });
});
