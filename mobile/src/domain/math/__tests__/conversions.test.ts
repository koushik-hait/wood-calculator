import {
  cbmToCft,
  cftToCbm,
  feetInchesToFeet,
  feetInchesToInches,
  feetToMeters,
  inchesToCm,
  metersCmToFeet,
  metersCmToInches,
} from '../conversions';
import { CBM_PER_CFT, CM_PER_INCH, METERS_PER_FOOT } from '../constants';

describe('math/conversions', () => {
  it('converts feet and inches to decimal feet', () => {
    expect(feetInchesToFeet(10)).toBe(10);
    expect(feetInchesToFeet(10, 0)).toBe(10);
    expect(feetInchesToFeet(10, 6)).toBe(10.5);
    expect(feetInchesToFeet(0, 18)).toBe(1.5);
  });

  it('converts feet and inches to total inches', () => {
    expect(feetInchesToInches(3, 4)).toBe(40);
    expect(feetInchesToInches(0, 40)).toBe(40);
    expect(feetInchesToInches(2)).toBe(24);
  });

  it('converts metres and centimetres to canonical feet and inches', () => {
    expect(metersCmToFeet(METERS_PER_FOOT, 0)).toBeCloseTo(1, 10);
    expect(metersCmToFeet(3, 4.8)).toBeCloseTo(10, 10);
    expect(metersCmToFeet(0, 30.48)).toBeCloseTo(1, 10);

    expect(metersCmToInches(0, CM_PER_INCH)).toBeCloseTo(1, 10);
    expect(metersCmToInches(1, 1.6)).toBeCloseTo(40, 10);
  });

  it('converts canonical feet and inches back to metric', () => {
    expect(feetToMeters(10)).toBeCloseTo(3.048, 10);
    expect(inchesToCm(40)).toBeCloseTo(101.6, 10);
  });

  it('converts between CFT and CBM using exact TRD factor', () => {
    expect(cftToCbm(1)).toBe(CBM_PER_CFT);
    expect(cftToCbm(16000 / 2304)).toBeCloseTo(0.196644768, 9);
    expect(cbmToCft(CBM_PER_CFT)).toBeCloseTo(1, 10);
  });
});
