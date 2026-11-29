import type { CreateSpeciesInput, WoodSpecies } from '../../db';
import { normalizeNumericInput } from '../calculator/calculatorForm';

export type SpeciesField = 'nameEn' | 'nameBn' | 'defaultRatePerCft';

export interface SpeciesFormDraft {
  nameEn: string;
  nameBn: string;
  defaultRatePerCft: string;
  isFavorite: boolean;
}

export interface SpeciesFieldError {
  key: string;
}

export type SpeciesFieldErrorMap = Partial<Record<SpeciesField, SpeciesFieldError>>;

export type SpeciesFormEvaluation =
  | { valid: true; value: CreateSpeciesInput }
  | { valid: false; fieldErrors: SpeciesFieldErrorMap };

const STRICT_NUMBER_REGEX = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

/** Creates an empty species form draft with optional field overrides. */
export function createEmptySpeciesDraft(
  overrides: Partial<SpeciesFormDraft> = {},
): SpeciesFormDraft {
  return {
    nameEn: '',
    nameBn: '',
    defaultRatePerCft: '',
    isFavorite: false,
    ...overrides,
  };
}

/** Converts an existing WoodSpecies record into an editable form draft. */
export function speciesToFormDraft(species: WoodSpecies): SpeciesFormDraft {
  return {
    nameEn: species.nameEn,
    nameBn: species.nameBn,
    defaultRatePerCft: species.defaultRatePerCft > 0 ? String(species.defaultRatePerCft) : '',
    isFavorite: species.isFavorite,
  };
}

/** Validates and normalizes species form inputs into a CreateSpeciesInput payload. */
export function validateSpeciesForm(draft: SpeciesFormDraft): SpeciesFormEvaluation {
  const fieldErrors: SpeciesFieldErrorMap = {};
  const nameEn = draft.nameEn.trim();
  const nameBn = draft.nameBn.trim();

  if (nameEn.length === 0) {
    fieldErrors.nameEn = { key: 'species.errors.required' };
  }
  if (nameBn.length === 0) {
    fieldErrors.nameBn = { key: 'species.errors.required' };
  }

  const normalizedRate = normalizeNumericInput(draft.defaultRatePerCft);
  let defaultRatePerCft = 0;

  if (normalizedRate.length > 0) {
    if (!STRICT_NUMBER_REGEX.test(normalizedRate)) {
      fieldErrors.defaultRatePerCft = { key: 'calc.errors.notFinite' };
    } else {
      const parsed = Number(normalizedRate);
      if (!Number.isFinite(parsed)) {
        fieldErrors.defaultRatePerCft = { key: 'calc.errors.notFinite' };
      } else if (parsed < 0) {
        fieldErrors.defaultRatePerCft = { key: 'calc.errors.negative' };
      } else {
        defaultRatePerCft = parsed === 0 ? 0 : parsed;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { valid: false, fieldErrors };
  }

  return {
    valid: true,
    value: {
      nameEn,
      nameBn,
      defaultRatePerCft,
      isFavorite: draft.isFavorite,
    },
  };
}
