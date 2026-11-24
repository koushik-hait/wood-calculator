import type { AppSettingKey, SQLiteExecutor } from './types';

export interface SeedWoodSpecies {
  nameEn: string;
  nameBn: string;
  defaultRatePerCft: number;
  isFavorite: number;
}

export const PRELOADED_WOOD_SPECIES: ReadonlyArray<SeedWoodSpecies> = [
  { nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Sal', nameBn: 'শাল', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Gamhar', nameBn: 'গামার', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Mango', nameBn: 'আম', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Acacia', nameBn: 'আকাশমণি', defaultRatePerCft: 0, isFavorite: 0 },
];

export const DEFAULT_APP_SETTINGS: ReadonlyArray<{ key: AppSettingKey; value: string }> = [
  { key: 'language', value: 'en' },
  { key: 'theme', value: 'system' },
  { key: 'unit_system', value: 'imperial' },
  { key: 'currency_code', value: 'INR' },
];

export async function seedInitialData(db: SQLiteExecutor): Promise<void> {
  const existingSpecies = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM wood_species',
  );
  if ((existingSpecies?.count ?? 0) === 0) {
    for (const species of PRELOADED_WOOD_SPECIES) {
      await db.runAsync(
        `INSERT INTO wood_species (name_en, name_bn, default_rate_per_cft, is_favorite)
         VALUES (?, ?, ?, ?)`,
        species.nameEn,
        species.nameBn,
        species.defaultRatePerCft,
        species.isFavorite,
      );
    }
  }

  for (const setting of DEFAULT_APP_SETTINGS) {
    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
      setting.key,
      setting.value,
    );
  }
}
