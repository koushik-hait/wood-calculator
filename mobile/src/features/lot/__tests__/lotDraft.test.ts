import {
  applyRateToAllDraftItems,
  buildDefaultLotTitle,
  createDraftClientId,
  EMPTY_LOT_DRAFT,
  parseLotDraft,
  serializeLotDraft,
} from '../lotDraft';

describe('features/lot/lotDraft', () => {
  it('generates unique non-empty draft client IDs', () => {
    const first = createDraftClientId();
    const second = createDraftClientId();
    expect(first).toMatch(/^draft-\d+-\d+$/);
    expect(second).toMatch(/^draft-\d+-\d+$/);
    expect(first).not.toBe(second);
  });

  it('serializes and parses a valid active lot draft cleanly', () => {
    const draft = {
      title: 'Morning Lot',
      customerName: 'Karim',
      notes: 'Cash',
      items: [
        {
          clientId: 'item-1',
          input: {
            calcType: 'round_log' as const,
            unitSystem: 'imperial' as const,
            lengthFt: 10,
            girthIn: 40,
            widthIn: null,
            thicknessIn: null,
            taperFactor: 1,
            quantity: 1,
            ratePerCft: 1000,
            inputSource: 'manual' as const,
            woodSpeciesId: 1,
            rawTranscript: null,
          },
          volumeCft: 16000 / 2304,
          amount: (16000 / 2304) * 1000,
        },
      ],
    };

    const json = serializeLotDraft(draft);
    expect(parseLotDraft(json)).toEqual(draft);
  });

  it('normalizes optional LotItemInput fields when parsing persisted drafts', () => {
    const raw = JSON.stringify({
      title: 'Minimal',
      customerName: '',
      notes: '',
      items: [
        {
          clientId: 'item-min',
          input: {
            calcType: 'round_log',
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            inputSource: 'manual',
          },
          volumeCft: 1,
          amount: 0,
        },
      ],
    });

    const parsed = parseLotDraft(raw);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?.input).toEqual({
      calcType: 'round_log',
      woodSpeciesId: null,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      widthIn: null,
      thicknessIn: null,
      taperFactor: 1,
      quantity: 1,
      ratePerCft: 0,
      inputSource: 'manual',
      rawTranscript: null,
    });
    expect(parsed.items[0]?.volumeCft).toBeCloseTo(16000 / 2304, 10);
  });

  it('recovers safely to EMPTY_LOT_DRAFT on null, malformed JSON, or invalid shapes', () => {
    expect(parseLotDraft(null)).toEqual(EMPTY_LOT_DRAFT);
    expect(parseLotDraft('{not-valid-json')).toEqual(EMPTY_LOT_DRAFT);
    expect(parseLotDraft(JSON.stringify({ title: 123, items: 'bad' }))).toEqual(EMPTY_LOT_DRAFT);
    expect(
      parseLotDraft(
        JSON.stringify({
          title: 'Partial',
          customerName: '',
          notes: '',
          items: [{ clientId: 'bad', input: null, volumeCft: -1, amount: 0 }],
        }),
      ),
    ).toEqual({ title: 'Partial', customerName: '', notes: '', items: [] });
  });

  it('applies a rate per CFT to all draft items using full-precision volumeCft', () => {
    const volumeCft = 16000 / 2304;
    const updated = applyRateToAllDraftItems(
      [
        {
          clientId: 'a',
          input: {
            calcType: 'round_log',
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            ratePerCft: 0,
            inputSource: 'manual',
          },
          volumeCft,
          amount: 0,
        },
      ],
      1200,
    );

    expect(updated[0]?.input.ratePerCft).toBe(1200);
    expect(updated[0]?.amount).toBeCloseTo(volumeCft * 1200, 10);
    expect(() => applyRateToAllDraftItems(updated, -10)).toThrow();
  });

  it('builds a dated default lot title', () => {
    expect(buildDefaultLotTitle('Lot', new Date('2026-11-28T06:00:00.000Z'))).toBe(
      'Lot · 2026-11-28',
    );
    expect(buildDefaultLotTitle('লট', new Date('2026-11-28T06:00:00.000Z'))).toBe(
      'লট · 2026-11-28',
    );
  });
});
