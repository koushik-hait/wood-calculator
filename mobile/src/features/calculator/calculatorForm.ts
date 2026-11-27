import type { LotItemInput, LotItemRecord } from '../../db/types';
import {
  CALC_BOUNDS,
  type CalcResult,
  type CalcType,
  calculateVolume,
  type CanonicalCalcInput,
  DEFAULT_TAPER_FACTOR,
  feetInchesToFeet,
  feetInchesToInches,
  feetToMeters,
  inchesToCm,
  type InputSource,
  metersCmToFeet,
  metersCmToInches,
  roundDecimal,
  type UnitSystem,
  validateImperialComponents,
  validateMetricComponents,
  type ValidationError,
} from '../../domain/math';

export type MeasurementFormField =
  | 'lengthMajor'
  | 'lengthMinor'
  | 'girthMajor'
  | 'girthMinor'
  | 'widthInput'
  | 'thicknessInput'
  | 'taperFactor'
  | 'quantity'
  | 'ratePerCft';

export interface MeasurementFormDraft {
  calcType: CalcType;
  unitSystem: UnitSystem;
  lengthMajor: string;
  lengthMinor: string;
  girthMajor: string;
  girthMinor: string;
  widthInput: string;
  thicknessInput: string;
  taperFactor: string;
  quantity: string;
  ratePerCft: string;
  woodSpeciesId: number | null;
}

export interface FieldErrorDescriptor {
  key: string;
  params?: Record<string, number | string>;
}

export type FieldErrorMap = Partial<Record<MeasurementFormField, FieldErrorDescriptor>>;

export type MeasurementFormEvaluation =
  | {
      valid: true;
      canonicalInput: CanonicalCalcInput;
      lotItemInput: LotItemInput;
      result: CalcResult;
    }
  | {
      valid: false;
      fieldErrors: FieldErrorMap;
      result: null;
    };

export interface DimensionUnitLabels {
  ft: string;
  in: string;
  m: string;
  cm: string;
  taperPrefix: string;
}

const STRICT_NUMBER_REGEX = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

