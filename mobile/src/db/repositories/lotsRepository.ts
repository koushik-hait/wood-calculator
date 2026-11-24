import {
  aggregateLotTotals,
  calculateVolume,
  type CanonicalCalcInput,
  type CurrencyCode,
  DEFAULT_TAPER_FACTOR,
} from '../../domain/math';
import {
  type CreateLotInput,
  type LotItemInput,
  type LotItemRecord,
  type LotRecord,
  LotValidationError,
  type LotWithItems,
  type SQLiteBindValue,
  type SQLiteExecutor,
  type UpdateLotMetadataPatch,
} from '../types';

interface LotRow {
  id: number;
  title: string;
  customer_name: string;
  notes: string;
  currency_code: CurrencyCode;
  total_cft: number;
  total_cbm: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
}

interface LotItemRow {
  id: number;
  lot_id: number;
  calc_type: LotItemRecord['calcType'];
  wood_species_id: number | null;
  unit_system: LotItemRecord['unitSystem'];
  length_ft: number;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor: number;
  quantity: number;
  rate_per_cft: number;
  volume_cft: number;
  amount: number;
  input_source: LotItemRecord['inputSource'];
  raw_transcript: string | null;
  created_at: string;
}

interface PreparedLotItem {
  calcType: LotItemRecord['calcType'];
  woodSpeciesId: number | null;
  unitSystem: LotItemRecord['unitSystem'];
  lengthFt: number;
  girthIn: number | null;
  widthIn: number | null;
  thicknessIn: number | null;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
  volumeCft: number;
  amount: number;
  inputSource: LotItemRecord['inputSource'];
  rawTranscript: string | null;
}

const LOT_SELECT_COLUMNS =
  'id, title, customer_name, notes, currency_code, total_cft, total_cbm, total_amount, created_at, updated_at';

const LOT_ITEM_SELECT_COLUMNS =
  'id, lot_id, calc_type, wood_species_id, unit_system, length_ft, girth_in, width_in, thickness_in, taper_factor, quantity, rate_per_cft, volume_cft, amount, input_source, raw_transcript, created_at';

