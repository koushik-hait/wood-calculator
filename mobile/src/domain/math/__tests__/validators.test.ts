import {
  validateCalcInput,
  validateImperialComponents,
  validateMetricComponents,
} from '../validators';

describe('math/validators', () => {
  describe('validateCalcInput - valid cases', () => {
    it('normalizes valid round_log input with default ratePerCft = 0', () => {
      const result = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 2,
      });

      expect(result).toEqual({
        ok: true,
        value: {
          calcType: 'round_log',
          unitSystem: 'imperial',
          lengthFt: 10,
          girthIn: 40,
          quantity: 2,
          ratePerCft: 0,
        },
      });
    });

    it('normalizes valid sawn_timber input at exact min/max boundaries', () => {
      const minResult = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'metric',
        lengthFt: 0.5,
        widthIn: 0.25,
        thicknessIn: 0.25,
        quantity: 1,
        ratePerCft: 0,
      });
      expect(minResult.ok).toBe(true);

      const maxResult = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 100,
        widthIn: 60,
        thicknessIn: 60,
        quantity: 9999,
        ratePerCft: 2500.75,
      });
      expect(maxResult.ok).toBe(true);
    });

    it('defaults standing_tree taperFactor to 1.0 when omitted and accepts 0.70..1.00', () => {
      const defaultRes = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 20,
        girthIn: 48,
        quantity: 1,
      });
      expect(defaultRes).toEqual({
        ok: true,
        value: {
          calcType: 'standing_tree',
          unitSystem: 'imperial',
          lengthFt: 20,
          girthIn: 48,
          taperFactor: 1.0,
          quantity: 1,
          ratePerCft: 0,
        },
      });

      const minTaper = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 20,
        girthIn: 48,
        taperFactor: 0.7,
        quantity: 1,
      });
      expect(minTaper.ok).toBe(true);
    });
  });

  describe('validateCalcInput - invalid cases', () => {
    it('rejects non-object input and invalid calcType / unitSystem', () => {
      expect(validateCalcInput(null).ok).toBe(false);
      const badType = validateCalcInput({
        calcType: 'plywood',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
      });
      expect(badType.ok).toBe(false);
      if (!badType.ok) {
        expect(badType.errors).toContainEqual({
          field: 'calcType',
          code: 'INVALID_CALC_TYPE',
        });
      }

      const badUnit = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'cubits',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
      });
      expect(badUnit.ok).toBe(false);
      if (!badUnit.ok) {
        expect(badUnit.errors).toContainEqual({
          field: 'unitSystem',
          code: 'INVALID_UNIT_SYSTEM',
        });
      }
    });

    it('rejects zero, negative, NaN, and Infinity dimensions', () => {
      const zeroAndNeg = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 0,
        girthIn: -5,
        quantity: 1,
      });
      expect(zeroAndNeg.ok).toBe(false);
      if (!zeroAndNeg.ok) {
        expect(zeroAndNeg.errors).toContainEqual({ field: 'lengthFt', code: 'NOT_POSITIVE' });
        expect(zeroAndNeg.errors).toContainEqual({ field: 'girthIn', code: 'NOT_POSITIVE' });
      }

      const nonFinite = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: Number.NaN,
        widthIn: Number.POSITIVE_INFINITY,
        thicknessIn: 2,
        quantity: 1,
      });
      expect(nonFinite.ok).toBe(false);
      if (!nonFinite.ok) {
        expect(nonFinite.errors).toContainEqual({ field: 'lengthFt', code: 'NOT_FINITE' });
        expect(nonFinite.errors).toContainEqual({ field: 'widthIn', code: 'NOT_FINITE' });
      }
    });

    it('enforces realistic TRD bounds for all dimensions, taperFactor, quantity, and ratePerCft', () => {
      const outOfBoundsLog = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 0.49,
        girthIn: 300.1,
        taperFactor: 0.69,
        quantity: 10000,
        ratePerCft: -1,
      });
      expect(outOfBoundsLog.ok).toBe(false);
      if (!outOfBoundsLog.ok) {
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'lengthFt',
          code: 'OUT_OF_RANGE',
          min: 0.5,
          max: 100,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'girthIn',
          code: 'OUT_OF_RANGE',
          min: 3,
          max: 300,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'taperFactor',
          code: 'OUT_OF_RANGE',
          min: 0.7,
          max: 1.0,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'quantity',
          code: 'OUT_OF_RANGE',
          min: 1,
          max: 9999,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'ratePerCft',
          code: 'NEGATIVE',
          min: 0,
        });
      }

      const badQtyAndSawn = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 101,
        widthIn: 0.24,
        thicknessIn: 60.1,
        quantity: 2.5,
      });
      expect(badQtyAndSawn.ok).toBe(false);
      if (!badQtyAndSawn.ok) {
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'lengthFt',
          code: 'OUT_OF_RANGE',
          min: 0.5,
          max: 100,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'widthIn',
          code: 'OUT_OF_RANGE',
          min: 0.25,
          max: 60,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'thicknessIn',
          code: 'OUT_OF_RANGE',
          min: 0.25,
          max: 60,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'quantity',
          code: 'NOT_INTEGER',
        });
      }

      const highTaper = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 15,
        girthIn: 40,
        taperFactor: 1.01,
        quantity: 1,
      });
      expect(highTaper.ok).toBe(false);
    });
  });

  describe('component validators', () => {
    it('rejects negative sub-components in imperial feet+inches', () => {
      const res = validateImperialComponents({ feet: 10, inches: -2 }, 'length');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors).toContainEqual({ field: 'length.inches', code: 'NEGATIVE', min: 0 });
      }
      expect(validateImperialComponents({ feet: 10, inches: 6 }, 'length')).toEqual({
        ok: true,
        value: { feet: 10, inches: 6 },
      });
    });

    it('rejects negative sub-components in metric meters+centimeters', () => {
      const res = validateMetricComponents({ meters: -1, centimeters: 50 }, 'length');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors).toContainEqual({ field: 'length.meters', code: 'NEGATIVE', min: 0 });
      }
      expect(validateMetricComponents({ meters: 3, centimeters: 5 }, 'length')).toEqual({
        ok: true,
        value: { meters: 3, centimeters: 5 },
      });
    });
  });
});