/** Normalizes Bengali digits (`০-৯`) to ASCII digits and trims surrounding whitespace. */
export function normalizeNumericInput(raw: string): string {
  return raw
    .replace(/[\u09E6-\u09EF]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .trim();
}

function parseStrictNumber(raw: string): { empty: boolean; value: number | null } {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { empty: true, value: null };
  }
  if (!STRICT_NUMBER_REGEX.test(normalized)) {
    return { empty: false, value: null };
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? { empty: false, value: parsed } : { empty: false, value: null };
}

function formatCleanNumber(value: number, maxDecimals = 2): string {
  const rounded = roundDecimal(value, maxDecimals);
  return String(rounded);
}

/** Creates an empty measurement draft with sensible defaults for the selected calculation mode. */
export function createEmptyMeasurementDraft(
  calcType: CalcType,
  unitSystem: UnitSystem,
  overrides: Partial<MeasurementFormDraft> = {},
): MeasurementFormDraft {
  return {
    calcType,
    unitSystem,
    lengthMajor: '',
    lengthMinor: '',
    girthMajor: '',
    girthMinor: '',
    widthInput: '',
    thicknessInput: '',
    taperFactor: '1.00',
    quantity: '1',
    ratePerCft: '',
    woodSpeciesId: null,
    ...overrides,
  };
}

/** Converts a canonical `LotItemInput` or persisted `LotItemRecord` back into editable form strings. */
export function lotItemToFormDraft(item: LotItemInput | LotItemRecord): MeasurementFormDraft {
  const isMetric = item.unitSystem === 'metric';
  const lengthMajor = isMetric
    ? formatCleanNumber(feetToMeters(item.lengthFt), 3)
    : formatCleanNumber(item.lengthFt, 2);

  const formatOptionalInchField = (value: number | null | undefined): string => {
    if (value === null || value === undefined) {
      return '';
    }
    return isMetric ? formatCleanNumber(inchesToCm(value), 1) : formatCleanNumber(value, 2);
  };

  const taper =
    item.calcType === 'standing_tree'
      ? (item.taperFactor ?? DEFAULT_TAPER_FACTOR).toFixed(2)
      : '1.00';

  const ratePerCft =
    item.ratePerCft !== undefined && item.ratePerCft > 0 ? String(item.ratePerCft) : '';

  return createEmptyMeasurementDraft(item.calcType, item.unitSystem, {
    lengthMajor,
    lengthMinor: '',
    girthMajor: '',
    girthMinor: formatOptionalInchField(item.girthIn),
    widthInput: formatOptionalInchField(item.widthIn),
    thicknessInput: formatOptionalInchField(item.thicknessIn),
    taperFactor: taper,
    quantity: String(item.quantity),
    ratePerCft,
    woodSpeciesId: item.woodSpeciesId ?? null,
  });
}

function mapValidationError(error: ValidationError): FieldErrorDescriptor {
  switch (error.code) {
    case 'REQUIRED':
      return { key: 'calc.errors.required' };
    case 'NOT_FINITE':
      return { key: 'calc.errors.notFinite' };
    case 'NOT_POSITIVE':
      return { key: 'calc.errors.notPositive' };
    case 'NEGATIVE':
      return { key: 'calc.errors.negative' };
    case 'NOT_INTEGER':
      return { key: 'calc.errors.notInteger' };
    case 'OUT_OF_RANGE': {
      const params = { min: error.min ?? 0, max: error.max ?? 0 };
      if (error.field === 'lengthFt') {
        return { key: 'calc.errors.outOfRangeFt', params };
      }
      if (
        error.field === 'girthIn' ||
        error.field === 'widthIn' ||
        error.field === 'thicknessIn'
      ) {
        return { key: 'calc.errors.outOfRangeIn', params };
      }
      return { key: 'calc.errors.outOfRange', params };
    }
    default:
      return { key: 'calc.errors.notFinite' };
  }
}

function parseDualDimension(
  majorRaw: string,
  minorRaw: string,
  unitSystem: UnitSystem,
  majorField: MeasurementFormField,
  minorField: MeasurementFormField,
  emptyTargetField: MeasurementFormField,
  fieldErrors: FieldErrorMap,
): { major: number; minor: number } | null {
  const majorParsed = parseStrictNumber(majorRaw);
  const minorParsed = parseStrictNumber(minorRaw);

  if (majorParsed.empty && minorParsed.empty) {
    fieldErrors[emptyTargetField] = { key: 'calc.errors.required' };
    return null;
  }

  let hasParseError = false;
  if (!majorParsed.empty && majorParsed.value === null) {
    fieldErrors[majorField] = { key: 'calc.errors.notFinite' };
    hasParseError = true;
  }
  if (!minorParsed.empty && minorParsed.value === null) {
    fieldErrors[minorField] = { key: 'calc.errors.notFinite' };
    hasParseError = true;
  }
  if (hasParseError) {
    return null;
  }

  const majorVal = majorParsed.value ?? 0;
  const minorVal = minorParsed.value ?? 0;

  const compRes =
    unitSystem === 'imperial'
      ? validateImperialComponents({ feet: majorVal, inches: minorVal }, 'dim')
      : validateMetricComponents({ meters: majorVal, centimeters: minorVal }, 'dim');

  if (!compRes.ok) {
    for (const err of compRes.errors) {
      const isMajorErr = err.field.endsWith('.feet') || err.field.endsWith('.meters');
      fieldErrors[isMajorErr ? majorField : minorField] = mapValidationError(err);
    }
    return null;
  }

  return { major: majorVal, minor: minorVal };
}

function parseSingleDimension(
  raw: string,
  field: MeasurementFormField,
  fieldErrors: FieldErrorMap,
): number | null {
  const parsed = parseStrictNumber(raw);
  if (parsed.empty) {
    fieldErrors[field] = { key: 'calc.errors.required' };
    return null;
  }
  if (parsed.value === null) {
    fieldErrors[field] = { key: 'calc.errors.notFinite' };
    return null;
  }
  if (parsed.value < 0) {
    fieldErrors[field] = { key: 'calc.errors.negative' };
    return null;
  }
  return parsed.value;
}

/** Validates, converts, and computes volume/amount for a measurement form draft. */
export function evaluateMeasurementForm(
  draft: MeasurementFormDraft,
  meta: { inputSource?: InputSource; rawTranscript?: string | null } = {},
): MeasurementFormEvaluation {
  const fieldErrors: FieldErrorMap = {};

  const lengthParts = parseDualDimension(
    draft.lengthMajor,
    draft.lengthMinor,
    draft.unitSystem,
    'lengthMajor',
    'lengthMinor',
    'lengthMajor',
    fieldErrors,
  );

  const qtyParsed = parseStrictNumber(draft.quantity);
  if (qtyParsed.empty) {
    fieldErrors.quantity = { key: 'calc.errors.required' };
  } else if (qtyParsed.value === null) {
    fieldErrors.quantity = { key: 'calc.errors.notFinite' };
  }

  const rateParsed = parseStrictNumber(draft.ratePerCft);
  if (!rateParsed.empty && rateParsed.value === null) {
    fieldErrors.ratePerCft = { key: 'calc.errors.notFinite' };
  }

  const lengthFt = lengthParts
    ? draft.unitSystem === 'imperial'
      ? feetInchesToFeet(lengthParts.major, lengthParts.minor)
      : metersCmToFeet(lengthParts.major, lengthParts.minor)
    : null;

  let canonicalInput: CanonicalCalcInput | null = null;

  if (draft.calcType === 'round_log' || draft.calcType === 'standing_tree') {
    const girthParts = parseDualDimension(
      draft.girthMajor,
      draft.girthMinor,
      draft.unitSystem,
      'girthMajor',
      'girthMinor',
      'girthMinor',
      fieldErrors,
    );

    const girthIn = girthParts
      ? draft.unitSystem === 'imperial'
        ? feetInchesToInches(girthParts.major, girthParts.minor)
        : metersCmToInches(girthParts.major, girthParts.minor)
      : null;

    let taperFactor = DEFAULT_TAPER_FACTOR;
    if (draft.calcType === 'standing_tree') {
      const taperParsed = parseStrictNumber(draft.taperFactor);
      if (!taperParsed.empty && taperParsed.value === null) {
        fieldErrors.taperFactor = { key: 'calc.errors.notFinite' };
      } else if (taperParsed.value !== null) {
        taperFactor = taperParsed.value;
      }
    }

    if (
      lengthFt !== null &&
      girthIn !== null &&
      qtyParsed.value !== null &&
      fieldErrors.taperFactor === undefined &&
      fieldErrors.ratePerCft === undefined
    ) {
      canonicalInput =
        draft.calcType === 'round_log'
          ? {
              calcType: 'round_log',
              unitSystem: draft.unitSystem,
              lengthFt,
              girthIn,
              quantity: qtyParsed.value,
              ratePerCft: rateParsed.value ?? 0,
            }
          : {
              calcType: 'standing_tree',
              unitSystem: draft.unitSystem,
              lengthFt,
              girthIn,
              taperFactor,
              quantity: qtyParsed.value,
              ratePerCft: rateParsed.value ?? 0,
            };
    }
  } else {
    const widthVal = parseSingleDimension(draft.widthInput, 'widthInput', fieldErrors);
    const thicknessVal = parseSingleDimension(draft.thicknessInput, 'thicknessInput', fieldErrors);

    const widthIn =
      widthVal !== null
        ? draft.unitSystem === 'imperial'
          ? widthVal
          : metersCmToInches(0, widthVal)
        : null;
    const thicknessIn =
      thicknessVal !== null
        ? draft.unitSystem === 'imperial'
          ? thicknessVal
          : metersCmToInches(0, thicknessVal)
        : null;

    if (
      lengthFt !== null &&
      widthIn !== null &&
      thicknessIn !== null &&
      qtyParsed.value !== null &&
      fieldErrors.ratePerCft === undefined
    ) {
      canonicalInput = {
        calcType: 'sawn_timber',
        unitSystem: draft.unitSystem,
        lengthFt,
        widthIn,
        thicknessIn,
        quantity: qtyParsed.value,
        ratePerCft: rateParsed.value ?? 0,
      };
    }
  }

  if (!canonicalInput) {
    // Run partial checks on quantity, rate, and taper so inline feedback appears even before dimensions are complete.
    if (qtyParsed.value !== null) {
      if (!Number.isInteger(qtyParsed.value)) {
        fieldErrors.quantity = { key: 'calc.errors.notInteger' };
      } else if (qtyParsed.value <= 0) {
        fieldErrors.quantity = { key: 'calc.errors.notPositive' };
      } else if (qtyParsed.value > CALC_BOUNDS.quantity.max) {
        fieldErrors.quantity = {
          key: 'calc.errors.outOfRange',
          params: { min: CALC_BOUNDS.quantity.min, max: CALC_BOUNDS.quantity.max },
        };
      }
    }
    if (rateParsed.value !== null && rateParsed.value < 0) {
      fieldErrors.ratePerCft = { key: 'calc.errors.negative' };
    }
    if (draft.calcType === 'standing_tree') {
      const taperParsed = parseStrictNumber(draft.taperFactor);
      if (
        taperParsed.value !== null &&
        (taperParsed.value < CALC_BOUNDS.taperFactor.min ||
          taperParsed.value > CALC_BOUNDS.taperFactor.max)
      ) {
        fieldErrors.taperFactor = {
          key: 'calc.errors.outOfRange',
          params: { min: CALC_BOUNDS.taperFactor.min, max: CALC_BOUNDS.taperFactor.max },
        };
      }
    }
    return { valid: false, fieldErrors, result: null };
  }

  const calcRes = calculateVolume(canonicalInput);
  if (!calcRes.ok) {
    const errorFieldMap: Record<string, MeasurementFormField> = {
      lengthFt: 'lengthMajor',
      girthIn: 'girthMinor',
      widthIn: 'widthInput',
      thicknessIn: 'thicknessInput',
      taperFactor: 'taperFactor',
      quantity: 'quantity',
      ratePerCft: 'ratePerCft',
    };
    for (const err of calcRes.errors) {
      const targetField = errorFieldMap[err.field];
      if (targetField) {
        fieldErrors[targetField] = mapValidationError(err);
      }
    }
    return { valid: false, fieldErrors, result: null };
  }

  const lotItemInput: LotItemInput = {
    calcType: canonicalInput.calcType,
    woodSpeciesId: draft.woodSpeciesId,
    unitSystem: canonicalInput.unitSystem,
    lengthFt: canonicalInput.lengthFt,
    girthIn: canonicalInput.calcType === 'sawn_timber' ? null : canonicalInput.girthIn,
    widthIn: canonicalInput.calcType === 'sawn_timber' ? canonicalInput.widthIn : null,
    thicknessIn: canonicalInput.calcType === 'sawn_timber' ? canonicalInput.thicknessIn : null,
    taperFactor:
      canonicalInput.calcType === 'standing_tree'
        ? (canonicalInput.taperFactor ?? DEFAULT_TAPER_FACTOR)
        : DEFAULT_TAPER_FACTOR,
    quantity: canonicalInput.quantity,
    ratePerCft: canonicalInput.ratePerCft ?? 0,
    inputSource: meta.inputSource ?? 'manual',
    rawTranscript: meta.rawTranscript ?? null,
  };

  return {
    valid: true,
    canonicalInput,
    lotItemInput,
    result: calcRes.value,
  };
}

/** Formats canonical item dimensions into a readable string in the item's display unit system. */
export function formatItemDimensions(
  item: Pick<
    LotItemInput,
    'calcType' | 'unitSystem' | 'lengthFt' | 'girthIn' | 'widthIn' | 'thicknessIn' | 'taperFactor'
  >,
  labels: DimensionUnitLabels,
): string {
  const isMetric = item.unitSystem === 'metric';
  const lengthStr = isMetric
    ? `${formatCleanNumber(feetToMeters(item.lengthFt), 2)} ${labels.m}`
    : `${formatCleanNumber(item.lengthFt, 2)} ${labels.ft}`;

  const formatCrossSection = (inchesValue: number): string =>
    isMetric
      ? `${formatCleanNumber(inchesToCm(inchesValue), 1)} ${labels.cm}`
      : `${formatCleanNumber(inchesValue, 2)} ${labels.in}`;

  if (item.calcType === 'sawn_timber') {
    const wStr = formatCrossSection(item.widthIn ?? 0);
    const tStr = formatCrossSection(item.thicknessIn ?? 0);
    return `${lengthStr} × ${wStr} × ${tStr}`;
  }

  const gStr = formatCrossSection(item.girthIn ?? 0);
  if (
    item.calcType === 'standing_tree' &&
    item.taperFactor !== undefined &&
    item.taperFactor < 1.0
  ) {
    return `${lengthStr} × ${gStr} (${labels.taperPrefix} ${item.taperFactor.toFixed(2)})`;
  }

  return `${lengthStr} × ${gStr}`;
}
