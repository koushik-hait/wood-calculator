import type { WoodSpecies } from '../../../db';
import { matchWoodSpecies, normalizeVoiceResponse, type VoiceParseResponse } from '../voiceContract';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1800, isFavorite: true },
  { id: 2, nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 950, isFavorite: false },
  { id: 3, nameEn: 'Mango', nameBn: 'আম', defaultRatePerCft: 700, isFavorite: false },
];

describe('normalizeVoiceResponse', () => {
  it('computes exact Hoppus CFT locally (40 in x 10 ft x 2 pcs) and unlocks confident valid items', () => {
    const response: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস',
      translation_en: 'Round wood, length 10 feet, girth 40 inches, 2 pieces',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'সেগুন',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 2,
          confidence: 0.96,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(response, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(false);
    expect(session.items).toHaveLength(1);
    const item = session.items[0]!;
    expect(item.needsReview).toBe(false);
    expect(item.draft.woodSpeciesId).toBe(1);
    expect(item.draft.ratePerCft).toBe('1800');
    expect(item.evaluation.valid).toBe(true);
    if (item.evaluation.valid) {
      expect(item.evaluation.result.unitCft).toBeCloseTo(6.9444, 3);
      expect(item.evaluation.result.totalCft).toBeCloseTo(13.8888, 3);
      expect(item.evaluation.lotItemInput.inputSource).toBe('voice');
      expect(item.evaluation.lotItemInput.rawTranscript).toBe(response.transcript_bn);
    }
  });

  it('flags confidence < 0.75 or missing_fields with needsReview and highlights uncertain fields', () => {
    const response: VoiceParseResponse = {
      transcript_bn: 'চিরাই কাঠ দশ ফুট',
      translation_en: 'Sawn timber 10 feet',
      items: [
        {
          calc_type: 'sawn_timber',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: null,
          width_in: 6,
          thickness_in: 2,
          taper_factor: null,
          quantity: 1,
          confidence: 0.68,
        },
      ],
      missing_fields: ['width_in'],
      error: null,
    };

    const session = normalizeVoiceResponse(response, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(false);
    expect(session.items[0]!.needsReview).toBe(true);
    expect(session.items[0]!.uncertainFields).toContain('widthInput');
  });

  it('marks unintelligible when items is empty or every item has confidence < 0.50', () => {
    const lowConf: VoiceParseResponse = {
      transcript_bn: 'হ্যালো করাতকল',
      translation_en: 'Hello sawmill',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 1,
          confidence: 0.42,
        },
      ],
      missing_fields: ['girth_in'],
      error: null,
    };

    const session = normalizeVoiceResponse(lowConf, MOCK_SPECIES, 'imperial');
    expect(session.unintelligible).toBe(true);
    expect(session.transcriptBn).toBe('হ্যালো করাতকল');
  });

  it('flags out-of-bounds dimensions from voice output via evaluateMeasurementForm', () => {
    const outOfRange: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ লম্বা ৫০০ ফুট বেড় চল্লিশ ইঞ্চি',
      translation_en: 'Round wood length 500 ft girth 40 in',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'unknown',
          unit_system: 'imperial',
          length_ft: 500,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 1,
          confidence: 0.91,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(outOfRange, MOCK_SPECIES, 'imperial');
    expect(session.items[0]!.evaluation.valid).toBe(false);
    expect(session.items[0]!.needsReview).toBe(true);
    expect(session.items[0]!.uncertainFields).toContain('lengthMajor');
  });

  it('preserves explicit imperial unit_system even when defaultUnitSystem is metric', () => {
    const response: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ লম্বা ১০ ফুট বেড় ৪০ ইঞ্চি',
      translation_en: 'Round wood length 10 ft girth 40 in',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'সেগুন',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: 1.0,
          quantity: 1,
          confidence: 0.95,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(response, MOCK_SPECIES, 'metric');
    expect(session.items[0]!.draft.unitSystem).toBe('imperial');
    expect(session.items[0]!.draft.lengthMajor).toBe('10');
    expect(session.items[0]!.draft.girthMinor).toBe('40');
  });

  it('requires token boundaries for short species aliases so আমার does not false-match আম', () => {
    expect(matchWoodSpecies('আমার', MOCK_SPECIES)).toBeNull();
    expect(matchWoodSpecies('আমার কাঠ', MOCK_SPECIES)).toBeNull();
    expect(matchWoodSpecies('আম', MOCK_SPECIES)?.nameEn).toBe('Mango');
    expect(matchWoodSpecies('আম কাঠ', MOCK_SPECIES)?.nameEn).toBe('Mango');
  });

  it('scopes missing_fields by calcType so round_log is not flagged with sawn_timber widthInput', () => {
    const multi: VoiceParseResponse = {
      transcript_bn: 'গোল কাঠ ১০ ফুট বেড় ৪০ ইঞ্চি এবং চিরাই কাঠ ৮ ফুট',
      translation_en: 'Round log 10 ft girth 40 in and sawn timber 8 ft',
      items: [
        {
          calc_type: 'round_log',
          wood_species: 'Segun',
          unit_system: 'imperial',
          length_ft: 10,
          length_in: 0,
          girth_in: 40,
          width_in: null,
          thickness_in: null,
          taper_factor: null,
          quantity: 1,
          confidence: 0.92,
        },
        {
          calc_type: 'sawn_timber',
          wood_species: 'Segun',
          unit_system: 'imperial',
          length_ft: 8,
          length_in: 0,
          girth_in: null,
          width_in: 6,
          thickness_in: 2,
          taper_factor: null,
          quantity: 1,
          confidence: 0.9,
        },
      ],
      missing_fields: ['width_in'],
      error: null,
    };

    const session = normalizeVoiceResponse(multi, MOCK_SPECIES, 'imperial');
    expect(session.items[0]!.needsReview).toBe(false);
    expect(session.items[0]!.uncertainFields).not.toContain('widthInput');
    expect(session.items[1]!.needsReview).toBe(true);
    expect(session.items[1]!.uncertainFields).toContain('widthInput');
  });

  it('preserves numeric taper_factor === 0 so evaluateMeasurementForm flags it out of bounds', () => {
    const zeroTaper: VoiceParseResponse = {
      transcript_bn: 'দাঁড়ানো গাছ ১৫ ফুট বেড় ৪৮ ইঞ্চি',
      translation_en: 'Standing tree 15 ft girth 48 in',
      items: [
        {
          calc_type: 'standing_tree',
          wood_species: 'Segun',
          unit_system: 'imperial',
          length_ft: 15,
          length_in: 0,
          girth_in: 48,
          width_in: null,
          thickness_in: null,
          taper_factor: 0,
          quantity: 1,
          confidence: 0.9,
        },
      ],
      missing_fields: [],
      error: null,
    };

    const session = normalizeVoiceResponse(zeroTaper, MOCK_SPECIES, 'imperial');
    const item = session.items[0]!;
    expect(item.draft.taperFactor).toBe('0.00');
    expect(item.evaluation.valid).toBe(false);
    expect(item.needsReview).toBe(true);
    expect(item.uncertainFields).toContain('taperFactor');
  });
});
