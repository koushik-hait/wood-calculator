import type { LotItemInput } from '../../db/types';
import { calculateVolume, DEFAULT_TAPER_FACTOR, validateCalcInput } from '../../domain/math';

export interface DraftLotItem {
  clientId: string;
  input: LotItemInput;
  volumeCft: number;
  amount: number;
}

export interface ActiveLotDraft {
  title: string;
  customerName: string;
  notes: string;
  items: DraftLotItem[];
}

export const EMPTY_LOT_DRAFT: ActiveLotDraft = {
  title: '',
  customerName: '',
  notes: '',
  items: [],
};

let clientIdCounter = 0;

/** Generates a unique client-side identifier for an unsaved draft lot item. */
export function createDraftClientId(): string {
  clientIdCounter += 1;
  return `draft-${Date.now()}-${clientIdCounter}`;
}

/** Serializes an active lot draft to JSON for persistent storage. */
export function serializeLotDraft(draft: ActiveLotDraft): string {
  return JSON.stringify(draft);
}

function parseDraftItem(raw: unknown): DraftLotItem | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec['clientId'] !== 'string' || rec['clientId'].length === 0) {
    return null;
  }
  const rawInput = rec['input'];
  if (typeof rawInput !== 'object' || rawInput === null) {
    return null;
  }
  const inputRec = rawInput as Record<string, unknown>;
  const inputSource = inputRec['inputSource'];
  if (inputSource !== 'manual' && inputSource !== 'voice') {
    return null;
  }

  const validated = validateCalcInput(rawInput);
  if (!validated.ok) {
    return null;
  }
  const calc = calculateVolume(validated.value);
  if (!calc.ok) {
    return null;
  }

  const woodSpeciesId =
    typeof inputRec['woodSpeciesId'] === 'number' && Number.isInteger(inputRec['woodSpeciesId'])
      ? inputRec['woodSpeciesId']
      : null;
  const rawTranscript =
    typeof inputRec['rawTranscript'] === 'string' ? inputRec['rawTranscript'] : null;

  const normalized = validated.value;
  const cleanInput: LotItemInput = {
    calcType: normalized.calcType,
    woodSpeciesId,
    unitSystem: normalized.unitSystem,
    lengthFt: normalized.lengthFt,
    girthIn: normalized.calcType === 'sawn_timber' ? null : normalized.girthIn,
    widthIn: normalized.calcType === 'sawn_timber' ? normalized.widthIn : null,
    thicknessIn: normalized.calcType === 'sawn_timber' ? normalized.thicknessIn : null,
    taperFactor:
      normalized.calcType === 'standing_tree' ? normalized.taperFactor : DEFAULT_TAPER_FACTOR,
    quantity: normalized.quantity,
    ratePerCft: normalized.ratePerCft,
    inputSource,
    rawTranscript,
  };

  return {
    clientId: rec['clientId'],
    input: cleanInput,
    volumeCft: calc.value.totalCft,
    amount: calc.value.amount,
  };
}

/** Parses a serialized lot draft safely, discarding invalid items and recovering to an empty draft on corruption. */
export function parseLotDraft(raw: string | null): ActiveLotDraft {
  if (!raw) {
    return { ...EMPTY_LOT_DRAFT, items: [] };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...EMPTY_LOT_DRAFT, items: [] };
    }
    const rec = parsed as Record<string, unknown>;
    const title = typeof rec['title'] === 'string' ? rec['title'] : '';
    const customerName = typeof rec['customerName'] === 'string' ? rec['customerName'] : '';
    const notes = typeof rec['notes'] === 'string' ? rec['notes'] : '';
    const rawItems = Array.isArray(rec['items']) ? rec['items'] : [];
    const items: DraftLotItem[] = [];
    for (const item of rawItems) {
      const validItem = parseDraftItem(item);
      if (validItem) {
        items.push(validItem);
      }
    }
    return { title, customerName, notes, items };
  } catch {
    return { ...EMPTY_LOT_DRAFT, items: [] };
  }
}

/** Updates all draft items with a uniform rate per CFT using full-precision `volumeCft`. */
export function applyRateToAllDraftItems(
  items: ReadonlyArray<DraftLotItem>,
  ratePerCft: number,
): DraftLotItem[] {
  if (!Number.isFinite(ratePerCft) || ratePerCft < 0) {
    throw new RangeError('Rate per CFT must be a finite non-negative number');
  }
  return items.map((item) => ({
    ...item,
    input: {
      ...item.input,
      ratePerCft,
    },
    amount: item.volumeCft * ratePerCft,
  }));
}

/** Builds a dated default lot title in `<prefix> · YYYY-MM-DD` format. */
export function buildDefaultLotTitle(prefix: string, date: Date = new Date()): string {
  const isoDate = date.toISOString().slice(0, 10);
  return `${prefix} · ${isoDate}`;
}
