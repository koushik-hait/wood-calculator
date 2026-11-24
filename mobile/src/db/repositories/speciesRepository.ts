import {
  type CreateSpeciesInput,
  LotValidationError,
  type SQLiteExecutor,
  type UpdateSpeciesPatch,
  type WoodSpecies,
} from '../types';

interface WoodSpeciesRow {
  id: number;
  name_en: string;
  name_bn: string;
  default_rate_per_cft: number;
  is_favorite: number;
}

const SPECIES_SELECT_COLUMNS =
  'id, name_en, name_bn, default_rate_per_cft, is_favorite';

function mapSpeciesRow(row: WoodSpeciesRow): WoodSpecies {
  return {
    id: row.id,
    nameEn: row.name_en,
    nameBn: row.name_bn,
    defaultRatePerCft: row.default_rate_per_cft,
    isFavorite: row.is_favorite === 1,
  };
}

function validateSpeciesFields(
  nameEn: string,
  nameBn: string,
  defaultRatePerCft: number,
): void {
  if (!nameEn) {
    throw new LotValidationError('English species name is required', [
      { field: 'nameEn', code: 'REQUIRED' },
    ]);
  }
  if (!nameBn) {
    throw new LotValidationError('Bengali species name is required', [
      { field: 'nameBn', code: 'REQUIRED' },
    ]);
  }
  if (!Number.isFinite(defaultRatePerCft) || defaultRatePerCft < 0) {
    throw new LotValidationError(
      'Default rate per CFT must be a non-negative finite number',
      [
        {
          field: 'defaultRatePerCft',
          code: !Number.isFinite(defaultRatePerCft) ? 'NOT_FINITE' : 'NEGATIVE',
          min: 0,
        },
      ],
    );
  }
}

export async function listSpecies(db: SQLiteExecutor): Promise<WoodSpecies[]> {
  const rows = await db.getAllAsync<WoodSpeciesRow>(
    `SELECT ${SPECIES_SELECT_COLUMNS}
     FROM wood_species
     ORDER BY is_favorite DESC, name_en COLLATE NOCASE ASC`,
  );
  return rows.map(mapSpeciesRow);
}

export async function getSpeciesById(
  db: SQLiteExecutor,
  id: number,
): Promise<WoodSpecies | null> {
  const row = await db.getFirstAsync<WoodSpeciesRow>(
    `SELECT ${SPECIES_SELECT_COLUMNS}
     FROM wood_species
     WHERE id = ?`,
    id,
  );
  return row ? mapSpeciesRow(row) : null;
}

export async function createSpecies(
  db: SQLiteExecutor,
  input: CreateSpeciesInput,
): Promise<WoodSpecies> {
  const nameEn = input.nameEn.trim();
  const nameBn = input.nameBn.trim();
  const defaultRatePerCft = input.defaultRatePerCft ?? 0;
  const isFavorite = input.isFavorite ? 1 : 0;

  validateSpeciesFields(nameEn, nameBn, defaultRatePerCft);

  const result = await db.runAsync(
    `INSERT INTO wood_species (name_en, name_bn, default_rate_per_cft, is_favorite)
     VALUES (?, ?, ?, ?)`,
    nameEn,
    nameBn,
    defaultRatePerCft,
    isFavorite,
  );

  const created = await getSpeciesById(db, result.lastInsertRowId);
  if (!created) {
    throw new Error('Failed to load created wood species');
  }
  return created;
}

export async function updateSpecies(
  db: SQLiteExecutor,
  id: number,
  patch: UpdateSpeciesPatch,
): Promise<WoodSpecies | null> {
  const existing = await getSpeciesById(db, id);
  if (!existing) {
    return null;
  }

  const nameEn = patch.nameEn !== undefined ? patch.nameEn.trim() : existing.nameEn;
  const nameBn = patch.nameBn !== undefined ? patch.nameBn.trim() : existing.nameBn;
  const defaultRatePerCft =
    patch.defaultRatePerCft !== undefined
      ? patch.defaultRatePerCft
      : existing.defaultRatePerCft;
  const isFavorite =
    patch.isFavorite !== undefined ? patch.isFavorite : existing.isFavorite;

  validateSpeciesFields(nameEn, nameBn, defaultRatePerCft);

  await db.runAsync(
    `UPDATE wood_species
     SET name_en = ?, name_bn = ?, default_rate_per_cft = ?, is_favorite = ?
     WHERE id = ?`,
    nameEn,
    nameBn,
    defaultRatePerCft,
    isFavorite ? 1 : 0,
    id,
  );

  return getSpeciesById(db, id);
}

export async function toggleSpeciesFavorite(
  db: SQLiteExecutor,
  id: number,
): Promise<WoodSpecies | null> {
  const existing = await getSpeciesById(db, id);
  if (!existing) {
    return null;
  }
  return updateSpecies(db, id, { isFavorite: !existing.isFavorite });
}

export async function deleteSpecies(
  db: SQLiteExecutor,
  id: number,
): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM wood_species WHERE id = ?', id);
  return result.changes > 0;
}
