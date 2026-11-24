import { DEFAULT_TAPER_FACTOR, HOPPUS_DIVISOR, SAWN_DIVISOR } from './constants';
import { cftToCbm } from './conversions';
import type {
  CalcResult,
  CanonicalCalcInput,
  LotTotals,
  ValidationResult,
} from './types';
import { validateCalcInput } from './validators';

function buildResult(unitCft: number, quantity: number, ratePerCft: number): CalcResult {
  const totalCft = unitCft * quantity;
  return {
    unitCft,
    totalCft,
    unitCbm: cftToCbm(unitCft),
    totalCbm: cftToCbm(totalCft),
    amount: totalCft * ratePerCft,
  };
}

/** Calculates round-log Hoppus volume in CFT/CBM and optional valuation. */
export function calculateRoundLog(
  girthIn: number,
  lengthFt: number,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = (girthIn * girthIn * lengthFt) / HOPPUS_DIVISOR;
  return buildResult(unitCft, quantity, ratePerCft);
}

/** Calculates sawn-timber rectangular volume in CFT/CBM and optional valuation. */
export function calculateSawnTimber(
  lengthFt: number,
  widthIn: number,
  thicknessIn: number,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = (lengthFt * widthIn * thicknessIn) / SAWN_DIVISOR;
  return buildResult(unitCft, quantity, ratePerCft);
}

/** Calculates standing-tree Hoppus volume scaled by taper factor in CFT/CBM and optional valuation. */
export function calculateStandingTree(
  girthIn: number,
  lengthFt: number,
  taperFactor = DEFAULT_TAPER_FACTOR,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = ((girthIn * girthIn * lengthFt) / HOPPUS_DIVISOR) * taperFactor;
  return buildResult(unitCft, quantity, ratePerCft);
}

/** Validates canonical calculation input and dispatches to the matching volume formula. */
export function calculateVolume(input: CanonicalCalcInput): ValidationResult<CalcResult> {
  const validated = validateCalcInput(input);
  if (!validated.ok) {
    return validated;
  }

  const normalized = validated.value;
  switch (normalized.calcType) {
    case 'round_log':
      return {
        ok: true,
        value: calculateRoundLog(
          normalized.girthIn,
          normalized.lengthFt,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
    case 'sawn_timber':
      return {
        ok: true,
        value: calculateSawnTimber(
          normalized.lengthFt,
          normalized.widthIn,
          normalized.thicknessIn,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
    case 'standing_tree':
      return {
        ok: true,
        value: calculateStandingTree(
          normalized.girthIn,
          normalized.lengthFt,
          normalized.taperFactor,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
  }
}

/** Sums lot line items at full IEEE 754 precision before display formatting. */
export function aggregateLotTotals(
  items: ReadonlyArray<{ quantity: number; volumeCft: number; amount: number }>,
): LotTotals {
  let totalPieces = 0;
  let totalCft = 0;
  let totalAmount = 0;

  for (const item of items) {
    totalPieces += item.quantity;
    totalCft += item.volumeCft;
    totalAmount += item.amount;
  }

  return {
    totalPieces,
    totalCft,
    totalCbm: cftToCbm(totalCft),
    totalAmount,
  };
}
