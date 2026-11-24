export const METERS_PER_FOOT = 0.3048;
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const CM_PER_METER = 100;
export const CBM_PER_CFT = 0.0283168466;

export const HOPPUS_DIVISOR = 2304;
export const SAWN_DIVISOR = 144;
export const DEFAULT_TAPER_FACTOR = 1.0;

export const CALC_BOUNDS = {
  lengthFt: { min: 0.5, max: 100 },
  girthIn: { min: 3, max: 300 },
  widthIn: { min: 0.25, max: 60 },
  thicknessIn: { min: 0.25, max: 60 },
  taperFactor: { min: 0.7, max: 1.0 },
  quantity: { min: 1, max: 9999 },
  ratePerCft: { min: 0 },
} as const;
