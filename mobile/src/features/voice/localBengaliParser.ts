import type { WoodSpecies } from '../../db';
import {
  type CalcType,
  CM_PER_INCH,
  METERS_PER_FOOT,
  roundDecimal,
  type UnitSystem,
} from '../../domain/math';
import { normalizeNumericInput } from '../calculator/calculatorForm';
import { matchWoodSpecies, type VoiceParseResponse, type VoiceWireItem } from './voiceContract';

const BENGALI_NUMBER_WORDS: Record<string, number> = {
  এক: 1, একটি: 1, একটা: 1, একট: 1,
  দুই: 2, দু: 2, দুটো: 2, দুটি: 2,
  তিন: 3, তিনটি: 3, তিনটে: 3,
  চার: 4, চারটি: 4, চারটে: 4,
  পাঁচ: 5, পাঁচটি: 5,
  ছয়: 6, ছয়: 6, ছয়টি: 6,
  সাত: 7, আট: 8, নয়: 9, নয়: 9,
  দশ: 10, এগারো: 11, বারো: 12, তেরো: 13, চৌদ্দ: 14, পনেরো: 15, ষোলো: 16, সতেরো: 17, আঠারো: 18, উনিশ: 19,
  বিশ: 20, কুড়ি: 20, পঁচিশ: 25, ত্রিশ: 30, পঁয়ত্রিশ: 35, চল্লিশ: 40, পয়তাল্লিশ: 45,
  পঞ্চাশ: 50, ষাট: 60, সত্তর: 70, আশি: 80, নব্বই: 90, একশ: 100,
  দেড়: 1.5, আড়াই: 2.5,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
};

function normalizeTextWithNumbers(input: string): string {
  let out = normalizeNumericInput(input).toLowerCase();

  // Handle "সাড়ে <word|number>" => N + 0.5
  out = out.replace(/সাড়ে\s+([^\s,;|]+)/g, (_m, tok: string) => {
    const num = BENGALI_NUMBER_WORDS[tok] ?? Number(tok);
    if (Number.isFinite(num)) {
      return String(num + 0.5);
    }
    return tok;
  });

  // Replace standalone number words at token boundaries
  const tokens = out.split(/\s+/);
  const replaced = tokens.map((tok) => {
    const cleaned = tok.replace(/[.,;:|]/g, '');
    const mapped = BENGALI_NUMBER_WORDS[cleaned];
    return mapped !== undefined ? tok.replace(cleaned, String(mapped)) : tok;
  });

  return replaced.join(' ');
}

function detectCalcType(clause: string): { calcType: CalcType; explicit: boolean } {
  if (/গাছ|দাঁড়ানো|standing|tree/.test(clause)) {
    return { calcType: 'standing_tree', explicit: true };
  }
  if (/চিরাই|তক্তা|প্ল্যাঙ্ক|বোর্ড|স'ন|sawn|plank|beam|board/.test(clause)) {
    return { calcType: 'sawn_timber', explicit: true };
  }
  if (/গোল|রাউন্ড|round|log/.test(clause)) {
    return { calcType: 'round_log', explicit: true };
  }
  if (/চওড়া|width|পুরু|মোটা|thickness/.test(clause)) {
    return { calcType: 'sawn_timber', explicit: false };
  }
  return { calcType: 'round_log', explicit: false };
}

function detectSpecies(clause: string, speciesList: ReadonlyArray<WoodSpecies>): string {
  const words = clause.split(/\s+/);
  for (const w of words) {
    const matched = matchWoodSpecies(w, speciesList);
    if (matched) return matched.nameEn;
  }
  const fullMatch = matchWoodSpecies(clause, speciesList);
  return fullMatch ? fullMatch.nameEn : 'unknown';
}

