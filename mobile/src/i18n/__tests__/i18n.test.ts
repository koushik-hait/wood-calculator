import i18n from '../index';
import bn from '../locales/bn.json';
import en from '../locales/en.json';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

function getValueAtPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object') {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

describe('i18n bilingual bundles', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('keeps 100% recursive key parity between en.json and bn.json with non-empty strings', () => {
    const enKeys = collectLeafKeys(en as Record<string, unknown>);
    const bnKeys = collectLeafKeys(bn as Record<string, unknown>);

    expect(enKeys.length).toBeGreaterThan(20);
    expect(bnKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const enVal = getValueAtPath(en as Record<string, unknown>, key);
      const bnVal = getValueAtPath(bn as Record<string, unknown>, key);
      expect(typeof enVal).toBe('string');
      expect((enVal as string).trim().length).toBeGreaterThan(0);
      expect(typeof bnVal).toBe('string');
      expect((bnVal as string).trim().length).toBeGreaterThan(0);
    }
  });

  it('switches translated output live between English and Bengali', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('tabs.calculator')).toBe('Calculator');
    expect(i18n.t('calc.modes.roundLog')).toBe('Round Log');

    await i18n.changeLanguage('bn');
    expect(i18n.t('tabs.calculator')).toBe('ক্যালকুলেটর');
    expect(i18n.t('calc.modes.roundLog')).toBe('গোল কাঠ');
  });
});
