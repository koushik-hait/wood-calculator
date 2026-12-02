import type { WoodSpecies } from '../../db';
import {
  type CalcType,
  feetToMeters,
  inchesToCm,
  roundDecimal,
  type UnitSystem,
} from '../../domain/math';
import {
  createEmptyMeasurementDraft,
  evaluateMeasurementForm,
  type MeasurementFormDraft,
  type MeasurementFormEvaluation,
  type MeasurementFormField,
} from '../calculator/calculatorForm';

export interface VoiceWireItem {
  calc_type: CalcType;
  wood_species: string;
  unit_system: UnitSystem;
  length_ft: number | null;
  length_in: number | null;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor?: number | null;
  quantity: number | null;
  confidence: number;
}

export interface VoiceParseResponse {
  transcript_bn: string;
  translation_en: string;
  items: VoiceWireItem[];
  missing_fields: string[];
  error: string | null;
}

export interface VoiceParsedItemDraft {
  id: string;
  draft: MeasurementFormDraft;
  confidence: number;
  uncertainFields: MeasurementFormField[];
  needsReview: boolean;
  reviewedByUser: boolean;
  evaluation: MeasurementFormEvaluation;
}

export interface VoiceNormalizedSession {
  transcriptBn: string;
  translationEn: string;
  items: VoiceParsedItemDraft[];
  unintelligible: boolean;
  error: string | null;
}

const SPECIES_ALIASES: Record<string, string[]> = {
  segun: ['segun', 'teak', 'সেগুন'],
  mahogany: ['mahogany', 'মেহগনি', 'মেহাগনি'],
  sal: ['sal', 'শাল'],
  gamhar: ['gamhar', 'gamar', 'গামার'],
  mango: ['mango', 'aam', 'আম'],
  acacia: ['acacia', 'akashi', 'babla', 'আকাশমণি', 'আকাশি', 'বাবলা'],
};

function matchesSpeciesCandidate(
  query: string,
  queryTokens: string[],
  candidate: string,
): boolean {
  if (!candidate) return false;
  if (candidate.length <= 3) {
    return queryTokens.includes(candidate);
  }
  return query.includes(candidate);
}