function extractNumberAfterKeyword(
  clause: string,
  keywordsPattern: string,
): { value: number; unit: 'ft' | 'in' | 'm' | 'cm' | 'none'; minorValue?: number } | null {
  const regex = new RegExp(
    `(?:${keywordsPattern})\\s*(?:=|:)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:(ফুট|ফিট|feet|ft)(?![a-z\\u0980-\\u09FF])(?:\\s*(\\d+(?:\\.\\d+)?)\\s*(?:ইঞ্চি|inches|inch|in)(?![a-z\\u0980-\\u09FF]))?|(মিটার|মি|meters?|m)(?![a-z\\u0980-\\u09FF])(?:\\s*(\\d+(?:\\.\\d+)?)\\s*(?:সেন্টিমিটার|সেমি|cm)(?![a-z\\u0980-\\u09FF]))?|(ইঞ্চি|inches|inch|in)(?![a-z\\u0980-\\u09FF])|(সেন্টিমিটার|সেমি|cm)(?![a-z\\u0980-\\u09FF]))?`,
    'i',
  );
  const match = regex.exec(clause);
  if (!match || !match[1]) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;

  if (match[2]) {
    const minorValue = match[3] ? Number(match[3]) : undefined;
    return {
      value,
      unit: 'ft',
      ...(minorValue !== undefined && Number.isFinite(minorValue) ? { minorValue } : {}),
    };
  }
  if (match[4]) {
    const minorValue = match[5] ? Number(match[5]) : undefined;
    return {
      value,
      unit: 'm',
      ...(minorValue !== undefined && Number.isFinite(minorValue) ? { minorValue } : {}),
    };
  }
  if (match[6]) return { value, unit: 'in' };
  if (match[7]) return { value, unit: 'cm' };
  return { value, unit: 'none' };
}

function extractQuantity(clause: string): { quantity: number; found: boolean } {
  const match = /(\d+(?:\.\d+)?)\s*(?:পিস|টা|টি|গাছ|pieces?|pcs?)/i.exec(clause);
  if (match && match[1]) {
    const val = Math.round(Number(match[1]));
    if (Number.isInteger(val) && val > 0) {
      return { quantity: val, found: true };
    }
  }
  return { quantity: 1, found: false };
}

function toInches(
  val: number,
  unit: 'ft' | 'in' | 'm' | 'cm' | 'none',
  isMetricClause: boolean,
  minorVal = 0,
): number {
  if (unit === 'cm' || (unit === 'none' && isMetricClause)) return val / CM_PER_INCH;
  if (unit === 'm') return (val * 100 + minorVal) / CM_PER_INCH;
  if (unit === 'ft') return val * 12 + minorVal;
  return val;
}

function splitLengthImperial(lengthFtDecimal: number): { lengthFt: number; lengthIn: number } {
  const wholeFt = Math.floor(lengthFtDecimal);
  const remIn = roundDecimal((lengthFtDecimal - wholeFt) * 12, 2);
  if (remIn >= 11.99) {
    return { lengthFt: wholeFt + 1, lengthIn: 0 };
  }
  return { lengthFt: wholeFt, lengthIn: remIn };
}

