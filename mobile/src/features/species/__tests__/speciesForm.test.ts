import {
  createEmptySpeciesDraft,
  speciesToFormDraft,
  validateSpeciesForm,
} from '../speciesForm';

describe('features/species/speciesForm', () => {
  it('validates and normalizes valid species names and Bengali-digit rate', () => {
    const res = validateSpeciesForm({
      nameEn: '  Teak ',
      nameBn: ' সেগুন ',
      defaultRatePerCft: '১২৫০.৫',
      isFavorite: true,
    });

    expect(res).toEqual({
      valid: true,
      value: {
        nameEn: 'Teak',
        nameBn: 'সেগুন',
        defaultRatePerCft: 1250.5,
        isFavorite: true,
      },
    });
  });

  it('defaults empty rate to 0 and rejects empty names or invalid/negative rates', () => {
    const zeroRate = validateSpeciesForm({
      nameEn: 'Rain Tree',
      nameBn: 'রেইন ট্রি',
      defaultRatePerCft: '',
      isFavorite: false,
    });
    expect(zeroRate).toEqual({
      valid: true,
      value: {
        nameEn: 'Rain Tree',
        nameBn: 'রেইন ট্রি',
        defaultRatePerCft: 0,
        isFavorite: false,
      },
    });

    const invalid = validateSpeciesForm({
      nameEn: '   ',
      nameBn: '',
      defaultRatePerCft: '-5',
      isFavorite: false,
    });
    expect(invalid.valid).toBe(false);
    if (!invalid.valid) {
      expect(invalid.fieldErrors.nameEn?.key).toBe('species.errors.required');
      expect(invalid.fieldErrors.nameBn?.key).toBe('species.errors.required');
      expect(invalid.fieldErrors.defaultRatePerCft?.key).toBe('calc.errors.negative');
    }

    const malformed = validateSpeciesForm(
      createEmptySpeciesDraft({ nameEn: 'Sal', nameBn: 'শাল', defaultRatePerCft: '12..4' }),
    );
    expect(malformed.valid).toBe(false);
    if (!malformed.valid) {
      expect(malformed.fieldErrors.defaultRatePerCft?.key).toBe('calc.errors.notFinite');
    }
  });

  it('round-trips WoodSpecies into editable draft', () => {
    const draft = speciesToFormDraft({
      id: 1,
      nameEn: 'Segun',
      nameBn: 'সেগুন',
      defaultRatePerCft: 1400,
      isFavorite: true,
    });
    expect(draft).toEqual({
      nameEn: 'Segun',
      nameBn: 'সেগুন',
      defaultRatePerCft: '1400',
      isFavorite: true,
    });

    const zeroDraft = speciesToFormDraft({
      id: 2,
      nameEn: 'Mango',
      nameBn: 'আম',
      defaultRatePerCft: 0,
      isFavorite: false,
    });
    expect(zeroDraft.defaultRatePerCft).toBe('');
  });

  it('normalizes -0 default rate to positive 0', () => {
    const res = validateSpeciesForm({
      nameEn: 'Teak',
      nameBn: 'সেগুন',
      defaultRatePerCft: '-0',
      isFavorite: false,
    });
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(Object.is(res.value.defaultRatePerCft, 0)).toBe(true);
    }
  });
});
