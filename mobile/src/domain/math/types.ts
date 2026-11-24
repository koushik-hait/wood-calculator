export type CalcType = 'round_log' | 'sawn_timber' | 'standing_tree';

export type UnitSystem = 'imperial' | 'metric';

export type InputSource = 'manual' | 'voice';

export type CurrencyCode = 'INR' | 'BDT';

export interface ImperialFeetInches {
  feet: number;
  inches?: number;
}

export interface MetricMetersCm {
  meters?: number;
  centimeters?: number;
}

export interface RoundLogCanonicalInput {
  calcType: 'round_log';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  quantity: number;
  ratePerCft?: number;
}

export interface SawnTimberCanonicalInput {
  calcType: 'sawn_timber';
  unitSystem: UnitSystem;
  lengthFt: number;
  widthIn: number;
  thicknessIn: number;
  quantity: number;
  ratePerCft?: number;
}

export interface StandingTreeCanonicalInput {
  calcType: 'standing_tree';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  taperFactor?: number;
  quantity: number;
  ratePerCft?: number;
}

export type CanonicalCalcInput =
  | RoundLogCanonicalInput
  | SawnTimberCanonicalInput
  | StandingTreeCanonicalInput;

export interface NormalizedRoundLogInput {
  calcType: 'round_log';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  quantity: number;
  ratePerCft: number;
}

export interface NormalizedSawnTimberInput {
  calcType: 'sawn_timber';
  unitSystem: UnitSystem;
  lengthFt: number;
  widthIn: number;
  thicknessIn: number;
  quantity: number;
  ratePerCft: number;
}

export interface NormalizedStandingTreeInput {
  calcType: 'standing_tree';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
}

export type NormalizedCalcInput =
  | NormalizedRoundLogInput
  | NormalizedSawnTimberInput
  | NormalizedStandingTreeInput;

export interface CalcResult {
  unitCft: number;
  totalCft: number;
  unitCbm: number;
  totalCbm: number;
  amount: number;
}

export interface LotTotals {
  totalPieces: number;
  totalCft: number;
  totalCbm: number;
  totalAmount: number;
}

export type ValidationErrorCode =
  | 'INVALID_CALC_TYPE'
  | 'INVALID_UNIT_SYSTEM'
  | 'REQUIRED'
  | 'NOT_FINITE'
  | 'NOT_POSITIVE'
  | 'NEGATIVE'
  | 'NOT_INTEGER'
  | 'OUT_OF_RANGE';

export interface ValidationError {
  field: string;
  code: ValidationErrorCode;
  min?: number;
  max?: number;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: ValidationError[] };
