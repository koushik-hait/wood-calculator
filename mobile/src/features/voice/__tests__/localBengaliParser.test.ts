import type { WoodSpecies } from '../../../db';
import { parseBengaliTranscript } from '../localBengaliParser';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
  { id: 2, nameEn: 'Sal', nameBn: 'শাল', defaultRatePerCft: 1200, isFavorite: false },
];

describe('parseBengaliTranscript', () => {
  it('parses the canonical Bengali round log phrase with spoken words', () => {
    const res = parseBengaliTranscript(
      'গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'round_log',
      unit_system: 'imperial',
      length_ft: 10,
      length_in: 0,
      girth_in: 40,
      quantity: 2,
    });
    expect(res.items[0]!.confidence).toBeGreaterThanOrEqual(0.75);
  });

  it('parses Bengali numerals, fractions (সাড়ে), and species name for sawn timber', () => {
    const res = parseBengaliTranscript(
      'সেগুন চিরাই লম্বা সাড়ে দশ ফুট চওড়া ৬ ইঞ্চি পুরু ২ ইঞ্চি ৪ পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'sawn_timber',
      wood_species: 'Segun',
      length_ft: 10,
      length_in: 6,
      width_in: 6,
      thickness_in: 2,
      quantity: 4,
    });
  });

  it('parses mixed Benglish standing tree phrase', () => {
    const res = parseBengaliTranscript(
      'শাল গাছ height 15 ft girth 48 inch 1 piece',
      MOCK_SPECIES,
      'imperial',
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      calc_type: 'standing_tree',
      wood_species: 'Sal',
      length_ft: 15,
      girth_in: 48,
      quantity: 1,
    });
  });

  it('converts metric speech into canonical imperial dims with unit_system=metric', () => {
    const res = parseBengaliTranscript(
      'গোল কাঠ লম্বা 3 মিটার বেড় 100 সেমি 1 পিস',
      MOCK_SPECIES,
      'metric',
    );
    expect(res.items[0]!.unit_system).toBe('metric');
    expect(res.items[0]!.length_ft).toBeCloseTo(3 / 0.3048, 2);
    expect(res.items[0]!.girth_in).toBeCloseTo(100 / 2.54, 2);
  });

  it('splits multi-item utterances with এবং and handles unintelligible speech gracefully', () => {
    const multi = parseBengaliTranscript(
      'গোল কাঠ লম্বা ১০ ফুট বেড় ৪০ ইঞ্চি ২ পিস এবং চিরাই কাঠ লম্বা ৮ ফুট চওড়া ৫ ইঞ্চি পুরু ২ ইঞ্চি ৩ পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(multi.items).toHaveLength(2);
    expect(multi.items[0]!.calc_type).toBe('round_log');
    expect(multi.items[1]!.calc_type).toBe('sawn_timber');

    const empty = parseBengaliTranscript('হ্যালো কেমন আছেন', MOCK_SPECIES, 'imperial');
    expect(empty.items.length === 0 || empty.items[0]!.confidence < 0.5).toBe(true);
  });

  it('converts length in centimeters (সেমি) and inches (ইঞ্চি) and detects attached metric units (100cm)', () => {
    const cmLength = parseBengaliTranscript(
      'গোল কাঠ লম্বা 250 সেমি বেড় 100cm 1 পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(cmLength.items).toHaveLength(1);
    expect(cmLength.items[0]!.unit_system).toBe('metric');
    expect(cmLength.items[0]!.length_ft).toBeCloseTo(2.5 / 0.3048, 3);
    expect(cmLength.items[0]!.length_in).toBe(0);
    expect(cmLength.items[0]!.girth_in).toBeCloseTo(100 / 2.54, 2);

    const inLength = parseBengaliTranscript(
      'গোল কাঠ লম্বা 60 ইঞ্চি বেড় 40 ইঞ্চি 1 পিস',
      MOCK_SPECIES,
      'imperial',
    );
    expect(inLength.items).toHaveLength(1);
    expect(inLength.items[0]!.unit_system).toBe('imperial');
    expect(inLength.items[0]!.length_ft).toBe(5);
    expect(inLength.items[0]!.length_in).toBe(0);
    expect(inLength.items[0]!.girth_in).toBe(40);
  });

  it('extracts compound ft+in and m+cm lengths without dropping minor parts', () => {
    const bnCompound = parseBengaliTranscript(
      'গোল কাঠ লম্বা দশ ফুট ছয় ইঞ্চি বেড় চল্লিশ ইঞ্চি',
      MOCK_SPECIES,
      'imperial',
    );
    expect(bnCompound.items).toHaveLength(1);
    expect(bnCompound.items[0]).toMatchObject({
      calc_type: 'round_log',
      unit_system: 'imperial',
      length_ft: 10,
      length_in: 6,
      girth_in: 40,
    });

    const benglishCompound = parseBengaliTranscript(
      'গোল কাঠ লম্বা 10 ft 6 in বেড় 40 in',
      MOCK_SPECIES,
      'imperial',
    );
    expect(benglishCompound.items).toHaveLength(1);
    expect(benglishCompound.items[0]).toMatchObject({
      calc_type: 'round_log',
      unit_system: 'imperial',
      length_ft: 10,
      length_in: 6,
      girth_in: 40,
    });

    const metricCompound = parseBengaliTranscript(
      'গোল কাঠ লম্বা 2 মিটার 50 সেমি বেড় 100 সেমি',
      MOCK_SPECIES,
      'metric',
    );
    expect(metricCompound.items).toHaveLength(1);
    expect(metricCompound.items[0]!.unit_system).toBe('metric');
    expect(metricCompound.items[0]!.length_ft).toBeCloseTo(2.5 / 0.3048, 4);
    expect(metricCompound.items[0]!.length_in).toBe(0);
    expect(metricCompound.items[0]!.girth_in).toBeCloseTo(100 / 2.54, 2);
  });
});