/** Matches a spoken Bengali/English wood species string against the local species catalog. */
export function matchWoodSpecies(
  spokenSpecies: string | null | undefined,
  speciesList: ReadonlyArray<WoodSpecies>,
): WoodSpecies | null {
  if (!spokenSpecies) return null;
  const query = spokenSpecies.trim().toLowerCase();
  if (!query || query === 'unknown') return null;

  for (const species of speciesList) {
    if (species.nameEn.toLowerCase() === query || species.nameBn.toLowerCase() === query) {
      return species;
    }
  }

  const queryTokens = query.split(/[\s,;|./!?()'"-]+/).filter(Boolean);

  for (const species of speciesList) {
    const enLower = species.nameEn.toLowerCase();
    const bnLower = species.nameBn.toLowerCase();
    const aliases = SPECIES_ALIASES[enLower] ?? [];
    if (
      aliases.some((alias) => matchesSpeciesCandidate(query, queryTokens, alias)) ||
      matchesSpeciesCandidate(query, queryTokens, enLower) ||
      matchesSpeciesCandidate(query, queryTokens, bnLower)
    ) {
      return species;
    }
  }

  return null;
}

export const MODE_EXCLUDED_FIELDS: Record<CalcType, ReadonlySet<MeasurementFormField>> = {
  round_log: new Set<MeasurementFormField>(['widthInput', 'thicknessInput', 'taperFactor']),
  sawn_timber: new Set<MeasurementFormField>(['girthMajor', 'girthMinor', 'taperFactor']),
  standing_tree: new Set<MeasurementFormField>(['widthInput', 'thicknessInput']),
};

const MISSING_FIELD_MAP: Record<string, MeasurementFormField[]> = {
  length_ft: ['lengthMajor'],
  length_in: ['lengthMinor'],
  girth_in: ['girthMinor'],
  width_in: ['widthInput'],
  thickness_in: ['thicknessInput'],
  taper_factor: ['taperFactor'],
  quantity: ['quantity'],
};

function mapMissingFields(missingFields: string[]): MeasurementFormField[] {
  const result = new Set<MeasurementFormField>();
  for (const raw of missingFields) {
    const mapped = MISSING_FIELD_MAP[raw];
    if (mapped) {
      for (const field of mapped) {
        result.add(field);
      }
    }
  }
  return Array.from(result);
}

function wireItemToFormDraft(
  wire: VoiceWireItem,
  speciesList: ReadonlyArray<WoodSpecies>,
  fallbackUnitSystem: UnitSystem,
): MeasurementFormDraft {
  const unitSystem: UnitSystem =
    wire.unit_system === 'metric' || wire.unit_system === 'imperial'
      ? wire.unit_system
      : fallbackUnitSystem;
  const matchedSpecies = matchWoodSpecies(wire.wood_species, speciesList);

  const totalLengthFt =
    wire.length_ft !== null && Number.isFinite(wire.length_ft)
      ? wire.length_ft + (wire.length_in && Number.isFinite(wire.length_in) ? wire.length_in / 12 : 0)
      : null;

  let lengthMajor = '';
  let lengthMinor = '';
  if (totalLengthFt !== null) {
    if (unitSystem === 'metric') {
      lengthMajor = String(roundDecimal(feetToMeters(totalLengthFt), 2));
    } else if (wire.length_in && Number.isFinite(wire.length_in) && wire.length_in > 0 && wire.length_ft !== null) {
      lengthMajor = String(Math.trunc(wire.length_ft));
      lengthMinor = String(roundDecimal(wire.length_in, 2));
    } else {
      lengthMajor = String(roundDecimal(totalLengthFt, 2));
    }
  }

  const formatCrossSection = (inches: number | null): string => {
    if (inches === null || !Number.isFinite(inches)) return '';
    return unitSystem === 'metric'
      ? String(roundDecimal(inchesToCm(inches), 1))
      : String(roundDecimal(inches, 2));
  };

  return createEmptyMeasurementDraft(wire.calc_type, unitSystem, {
    lengthMajor,
    lengthMinor,
    girthMajor: '',
    girthMinor: formatCrossSection(wire.girth_in),
    widthInput: formatCrossSection(wire.width_in),
    thicknessInput: formatCrossSection(wire.thickness_in),
    taperFactor:
      wire.calc_type === 'standing_tree' &&
      wire.taper_factor !== null &&
      wire.taper_factor !== undefined &&
      Number.isFinite(wire.taper_factor)
        ? wire.taper_factor.toFixed(2)
        : '1.00',
    quantity: wire.quantity && wire.quantity > 0 ? String(Math.round(wire.quantity)) : '1',
    ratePerCft:
      matchedSpecies && matchedSpecies.defaultRatePerCft > 0
        ? String(matchedSpecies.defaultRatePerCft)
        : '',
    woodSpeciesId: matchedSpecies?.id ?? null,
  });
}

/** Evaluates a voice-derived draft using the shared calculator form validator and computes review status. */
export function evaluateVoiceItemDraft(
  base: Pick<VoiceParsedItemDraft, 'id' | 'draft' | 'confidence' | 'uncertainFields' | 'reviewedByUser'>,
  transcriptBn: string,
): VoiceParsedItemDraft {
  const evaluation = evaluateMeasurementForm(base.draft, {
    inputSource: 'voice',
    rawTranscript: transcriptBn,
  });

  const errorFields = evaluation.valid
    ? []
    : (Object.keys(evaluation.fieldErrors) as MeasurementFormField[]);
  const combinedUncertain = Array.from(new Set([...base.uncertainFields, ...errorFields]));

  const needsReview =
    !evaluation.valid ||
    (!base.reviewedByUser && (base.confidence < 0.75 || combinedUncertain.length > 0));

  return {
    ...base,
    uncertainFields: combinedUncertain,
    needsReview,
    evaluation,
  };
}

/** Normalizes a voice extraction response into validated, form-backed item drafts. */
export function normalizeVoiceResponse(
  response: VoiceParseResponse,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem,
): VoiceNormalizedSession {
  const transcriptBn = response.transcript_bn.trim();
  const translationEn = response.translation_en.trim();

  const items: VoiceParsedItemDraft[] = response.items.map((wire, index) => {
    const draft = wireItemToFormDraft(wire, speciesList, defaultUnitSystem);
    const excluded = MODE_EXCLUDED_FIELDS[wire.calc_type];
    const uncertainFromMissing = mapMissingFields(response.missing_fields).filter(
      (field) => !excluded.has(field),
    );
    if (wire.confidence < 0.75 && uncertainFromMissing.length === 0) {
      uncertainFromMissing.push('lengthMajor');
    }
    return evaluateVoiceItemDraft(
      {
        id: `voice-item-${index + 1}`,
        draft,
        confidence: wire.confidence,
        uncertainFields: uncertainFromMissing,
        reviewedByUser: false,
      },
      transcriptBn,
    );
  });

  const unintelligible =
    items.length === 0 || items.every((item) => item.confidence < 0.5);

  return {
    transcriptBn,
    translationEn,
    items,
    unintelligible,
    error: response.error,
  };
}
