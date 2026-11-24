import {
  CBM_PER_CFT,
  CM_PER_INCH,
  CM_PER_METER,
  INCHES_PER_FOOT,
  METERS_PER_FOOT,
} from './constants';

export function feetInchesToFeet(feet: number, inches = 0): number {
  return feet + inches / INCHES_PER_FOOT;
}

export function feetInchesToInches(feet: number, inches = 0): number {
  return feet * INCHES_PER_FOOT + inches;
}

export function metersCmToFeet(meters = 0, centimeters = 0): number {
  const totalMeters = meters + centimeters / CM_PER_METER;
  return totalMeters / METERS_PER_FOOT;
}

export function metersCmToInches(meters = 0, centimeters = 0): number {
  const totalCentimeters = meters * CM_PER_METER + centimeters;
  return totalCentimeters / CM_PER_INCH;
}

export function feetToMeters(feet: number): number {
  return feet * METERS_PER_FOOT;
}

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function cftToCbm(cft: number): number {
  return cft * CBM_PER_CFT;
}

export function cbmToCft(cbm: number): number {
  return cbm / CBM_PER_CFT;
}
