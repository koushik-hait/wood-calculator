import { CALC_BOUNDS, DEFAULT_TAPER_FACTOR } from './constants';
import type {
  CalcType,
  ImperialFeetInches,
  MetricMetersCm,
  NormalizedCalcInput,
  UnitSystem,
  ValidationError,
  ValidationResult,
} from './types';

const VALID_CALC_TYPES = new Set<CalcType>(['round_log', 'sawn_timber', 'standing_tree']);
const VALID_UNIT_SYSTEMS = new Set<UnitSystem>(['imperial', 'metric']);

function isCalcType(value: unknown): value is CalcType {
  return typeof value === 'string' && VALID_CALC_TYPES.has(value as CalcType);
}

function isUnitSystem(value: unknown): value is UnitSystem {
  return typeof value === 'string' && VALID_UNIT_SYSTEMS.has(value as UnitSystem);
}

function validateBoundedPositiveNumber(
  value: unknown,
  field: string,
  min: number,
  max: number,
  errors: ValidationError[],
): number | null {
  if (value === undefined || value === null) {
    errors.push({ field, code: 'REQUIRED' });
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, code: 'NOT_FINITE' });
    return null;
  }
  if (value <= 0) {
    errors.push({ field, code: 'NOT_POSITIVE' });
    return null;
  }
  if (value < min || value > max) {
    errors.push({ field, code: 'OUT_OF_RANGE', min, max });
    return null;
  }
  return value;
}

function validateNonNegativeNumber(
  value: unknown,
  field: string,
  errors: ValidationError[],
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, code: 'NOT_FINITE' });
    return null;
  }
  if (value < 0) {
    errors.push({ field, code: 'NEGATIVE', min: 0 });
    return null;
  }
  return value;
}

function validateQuantity(value: unknown, errors: ValidationError[]): number | null {
  if (value === undefined || value === null) {
    errors.push({ field: 'quantity', code: 'REQUIRED' });
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field: 'quantity', code: 'NOT_FINITE' });
    return null;
  }
  if (!Number.isInteger(value)) {
    errors.push({ field: 'quantity', code: 'NOT_INTEGER' });
    return null;
  }
  if (value <= 0) {
    errors.push({ field: 'quantity', code: 'NOT_POSITIVE' });
    return null;
  }
  if (value < CALC_BOUNDS.quantity.min || value > CALC_BOUNDS.quantity.max) {
    errors.push({
      field: 'quantity',
      code: 'OUT_OF_RANGE',
      min: CALC_BOUNDS.quantity.min,
      max: CALC_BOUNDS.quantity.max,
    });
    return null;
  }
  return value;
}

export function validateCalcInput(input: unknown): ValidationResult<NormalizedCalcInput> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {
      ok: false,
      errors: [{ field: 'input', code: 'REQUIRED' }],
    };
  }

  const record = input as Record<string, unknown>;
  const errors: ValidationError[] = [];

  const calcType = record['calcType'];
  if (!isCalcType(calcType)) {
    errors.push({ field: 'calcType', code: 'INVALID_CALC_TYPE' });
  }

  const unitSystem = record['unitSystem'];
  if (!isUnitSystem(unitSystem)) {
    errors.push({ field: 'unitSystem', code: 'INVALID_UNIT_SYSTEM' });
  }

  const lengthFt = validateBoundedPositiveNumber(
    record['lengthFt'],
    'lengthFt',
    CALC_BOUNDS.lengthFt.min,
    CALC_BOUNDS.lengthFt.max,
    errors,
  );

  const quantity = validateQuantity(record['quantity'], errors);

  const rawRate = record['ratePerCft'] === undefined ? 0 : record['ratePerCft'];
  const ratePerCft = validateNonNegativeNumber(rawRate, 'ratePerCft', errors);

  if (calcType === 'round_log') {
    const girthIn = validateBoundedPositiveNumber(
      record['girthIn'],
      'girthIn',
      CALC_BOUNDS.girthIn.min,
      CALC_BOUNDS.girthIn.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      girthIn !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'round_log',
          unitSystem,
          lengthFt,
          girthIn,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  if (calcType === 'sawn_timber') {
    const widthIn = validateBoundedPositiveNumber(
      record['widthIn'],
      'widthIn',
      CALC_BOUNDS.widthIn.min,
      CALC_BOUNDS.widthIn.max,
      errors,
    );
    const thicknessIn = validateBoundedPositiveNumber(
      record['thicknessIn'],
      'thicknessIn',
      CALC_BOUNDS.thicknessIn.min,
      CALC_BOUNDS.thicknessIn.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      widthIn !== null &&
      thicknessIn !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'sawn_timber',
          unitSystem,
          lengthFt,
          widthIn,
          thicknessIn,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  if (calcType === 'standing_tree') {
    const girthIn = validateBoundedPositiveNumber(
      record['girthIn'],
      'girthIn',
      CALC_BOUNDS.girthIn.min,
      CALC_BOUNDS.girthIn.max,
      errors,
    );
    const rawTaper =
      record['taperFactor'] === undefined ? DEFAULT_TAPER_FACTOR : record['taperFactor'];
    const taperFactor = validateBoundedPositiveNumber(
      rawTaper,
      'taperFactor',
      CALC_BOUNDS.taperFactor.min,
      CALC_BOUNDS.taperFactor.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      girthIn !== null &&
      taperFactor !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'standing_tree',
          unitSystem,
          lengthFt,
          girthIn,
          taperFactor,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  return { ok: false, errors };
}

export function validateImperialComponents(
  input: ImperialFeetInches,
  fieldPrefix: string,
): ValidationResult<{ feet: number; inches: number }> {
  const errors: ValidationError[] = [];
  const feet = validateNonNegativeNumber(input.feet, `${fieldPrefix}.feet`, errors);
  const inches = validateNonNegativeNumber(input.inches ?? 0, `${fieldPrefix}.inches`, errors);

  if (errors.length > 0 || feet === null || inches === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { feet, inches } };
}

export function validateMetricComponents(
  input: MetricMetersCm,
  fieldPrefix: string,
): ValidationResult<{ meters: number; centimeters: number }> {
  const errors: ValidationError[] = [];
  const meters = validateNonNegativeNumber(input.meters ?? 0, `${fieldPrefix}.meters`, errors);
  const centimeters = validateNonNegativeNumber(
    input.centimeters ?? 0,
    `${fieldPrefix}.centimeters`,
    errors,
  );

  if (errors.length > 0 || meters === null || centimeters === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { meters, centimeters } };
}
