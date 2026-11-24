import {
  aggregateLotTotals,
  calculateRoundLog,
  calculateSawnTimber,
  calculateStandingTree,
  calculateVolume,
  feetInchesToFeet,
  feetInchesToInches,
  formatCbm,
  formatCft,
  formatCurrency,
  metersCmToFeet,
  metersCmToInches,
} from '../index';

describe('math/formulas', () => {
  describe('TRD Acceptance Criterion #1', () => {
    it('calculates round log (girth 40 in, length 10 ft, qty 1) as 6.94 CFT and 0.197 CBM', () => {
      const res = calculateVolume({
        calcType: 'round_log',
        unitSystem: 'imperial',
        girthIn: 40,
        lengthFt: 10,
        quantity: 1,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.unitCft).toBeCloseTo(16000 / 2304, 12);
      expect(res.value.totalCft).toBeCloseTo(16000 / 2304, 12);
      expect(formatCft(res.value.totalCft)).toBe('6.94');
      expect(formatCbm(res.value.totalCbm)).toBe('0.197');
    });

    it('calculates sawn timber (length 10 ft, width 6 in, thickness 2 in, qty 4) as 3.33 CFT', () => {
      const res = calculateVolume({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 10,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 4,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.unitCft).toBeCloseTo(120 / 144, 12);
      expect(res.value.totalCft).toBeCloseTo(480 / 144, 12);
      expect(formatCft(res.value.totalCft)).toBe('3.33');
    });
  });

  describe('feet+inches and metric inputs', () => {
    it('handles round log entered as feet+inches (3 ft 4 in girth, 10 ft 6 in length)', () => {
      const girthIn = feetInchesToInches(3, 4); // 40 in
      const lengthFt = feetInchesToFeet(10, 6); // 10.5 ft
      const result = calculateRoundLog(girthIn, lengthFt, 2, 1200);

      expect(result.unitCft).toBeCloseTo((40 * 40 * 10.5) / 2304, 12);
      expect(result.totalCft).toBeCloseTo(((40 * 40 * 10.5) / 2304) * 2, 12);
      expect(formatCft(result.totalCft)).toBe('14.58');
      expect(formatCurrency(result.amount)).toBe('17500.00');
    });

    it('handles metric inputs converted to canonical imperial dimensions', () => {
      const lengthFt = metersCmToFeet(3, 4.8); // 10 ft
      const girthIn = metersCmToInches(1, 1.6); // 40 in
      const res = calculateVolume({
        calcType: 'round_log',
        unitSystem: 'metric',
        lengthFt,
        girthIn,
        quantity: 1,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(formatCft(res.value.totalCft)).toBe('6.94');
      expect(formatCbm(res.value.totalCbm)).toBe('0.197');
    });
  });

  describe('standing tree taper factor', () => {
    it('applies default taper 1.0 and adjustable tapers 0.85 and 0.70', () => {
      const full = calculateStandingTree(40, 10);
      const mid = calculateStandingTree(40, 10, 0.85, 2, 1000);
      const min = calculateStandingTree(40, 10, 0.7, 1, 0);

      expect(full.unitCft).toBeCloseTo(16000 / 2304, 12);
      expect(mid.unitCft).toBeCloseTo((16000 / 2304) * 0.85, 12);
      expect(mid.totalCft).toBeCloseTo((16000 / 2304) * 0.85 * 2, 12);
      expect(mid.amount).toBeCloseTo(mid.totalCft * 1000, 10);
      expect(min.unitCft).toBeCloseTo((16000 / 2304) * 0.7, 12);
    });

    it('rejects out-of-range taper factor via calculateVolume', () => {
      const invalid = calculateVolume({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        girthIn: 40,
        lengthFt: 10,
        taperFactor: 0.65,
        quantity: 1,
      });
      expect(invalid.ok).toBe(false);
    });
  });

  describe('sawn timber direct pricing', () => {
    it('computes exact unit, total, CBM, and amount', () => {
      const res = calculateSawnTimber(12, 8, 3, 5, 1500);
      expect(res.unitCft).toBe(2);
      expect(res.totalCft).toBe(10);
      expect(res.amount).toBe(15000);
      expect(formatCbm(res.totalCbm)).toBe('0.283');
    });
  });

  describe('aggregateLotTotals', () => {
    it('sums unrounded IEEE 754 floats without premature rounding drift', () => {
      // Three identical 0.833333... CFT planks sum to exactly 2.50 CFT
      // (rounding each row to 0.83 first would erroneously produce 2.49 CFT).
      const plank = calculateSawnTimber(10, 6, 2, 1, 100);
      const totals = aggregateLotTotals([
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
      ]);

      expect(totals.totalPieces).toBe(3);
      expect(totals.totalCft).toBeCloseTo(2.5, 12);
      expect(formatCft(totals.totalCft)).toBe('2.50');
      expect(formatCurrency(totals.totalAmount)).toBe('250.00');
      expect(formatCbm(totals.totalCbm)).toBe('0.071');
    });

    it('returns zeros for an empty lot', () => {
      expect(aggregateLotTotals([])).toEqual({
        totalPieces: 0,
        totalCft: 0,
        totalCbm: 0,
        totalAmount: 0,
      });
    });
  });
});