function parseSingleClause(
  clause: string,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem,
): { item: VoiceWireItem | null; missing: string[]; englishSummary: string } {
  const isMetric = /মিটার|সেন্টিমিটার|সেমি|(?:\d|\b)(?:cm|meters?|m)\b/i.test(clause);
  const unitSystem: UnitSystem = isMetric ? 'metric' : defaultUnitSystem;
  const { calcType } = detectCalcType(clause);
  const species = detectSpecies(clause, speciesList);

  const lengthMatch = extractNumberAfterKeyword(clause, 'লম্বা|দৈর্ঘ্য|উচ্চতা|length|height');
  const girthMatch = extractNumberAfterKeyword(clause, 'বেড়|ঘের|girth|circumference');
  const widthMatch = extractNumberAfterKeyword(clause, 'চওড়া|প্রস্থ|width');
  const thicknessMatch = extractNumberAfterKeyword(clause, 'পুরু|মোটা|thickness|thick');
  const { quantity } = extractQuantity(clause);

  const missing: string[] = [];
  let lengthFt: number | null = null;
  let lengthIn: number | null = 0;

  if (lengthMatch) {
    if (lengthMatch.unit === 'cm') {
      lengthFt = lengthMatch.value / 100 / METERS_PER_FOOT;
      lengthIn = 0;
    } else if (lengthMatch.unit === 'in') {
      const split = splitLengthImperial(lengthMatch.value / 12);
      lengthFt = split.lengthFt;
      lengthIn = split.lengthIn;
    } else if (lengthMatch.unit === 'm' || (lengthMatch.unit === 'none' && isMetric)) {
      const totalMeters = lengthMatch.value + (lengthMatch.minorValue ?? 0) / 100;
      lengthFt = totalMeters / METERS_PER_FOOT;
      lengthIn = 0;
    } else {
      const totalFt = lengthMatch.value + (lengthMatch.minorValue ?? 0) / 12;
      const split = splitLengthImperial(totalFt);
      lengthFt = split.lengthFt;
      lengthIn = split.lengthIn;
    }
  } else {
    missing.push('length_ft');
  }

  let girthIn: number | null = null;
  let widthIn: number | null = null;
  let thicknessIn: number | null = null;

  if (calcType === 'sawn_timber') {
    if (widthMatch) {
      widthIn = toInches(widthMatch.value, widthMatch.unit, isMetric, widthMatch.minorValue);
    } else {
      missing.push('width_in');
    }
    if (thicknessMatch) {
      thicknessIn = toInches(
        thicknessMatch.value,
        thicknessMatch.unit,
        isMetric,
        thicknessMatch.minorValue,
      );
    } else {
      missing.push('thickness_in');
    }
  } else {
    if (girthMatch) {
      girthIn = toInches(girthMatch.value, girthMatch.unit, isMetric, girthMatch.minorValue);
    } else {
      missing.push('girth_in');
    }
  }

  const requiredPresent =
    lengthFt !== null &&
    (calcType === 'sawn_timber' ? widthIn !== null && thicknessIn !== null : girthIn !== null);

  if (!requiredPresent && missing.length >= 2) {
    return { item: null, missing, englishSummary: '' };
  }

  const confidence = requiredPresent ? 0.85 : 0.62;
  const label =
    calcType === 'round_log'
      ? 'Round log'
      : calcType === 'standing_tree'
        ? 'Standing tree'
        : 'Sawn timber';

  const summary =
    calcType === 'sawn_timber'
      ? `${label}, length ${lengthFt ?? '?'} ft, width ${widthIn ?? '?'} in, thickness ${thicknessIn ?? '?'} in, ${quantity} pcs`
      : `${label}, length ${lengthFt ?? '?'} ft, girth ${girthIn ?? '?'} in, ${quantity} pcs`;

  return {
    item: {
      calc_type: calcType,
      wood_species: species,
      unit_system: unitSystem,
      length_ft: lengthFt,
      length_in: lengthIn,
      girth_in: girthIn,
      width_in: widthIn,
      thickness_in: thicknessIn,
      taper_factor: calcType === 'standing_tree' ? 1.0 : null,
      quantity,
      confidence,
    },
    missing,
    englishSummary: summary,
  };
}

/** Deterministic offline parser for Bengali and Benglish timber measurement transcripts. */
export function parseBengaliTranscript(
  transcript: string,
  speciesList: ReadonlyArray<WoodSpecies>,
  defaultUnitSystem: UnitSystem = 'imperial',
): VoiceParseResponse {
  const trimmed = transcript.trim();
  if (!trimmed) {
    return {
      transcript_bn: '',
      translation_en: '',
      items: [],
      missing_fields: [],
      error: null,
    };
  }

  const normalized = normalizeTextWithNumbers(trimmed);
  const clauses = normalized
    .split(/\s*(?:এবং|আর|,|;|\|)\s*/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const items: VoiceWireItem[] = [];
  const allMissing = new Set<string>();
  const summaries: string[] = [];

  for (const clause of clauses) {
    const parsed = parseSingleClause(clause, speciesList, defaultUnitSystem);
    for (const m of parsed.missing) allMissing.add(m);
    if (parsed.item) {
      items.push(parsed.item);
      summaries.push(parsed.englishSummary);
    }
  }

  return {
    transcript_bn: trimmed,
    translation_en: summaries.length > 0 ? summaries.join('; ') : trimmed,
    items,
    missing_fields: Array.from(allMissing),
    error: null,
  };
}