function mapLotRow(row: LotRow): LotRecord {
  return {
    id: row.id,
    title: row.title,
    customerName: row.customer_name,
    notes: row.notes,
    currencyCode: row.currency_code,
    totalCft: row.total_cft,
    totalCbm: row.total_cbm,
    totalAmount: row.total_amount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLotItemRow(row: LotItemRow): LotItemRecord {
  return {
    id: row.id,
    lotId: row.lot_id,
    calcType: row.calc_type,
    woodSpeciesId: row.wood_species_id,
    unitSystem: row.unit_system,
    lengthFt: row.length_ft,
    girthIn: row.girth_in,
    widthIn: row.width_in,
    thicknessIn: row.thickness_in,
    taperFactor: row.taper_factor,
    quantity: row.quantity,
    ratePerCft: row.rate_per_cft,
    volumeCft: row.volume_cft,
    amount: row.amount,
    inputSource: row.input_source,
    rawTranscript: row.raw_transcript,
    createdAt: row.created_at,
  };
}

function toCanonicalInput(item: LotItemInput): CanonicalCalcInput {
  if (item.calcType === 'sawn_timber') {
    return {
      calcType: 'sawn_timber',
      unitSystem: item.unitSystem,
      lengthFt: item.lengthFt,
      widthIn: item.widthIn ?? Number.NaN,
      thicknessIn: item.thicknessIn ?? Number.NaN,
      quantity: item.quantity,
      ratePerCft: item.ratePerCft,
    };
  }
  if (item.calcType === 'standing_tree') {
    return {
      calcType: 'standing_tree',
      unitSystem: item.unitSystem,
      lengthFt: item.lengthFt,
      girthIn: item.girthIn ?? Number.NaN,
      taperFactor: item.taperFactor,
      quantity: item.quantity,
      ratePerCft: item.ratePerCft,
    };
  }
  return {
    calcType: 'round_log',
    unitSystem: item.unitSystem,
    lengthFt: item.lengthFt,
    girthIn: item.girthIn ?? Number.NaN,
    quantity: item.quantity,
    ratePerCft: item.ratePerCft,
  };
}

function prepareLotItem(item: LotItemInput): PreparedLotItem {
  const calcResult = calculateVolume(toCanonicalInput(item));
  if (!calcResult.ok) {
    throw new LotValidationError('Invalid lot item measurement', calcResult.errors);
  }

  return {
    calcType: item.calcType,
    woodSpeciesId: item.woodSpeciesId ?? null,
    unitSystem: item.unitSystem,
    lengthFt: item.lengthFt,
    girthIn: item.calcType === 'sawn_timber' ? null : (item.girthIn ?? null),
    widthIn: item.calcType === 'sawn_timber' ? (item.widthIn ?? null) : null,
    thicknessIn: item.calcType === 'sawn_timber' ? (item.thicknessIn ?? null) : null,
    taperFactor:
      item.calcType === 'standing_tree'
        ? (item.taperFactor ?? DEFAULT_TAPER_FACTOR)
        : DEFAULT_TAPER_FACTOR,
    quantity: item.quantity,
    ratePerCft: item.ratePerCft ?? 0,
    volumeCft: calcResult.value.totalCft,
    amount: calcResult.value.amount,
    inputSource: item.inputSource,
    rawTranscript: item.rawTranscript ?? null,
  };
}

async function insertLotItemInTx(
  db: SQLiteExecutor,
  lotId: number,
  item: PreparedLotItem,
  createdAt: string,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO lot_items (
      lot_id, calc_type, wood_species_id, unit_system,
      length_ft, girth_in, width_in, thickness_in, taper_factor,
      quantity, rate_per_cft, volume_cft, amount,
      input_source, raw_transcript, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    lotId,
    item.calcType,
    item.woodSpeciesId,
    item.unitSystem,
    item.lengthFt,
    item.girthIn,
    item.widthIn,
    item.thicknessIn,
    item.taperFactor,
    item.quantity,
    item.ratePerCft,
    item.volumeCft,
    item.amount,
    item.inputSource,
    item.rawTranscript,
    createdAt,
  );
  return result.lastInsertRowId;
}

async function getLotRowById(
  db: SQLiteExecutor,
  id: number,
): Promise<LotRow | null> {
  return db.getFirstAsync<LotRow>(
    `SELECT ${LOT_SELECT_COLUMNS}
     FROM lots
     WHERE id = ?`,
    id,
  );
}

async function getLotItemRowById(
  db: SQLiteExecutor,
  itemId: number,
): Promise<LotItemRow | null> {
  return db.getFirstAsync<LotItemRow>(
    `SELECT ${LOT_ITEM_SELECT_COLUMNS}
     FROM lot_items
     WHERE id = ?`,
    itemId,
  );
}

async function recalculateLotTotalsInTx(
  db: SQLiteExecutor,
  lotId: number,
  updatedAt: string,
): Promise<void> {
  const rows = await db.getAllAsync<{
    quantity: number;
    volume_cft: number;
    amount: number;
  }>('SELECT quantity, volume_cft, amount FROM lot_items WHERE lot_id = ?', lotId);
  const totals = aggregateLotTotals(
    rows.map((r) => ({
      quantity: r.quantity,
      volumeCft: r.volume_cft,
      amount: r.amount,
    })),
  );

  await db.runAsync(
    `UPDATE lots
     SET total_cft = ?, total_cbm = ?, total_amount = ?, updated_at = ?
     WHERE id = ?`,
    totals.totalCft,
    totals.totalCbm,
    totals.totalAmount,
    updatedAt,
    lotId,
  );
}

function escapeLikePattern(query: string): string {
  return query.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export async function createLotWithItems(
  db: SQLiteExecutor,
  lotInput: CreateLotInput,
  itemInputs: ReadonlyArray<LotItemInput>,
): Promise<LotWithItems> {
  const title = lotInput.title.trim();
  if (!title) {
    throw new LotValidationError('Lot title is required', [
      { field: 'title', code: 'REQUIRED' },
    ]);
  }

  // Validate and compute every item before starting the transaction.
  const preparedItems = itemInputs.map(prepareLotItem);
  const now = new Date().toISOString();

  let createdLotId = 0;

  await db.withTransactionAsync(async () => {
    const lotResult = await db.runAsync(
      `INSERT INTO lots (
        title, customer_name, notes, currency_code,
        total_cft, total_cbm, total_amount, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)`,
      title,
      (lotInput.customerName ?? '').trim(),
      (lotInput.notes ?? '').trim(),
      lotInput.currencyCode ?? 'INR',
      now,
      now,
    );
    createdLotId = lotResult.lastInsertRowId;

    for (const item of preparedItems) {
      await insertLotItemInTx(db, createdLotId, item, now);
    }

    await recalculateLotTotalsInTx(db, createdLotId, now);
  });

  const persisted = await getLotById(db, createdLotId);
  if (!persisted) {
    throw new Error('Failed to load created lot');
  }
  return persisted;
}

export async function getLotById(
  db: SQLiteExecutor,
  id: number,
): Promise<LotWithItems | null> {
  const lotRow = await getLotRowById(db, id);
  if (!lotRow) {
    return null;
  }

  const itemRows = await db.getAllAsync<LotItemRow>(
    `SELECT ${LOT_ITEM_SELECT_COLUMNS}
     FROM lot_items
     WHERE lot_id = ?
     ORDER BY id ASC`,
    id,
  );

  return {
    ...mapLotRow(lotRow),
    items: itemRows.map(mapLotItemRow),
  };
}

export interface ListLotsOptions {
  query?: string;
  limit?: number;
  offset?: number;
}

export async function listLots(
  db: SQLiteExecutor,
  options: ListLotsOptions = {},
): Promise<LotRecord[]> {
  const trimmedQuery = options.query?.trim() ?? '';
  const params: SQLiteBindValue[] = [];
  let sql = `SELECT ${LOT_SELECT_COLUMNS} FROM lots`;

  if (trimmedQuery.length > 0) {
    const pattern = `%${escapeLikePattern(trimmedQuery)}%`;
    sql += ` WHERE title LIKE ? ESCAPE '\\'
                OR customer_name LIKE ? ESCAPE '\\'
                OR created_at LIKE ? ESCAPE '\\'`;
    params.push(pattern, pattern, pattern);
  }

  sql += ' ORDER BY created_at DESC, id DESC';

  if (options.limit !== undefined) {
    sql += ' LIMIT ?';
    params.push(options.limit);
    if (options.offset !== undefined) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }
  }

  const rows = await db.getAllAsync<LotRow>(sql, ...params);
  return rows.map(mapLotRow);
}

export async function updateLotMetadata(
  db: SQLiteExecutor,
  id: number,
  patch: UpdateLotMetadataPatch,
): Promise<LotRecord | null> {
  const existing = await getLotRowById(db, id);
  if (!existing) {
    return null;
  }

  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  if (!title) {
    throw new LotValidationError('Lot title cannot be empty', [
      { field: 'title', code: 'REQUIRED' },
    ]);
  }

  const customerName =
    patch.customerName !== undefined
      ? patch.customerName.trim()
      : existing.customer_name;
  const notes = patch.notes !== undefined ? patch.notes.trim() : existing.notes;
  const currencyCode = patch.currencyCode ?? existing.currency_code;
  const updatedAt = new Date().toISOString();

  await db.runAsync(
    `UPDATE lots
     SET title = ?, customer_name = ?, notes = ?, currency_code = ?, updated_at = ?
     WHERE id = ?`,
    title,
    customerName,
    notes,
    currencyCode,
    updatedAt,
    id,
  );

  const updated = await getLotRowById(db, id);
  return updated ? mapLotRow(updated) : null;
}

export async function addItemToLot(
  db: SQLiteExecutor,
  lotId: number,
  itemInput: LotItemInput,
): Promise<LotItemRecord> {
  const prepared = prepareLotItem(itemInput);
  const now = new Date().toISOString();
  let insertedItemId = 0;

  await db.withTransactionAsync(async () => {
    insertedItemId = await insertLotItemInTx(db, lotId, prepared, now);
    await recalculateLotTotalsInTx(db, lotId, now);
  });

  const itemRow = await getLotItemRowById(db, insertedItemId);
  if (!itemRow) {
    throw new Error('Failed to load inserted lot item');
  }
  return mapLotItemRow(itemRow);
}

export async function updateLotItem(
  db: SQLiteExecutor,
  itemId: number,
  itemInput: LotItemInput,
): Promise<LotItemRecord | null> {
  const existing = await db.getFirstAsync<{ id: number; lot_id: number }>(
    'SELECT id, lot_id FROM lot_items WHERE id = ?',
    itemId,
  );
  if (!existing) {
    return null;
  }

  const prepared = prepareLotItem(itemInput);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE lot_items
       SET calc_type = ?, wood_species_id = ?, unit_system = ?,
           length_ft = ?, girth_in = ?, width_in = ?, thickness_in = ?, taper_factor = ?,
           quantity = ?, rate_per_cft = ?, volume_cft = ?, amount = ?,
           input_source = ?, raw_transcript = ?
       WHERE id = ?`,
      prepared.calcType,
      prepared.woodSpeciesId,
      prepared.unitSystem,
      prepared.lengthFt,
      prepared.girthIn,
      prepared.widthIn,
      prepared.thicknessIn,
      prepared.taperFactor,
      prepared.quantity,
      prepared.ratePerCft,
      prepared.volumeCft,
      prepared.amount,
      prepared.inputSource,
      prepared.rawTranscript,
      itemId,
    );

    await recalculateLotTotalsInTx(db, existing.lot_id, now);
  });

  const updatedRow = await getLotItemRowById(db, itemId);
  return updatedRow ? mapLotItemRow(updatedRow) : null;
}

export async function deleteLotItem(
  db: SQLiteExecutor,
  itemId: number,
): Promise<boolean> {
  const existing = await db.getFirstAsync<{ id: number; lot_id: number }>(
    'SELECT id, lot_id FROM lot_items WHERE id = ?',
    itemId,
  );
  if (!existing) {
    return false;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM lot_items WHERE id = ?', itemId);
    await recalculateLotTotalsInTx(db, existing.lot_id, now);
  });

  return true;
}

export async function deleteLot(db: SQLiteExecutor, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM lots WHERE id = ?', id);
  return result.changes > 0;
}
