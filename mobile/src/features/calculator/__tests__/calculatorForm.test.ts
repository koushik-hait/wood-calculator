import { formatCbm, formatCft } from '../../../domain/math';
import {
  createEmptyMeasurementDraft,
  evaluateMeasurementForm,
  formatItemDimensions,
  lotItemToFormDraft,
  normalizeNumericInput,
} from '../calculatorForm';

describe('features/calculator/calculatorForm', () => {
  it('normalizes Bengali numerals (০-৯) and whitespace to ASCII digits', () => {
    expect(normalizeNumericInput(' ৪০ ')).toBe('40');
    expect(normalizeNumericInput('১০.৫')).toBe('10.5');
    expect(normalizeNumericInput('০১২৩৪৫৬৭৮৯')).toBe('0123456789');
  });

  it('evaluates Round Log imperial input (40 in girth, 10 ft length) accurately', () => {
    const draft = createEmptyMeasurementDraft('round_log', 'imperial', {
      lengthMajor: '১০',
      girthMinor: '৪০',
      quantity: '১',
    });

    const evalRes = evaluateMeasurementForm(draft);
    expect(evalRes.valid).toBe(true);
    if (!evalRes.valid) return;

    expect(formatCft(evalRes.result.totalCft)).toBe('6.94');
    expect(formatCbm(evalRes.result.totalCbm)).toBe('0.197');
    expect(evalRes.lotItemInput.lengthFt).toBe(10);
    expect(evalRes.lotItemInput.girthIn).toBe(40);
    expect(evalRes.lotItemInput.inputSource).toBe('manual');
  });

  it('evaluates Sawn Timber imperial input (10 ft x 6 in x 2 in x 4 pcs) as 3.33 CFT', () => {
    const draft = createEmptyMeasurementDraft('sawn_timber', 'imperial', {
      lengthMajor: '10',
      widthInput: '6',
      thicknessInput: '2',
      quantity: '4',
      ratePerCft: '1000',
    });

    const evalRes = evaluateMeasurementForm(draft);
    expect(evalRes.valid).toBe(true);
    if (!evalRes.valid) return;

    expect(formatCft(evalRes.result.totalCft)).toBe('3.33');
    expect(evalRes.result.amount).toBeCloseTo((480 / 144) * 1000, 8);
  });

  it('evaluates Metric Round Log and Standing Tree with taper factor', () => {
    const metricLog = evaluateMeasurementForm(
      createEmptyMeasurementDraft('round_log', 'metric', {
        lengthMajor: '3',
        lengthMinor: '4.8',
        girthMajor: '1',
        girthMinor: '1.6',
        quantity: '1',
      }),
    );
    expect(metricLog.valid).toBe(true);
    if (metricLog.valid) {
      expect(formatCft(metricLog.result.totalCft)).toBe('6.94');
    }

    const standing = evaluateMeasurementForm(
      createEmptyMeasurementDraft('standing_tree', 'imperial', {
        lengthMajor: '10',
        girthMinor: '40',
        taperFactor: '0.85',
        quantity: '1',
      }),
    );
    expect(standing.valid).toBe(true);
    if (standing.valid) {
      expect(standing.result.unitCft).toBeCloseTo((16000 / 2304) * 0.85, 10);
      expect(standing.lotItemInput.taperFactor).toBe(0.85);
    }
  });

  it('maps empty, malformed, negative, and out-of-range fields to form error keys', () => {
    const empty = evaluateMeasurementForm(createEmptyMeasurementDraft('round_log', 'imperial'));
    expect(empty.valid).toBe(false);
    if (!empty.valid) {
      expect(empty.fieldErrors.lengthMajor?.key).toBe('calc.errors.required');
      expect(empty.fieldErrors.girthMinor?.key).toBe('calc.errors.required');
    }

    const bad = evaluateMeasurementForm(
      createEmptyMeasurementDraft('standing_tree', 'imperial', {
        lengthMajor: '12..3',
        girthMinor: '-5',
        taperFactor: '0.5',
        quantity: '1.5',
        ratePerCft: '-10',
      }),
    );
    expect(bad.valid).toBe(false);
    if (!bad.valid) {
      expect(bad.fieldErrors.lengthMajor?.key).toBe('calc.errors.notFinite');
      expect(bad.fieldErrors.girthMinor?.key).toBe('calc.errors.negative');
      expect(bad.fieldErrors.taperFactor?.key).toBe('calc.errors.outOfRange');
      expect(bad.fieldErrors.quantity?.key).toBe('calc.errors.notInteger');
      expect(bad.fieldErrors.ratePerCft?.key).toBe('calc.errors.negative');
    }
  });

  it('round-trips LotItemInput to form draft in imperial and metric while preserving voice metadata', () => {
    const original = {
      calcType: 'standing_tree' as const,
      unitSystem: 'metric' as const,
      lengthFt: 10,
      girthIn: 40,
      taperFactor: 0.85,
      quantity: 2,
      ratePerCft: 900,
      woodSpeciesId: 3,
      inputSource: 'voice' as const,
      rawTranscript: 'গাছ লম্বা ১০ ফুট',
    };

    const draft = lotItemToFormDraft(original);
    expect(draft.calcType).toBe('standing_tree');
    expect(draft.unitSystem).toBe('metric');
    expect(draft.taperFactor).toBe('0.85');
    expect(draft.woodSpeciesId).toBe(3);

    const reEvaluated = evaluateMeasurementForm(draft, {
      inputSource: original.inputSource,
      rawTranscript: original.rawTranscript,
    });
    expect(reEvaluated.valid).toBe(true);
    if (reEvaluated.valid) {
      expect(reEvaluated.lotItemInput.lengthFt).toBeCloseTo(10, 2);
      expect(reEvaluated.lotItemInput.girthIn).toBeCloseTo(40, 2);
      expect(reEvaluated.lotItemInput.inputSource).toBe('voice');
      expect(reEvaluated.lotItemInput.rawTranscript).toBe('গাছ লম্বা ১০ ফুট');
    }
  });

  it('formats readable dimensions for imperial and metric items', () => {
    const labels = { ft: 'ft', in: 'in', m: 'm', cm: 'cm', taperPrefix: 'Taper' };
    expect(
      formatItemDimensions(
        { calcType: 'round_log', unitSystem: 'imperial', lengthFt: 10, girthIn: 40 },
        labels,
      ),
    ).toBe('10 ft × 40 in');

    expect(
      formatItemDimensions(
        {
          calcType: 'sawn_timber',
          unitSystem: 'imperial',
          lengthFt: 10,
          widthIn: 6,
          thicknessIn: 2,
        },
        labels,
      ),
    ).toBe('10 ft × 6 in × 2 in');

    expect(
      formatItemDimensions(
        {
          calcType: 'standing_tree',
          unitSystem: 'metric',
          lengthFt: 10,
          girthIn: 40,
          taperFactor: 0.85,
        },
        labels,
      ),
    ).toBe('3.05 m × 101.6 cm (Taper 0.85)');
  });

  it('round-trips minimum-bound metric round_log and sawn_timber items cleanly inside CALC_BOUNDS', () => {
    const minRoundLog = {
      calcType: 'round_log' as const,
      unitSystem: 'metric' as const,
      lengthFt: 0.5,
      girthIn: 3,
      quantity: 1,
      ratePerCft: 0,
      inputSource: 'manual' as const,
    };

    const roundLogDraft = lotItemToFormDraft(minRoundLog);
    expect(roundLogDraft.lengthMajor).toBe('0.1524');
    expect(roundLogDraft.girthMinor).toBe('7.62');
    const roundLogEval = evaluateMeasurementForm(roundLogDraft);
    expect(roundLogEval.valid).toBe(true);

    const minSawnTimber = {
      calcType: 'sawn_timber' as const,
      unitSystem: 'metric' as const,
      lengthFt: 0.5,
      widthIn: 0.25,
      thicknessIn: 0.25,
      quantity: 1,
      ratePerCft: 0,
      inputSource: 'manual' as const,
    };

    const sawnDraft = lotItemToFormDraft(minSawnTimber);
    expect(sawnDraft.lengthMajor).toBe('0.1524');
    expect(sawnDraft.widthInput).toBe('0.635');
    expect(sawnDraft.thicknessInput).toBe('0.635');
    const sawnEval = evaluateMeasurementForm(sawnDraft);
    expect(sawnEval.valid).toBe(true);
  });
});
