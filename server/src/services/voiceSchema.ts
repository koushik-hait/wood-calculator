export type WireCalcType = 'round_log' | 'sawn_timber' | 'standing_tree';
export type WireUnitSystem = 'imperial' | 'metric';

export interface WireVoiceItem {
  calc_type: WireCalcType;
  wood_species: string;
  unit_system: WireUnitSystem;
  length_ft: number | null;
  length_in: number | null;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor: number | null;
  quantity: number | null;
  confidence: number;
}

export interface WireVoiceParseResponse {
  transcript_bn: string;
  translation_en: string;
  items: WireVoiceItem[];
  missing_fields: string[];
  error: string | null;
}

export const VOICE_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    transcript_bn: { type: 'string' },
    translation_en: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          calc_type: { type: 'string', enum: ['round_log', 'sawn_timber', 'standing_tree'] },
          wood_species: { type: 'string' },
          unit_system: { type: 'string', enum: ['imperial', 'metric'] },
          length_ft: { type: ['number', 'null'] },
          length_in: { type: ['number', 'null'] },
          girth_in: { type: ['number', 'null'] },
          width_in: { type: ['number', 'null'] },
          thickness_in: { type: ['number', 'null'] },
          taper_factor: { type: ['number', 'null'] },
          quantity: { type: ['integer', 'null'] },
          confidence: { type: 'number' },
        },
        required: [
          'calc_type',
          'wood_species',
          'unit_system',
          'length_ft',
          'length_in',
          'girth_in',
          'width_in',
          'thickness_in',
          'quantity',
          'confidence',
        ],
      },
    },
    missing_fields: {
      type: 'array',
      items: { type: 'string' },
    },
    error: { type: ['string', 'null'] },
  },
  required: ['transcript_bn', 'translation_en', 'items', 'missing_fields', 'error'],
} as const;

const VALID_CALC_TYPES = new Set<WireCalcType>(['round_log', 'sawn_timber', 'standing_tree']);
const VALID_UNITS = new Set<WireUnitSystem>(['imperial', 'metric']);

function optionalFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return val;
}

function clampConfidence(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0.5;
  return Math.max(0, Math.min(1, val));
}

export function sanitizeVoiceParseResponse(raw: unknown): WireVoiceParseResponse {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Invalid JSON root returned by voice model');
  }

  const obj = raw as Record<string, unknown>;
  if (typeof obj['transcript_bn'] !== 'string' || typeof obj['translation_en'] !== 'string') {
    throw new Error('Missing transcript_bn or translation_en');
  }
  if (!Array.isArray(obj['items'])) {
    throw new Error('Missing items array');
  }

  const missingFields = Array.isArray(obj['missing_fields'])
    ? obj['missing_fields'].filter((f): f is string => typeof f === 'string')
    : [];

  const sanitizedItems: WireVoiceItem[] = [];
  for (const entry of obj['items']) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      continue;
    }
    const item = entry as Record<string, unknown>;
    const calcType = item['calc_type'];
    if (typeof calcType !== 'string' || !VALID_CALC_TYPES.has(calcType as WireCalcType)) {
      continue;
    }
    const unitSystem = VALID_UNITS.has(item['unit_system'] as WireUnitSystem)
      ? (item['unit_system'] as WireUnitSystem)
      : 'imperial';

    const quantityRaw = optionalFiniteNumber(item['quantity']);
    const quantity = quantityRaw !== null && Number.isInteger(quantityRaw) && quantityRaw > 0
      ? quantityRaw
      : quantityRaw !== null && quantityRaw > 0
        ? Math.round(quantityRaw)
        : null;

    sanitizedItems.push({
      calc_type: calcType as WireCalcType,
      wood_species:
        typeof item['wood_species'] === 'string' && item['wood_species'].trim().length > 0
          ? item['wood_species'].trim()
          : 'unknown',
      unit_system: unitSystem,
      length_ft: optionalFiniteNumber(item['length_ft']),
      length_in: optionalFiniteNumber(item['length_in']),
      girth_in: optionalFiniteNumber(item['girth_in']),
      width_in: optionalFiniteNumber(item['width_in']),
      thickness_in: optionalFiniteNumber(item['thickness_in']),
      taper_factor: optionalFiniteNumber(item['taper_factor']),
      quantity,
      confidence: clampConfidence(item['confidence']),
    });
  }

  return {
    transcript_bn: obj['transcript_bn'].trim(),
    translation_en: obj['translation_en'].trim(),
    items: sanitizedItems,
    missing_fields: missingFields,
    error: typeof obj['error'] === 'string' ? obj['error'] : null,
  };
}
