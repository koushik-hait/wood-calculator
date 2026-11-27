# Wood CFT Calculator — Milestone 2 (Core Screens & Bilingual UI) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver the complete Milestone 2 offline user interface for Wood CFT Calculator: Round Log, Sawn Timber, and Standing Tree live calculator with inline validation, Active Lot Cart with SQLite draft resilience and atomic Save Lot, Saved Lots History with live search and full Lot Detail/Edit, Light/Dark theme, and English/Bengali (`i18next`) UI toggle.

**Architecture:** Pure React Native `StyleSheet` with Warm Timber & Deep Forest light/dark theme tokens and `@expo/vector-icons`. Two focused React Contexts (`SettingsContext` + `LotCartContext`) hydrate from and persist to SQLite (`app_settings` + `lotsRepository`) inside `<SQLiteProvider>`. All numeric parsing, Bengali numeral normalization (`০-৯` -> `0-9`), validation mapping, and draft serialization live in pure TypeScript modules tested with Jest, paired with `@testing-library/react-native` v14+ async component tests.

**Tech Stack:** React Native 0.88, React 19.3, Expo SDK 58, Expo Router, `expo-sqlite`, TypeScript strict mode, `i18next`, `react-i18next`, `@expo/vector-icons`, Jest (`jest-expo`), `@testing-library/react-native` v14+.

## Global Constraints

- **Design Spec:** `docs/superpowers/specs/2026-11-28-milestone-2-core-screens-design.md`
- **Baseline:** Phase 1 on `master` (`0b4efca`); keep all 41 existing Phase 1 tests green.
- **Package manager:** `npm` inside `mobile/`; use `npx expo install` for Expo SDK packages (`@expo/vector-icons`, `@testing-library/react-native`).
- **TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`; `npm run typecheck` must exit 0.
- **Privacy & offline:** Zero network calls, zero ads, zero new Android permissions (`android.permissions: []`).
- **Database schema:** Do NOT alter SQLite tables or bump schema version; only add `'active_lot_draft'` to TypeScript `AppSettingKey` in `mobile/src/db/types.ts`.
- **RNTL v14 async API:** Always `await render(...)`, `await fireEvent.press(...)`, `await fireEvent.changeText(...)`, and `await act(...)`.
- **Math precision:** Always delegate calculations to `mobile/src/domain/math` (`calculateVolume`, `aggregateLotTotals`, `formatCft`, `formatCbm`, `formatCurrency`) — never re-implement formulas in UI components.
- **Exact Palette Tokens:**
  - Light: `background #F7F5F0`, `surface #FFFFFF`, `surfaceMuted #EFECE4`, `primary #1B5E20`, `primaryText #FFFFFF`, `secondary #9C5A1A`, `text #1A1C19`, `textMuted #5C615A`, `border #DDD8CE`, `danger #C62828`, `dangerSurface #FDECEA`, `successSurface #E8F5E9`
  - Dark: `background #121412`, `surface #1C201C`, `surfaceMuted #252B25`, `primary #66BB6A`, `primaryText #0B1A0D`, `secondary #E09F3E`, `text #F2F4F0`, `textMuted #A4ABA2`, `border #2E352E`, `danger #EF5350`, `dangerSurface #331B1B`, `successSurface #19301C`
- **Bilingual parity:** `en.json` and `bn.json` must have 100% recursive key parity with zero empty strings.

---

## File Map

| Path | Responsibility |
| --- | --- |
| `mobile/package.json` | Add `i18next`, `react-i18next`, `@expo/vector-icons`, and devDependency `@testing-library/react-native` |
| `mobile/src/db/types.ts` | Add `'active_lot_draft'` to `AppSettingKey` |
| `mobile/src/theme/tokens.ts` | `LIGHT_COLORS`, `DARK_COLORS`, `ThemeColors`, `SPACING`, `RADIUS`, `formatCurrencySymbol` |
| `mobile/src/theme/index.ts` | Barrel export for theme tokens |
| `mobile/src/i18n/locales/en.json` | Complete English translation bundle |
| `mobile/src/i18n/locales/bn.json` | Complete Bengali translation bundle |
| `mobile/src/i18n/index.ts` | Synchronous `i18next` initialization + `AppLanguage` type |
| `mobile/src/features/calculator/calculatorForm.ts` | Pure parser (incl. Bengali digits `০-৯`), evaluation, error mapping, `lotItemToFormDraft`, `formatItemDimensions` |
| `mobile/src/features/lot/lotDraft.ts` | Pure draft types, `serializeLotDraft`, `parseLotDraft`, `applyRateToAllDraftItems`, `buildDefaultLotTitle`, `createDraftClientId` |
| `mobile/src/state/SettingsContext.tsx` | SQLite-backed preferences (`language`, `theme`, `unitSystem`, `currencyCode`) + resolved `colors`/`isDark` |
| `mobile/src/state/LotCartContext.tsx` | Active lot cart state, SQLite JSON draft backup, live totals, and atomic `saveLot` |
| `mobile/src/components/SegmentedControl.tsx` | Reusable accessible segmented pill selector (`minHeight: 48`) |
| `mobile/src/components/NumericField.tsx` | Labeled numeric input with unit suffix and inline error text |
| `mobile/src/features/calculator/LiveResultCard.tsx` | High-contrast tabular-nums CFT / CBM / per-piece / Amount readout |
| `mobile/src/features/calculator/SpeciesPicker.tsx` | Horizontal localized species chip picker |
| `mobile/src/features/calculator/MeasurementForm.tsx` | Reusable Round Log / Sawn Timber / Standing Tree form |
| `mobile/app/(tabs)/index.tsx` | Calculator tab screen with header EN/বাংলা & unit toggles + feedback banner |
| `mobile/src/features/lot/LotSummaryCard.tsx` | Pieces, Total CFT, Total CBM, Total Amount summary card |
| `mobile/src/features/lot/LotItemRow.tsx` | Reusable itemized lot row card with Edit/Delete actions |
| `mobile/src/features/lot/EditItemModal.tsx` | Modal wrapping `MeasurementForm` for editing/adding items |
| `mobile/app/(tabs)/lot.tsx` | Active Lot Cart tab screen |
| `mobile/src/features/history/LotHistoryCard.tsx` | Saved lot summary card for History list |
| `mobile/src/features/history/EditLotMetadataModal.tsx` | Modal for editing saved lot title, customer, notes, and currency |
| `mobile/app/(tabs)/history.tsx` | Saved Lots History tab screen with live search |
| `mobile/app/lot/[id].tsx` | Saved Lot Detail & Edit stack screen |
| `mobile/app/(tabs)/settings.tsx` | Language, Theme, Default Units, and Currency settings screen |
| `mobile/app/_layout.tsx` | `SQLiteProvider` -> `SettingsProvider` -> `LotCartProvider` -> themed `RootNavigator` |
| `mobile/app/(tabs)/_layout.tsx` | Themed 4-tab bar with icons, localized titles, and Lot count badge |

---

### Task 1: Dependencies, `active_lot_draft` Key, Theme Tokens & Bilingual `i18next` Setup (TDD)

**Files:**
- Modify: `mobile/package.json` (and `mobile/package-lock.json`)
- Modify: `mobile/src/db/types.ts`
- Create: `mobile/src/theme/tokens.ts`
- Create: `mobile/src/theme/index.ts`
- Create: `mobile/src/i18n/locales/en.json`
- Create: `mobile/src/i18n/locales/bn.json`
- Create: `mobile/src/i18n/index.ts`
- Test: `mobile/src/i18n/__tests__/i18n.test.ts`

**Interfaces:**
- Consumes: `CurrencyCode` from `mobile/src/domain/math`
- Produces:
  - `mobile/src/db/types.ts`: `AppSettingKey` extended with `'active_lot_draft'`
  - `mobile/src/theme/index.ts`: `ThemeColors`, `ThemePreference`, `LIGHT_COLORS`, `DARK_COLORS`, `SPACING`, `RADIUS`, `formatCurrencySymbol`
  - `mobile/src/i18n/index.ts`: default `i18n` instance, `AppLanguage` (`'en' | 'bn'`), `en` and `bn` static resources

- [ ] **Step 1: Install required runtime and testing dependencies in `mobile/`**

Run from `mobile/`:

```bash
npm install i18next react-i18next
npx expo install @expo/vector-icons
npx expo install @testing-library/react-native --dev
```

Expected: Installs `i18next`, `react-i18next`, SDK-matched `@expo/vector-icons`, and `@testing-library/react-native` v14+.

- [ ] **Step 2: Add `'active_lot_draft'` to `AppSettingKey` in `mobile/src/db/types.ts`**

Update `AppSettingKey` in `mobile/src/db/types.ts`:

```ts
export type AppSettingKey =
  | 'language'
  | 'theme'
  | 'unit_system'
  | 'currency_code'
  | 'shop_name'
  | 'user_name'
  | 'active_lot_draft';
```

- [ ] **Step 3: Write failing i18n parity & switching test**

Create `mobile/src/i18n/__tests__/i18n.test.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it fails (RED)**

Run from `mobile/`:

```bash
npx jest src/i18n/__tests__/i18n.test.ts
```

Expected: FAIL — cannot find module `../index` / `../locales/en.json`.

- [ ] **Step 5: Implement theme tokens and bilingual `i18next` bundles**

Create `mobile/src/theme/tokens.ts`:

```ts
import type { CurrencyCode } from '../domain/math';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  primary: string;
  primaryText: string;
  secondary: string;
  text: string;
  textMuted: string;
  border: string;
  danger: string;
  dangerSurface: string;
  successSurface: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceMuted: '#EFECE4',
  primary: '#1B5E20',
  primaryText: '#FFFFFF',
  secondary: '#9C5A1A',
  text: '#1A1C19',
  textMuted: '#5C615A',
  border: '#DDD8CE',
  danger: '#C62828',
  dangerSurface: '#FDECEA',
  successSurface: '#E8F5E9',
};

export const DARK_COLORS: ThemeColors = {
  background: '#121412',
  surface: '#1C201C',
  surfaceMuted: '#252B25',
  primary: '#66BB6A',
  primaryText: '#0B1A0D',
  secondary: '#E09F3E',
  text: '#F2F4F0',
  textMuted: '#A4ABA2',
  border: '#2E352E',
  danger: '#EF5350',
  dangerSurface: '#331B1B',
  successSurface: '#19301C',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export function formatCurrencySymbol(code: CurrencyCode): string {
  return code === 'BDT' ? '৳' : '₹';
}
```

Create `mobile/src/theme/index.ts`:

```ts
export * from './tokens';
```

Create `mobile/src/i18n/locales/en.json`:

```json
{
  "app": {
    "name": "Wood CFT Calculator"
  },
  "tabs": {
    "calculator": "Calculator",
    "lot": "Lot",
    "history": "History",
    "settings": "Settings"
  },
  "common": {
    "cancel": "Cancel",
    "delete": "Delete",
    "save": "Save",
    "edit": "Edit",
    "clear": "Clear",
    "apply": "Apply",
    "close": "Close",
    "none": "None",
    "cft": "CFT",
    "cbm": "CBM",
    "pcs": "pcs",
    "perCft": "/ CFT",
    "errorTitle": "Error",
    "unexpectedError": "Something went wrong. Please try again."
  },
  "units": {
    "imperial": "ft / in",
    "metric": "m / cm",
    "ft": "ft",
    "in": "in",
    "m": "m",
    "cm": "cm"
  },
  "calc": {
    "modes": {
      "roundLog": "Round Log",
      "sawnTimber": "Sawn Timber",
      "standingTree": "Standing Tree"
    },
    "fields": {
      "length": "Length",
      "usableHeight": "Usable Height",
      "girth": "Girth",
      "breastGirth": "Breast-Height Girth",
      "width": "Width",
      "thickness": "Thickness",
      "taperFactor": "Taper Factor",
      "quantity": "Pieces",
      "trees": "Trees",
      "species": "Wood Species (Optional)",
      "ratePerCft": "Rate per CFT (Optional)"
    },
    "result": {
      "totalVolume": "Total Volume",
      "perPiece": "{{cft}} CFT / pc",
      "estimatedAmount": "Estimated Total"
    },
    "actions": {
      "addToLot": "Add to Lot",
      "saveChanges": "Save Item",
      "viewLot": "View Lot"
    },
    "feedback": {
      "addedToLot": "Added {{cft}} CFT to Lot"
    },
    "errors": {
      "required": "Required",
      "notFinite": "Enter a valid number",
      "notPositive": "Must be greater than 0",
      "negative": "Cannot be negative",
      "notInteger": "Enter a whole number",
      "outOfRange": "Must be between {{min}} and {{max}}",
      "outOfRangeFt": "Length must be between {{min}} and {{max}} ft",
      "outOfRangeIn": "Must be between {{min}} and {{max}} in"
    }
  },
  "lot": {
    "summary": {
      "pieces": "Pieces",
      "totalCft": "Total CFT",
      "totalCbm": "Total CBM",
      "totalAmount": "Total Amount"
    },
    "fields": {
      "title": "Lot Title",
      "titlePlaceholder": "e.g. Yard Purchase #1",
      "customerName": "Customer / Buyer Name",
      "customerPlaceholder": "Optional buyer name",
      "notes": "Notes",
      "notesPlaceholder": "Optional delivery or payment notes",
      "applyRateAll": "Apply rate to all items",
      "currency": "Currency"
    },
    "actions": {
      "saveLot": "Save Lot",
      "clearLot": "Clear",
      "addItem": "Add Item",
      "editDetails": "Edit Details",
      "deleteLot": "Delete Lot",
      "goToCalculator": "Go to Calculator"
    },
    "empty": {
      "title": "Your lot cart is empty",
      "subtitle": "Calculate a round log, sawn plank, or standing tree and tap Add to Lot."
    },
    "confirm": {
      "clearTitle": "Clear active lot?",
      "clearMessage": "This will remove all unsaved items from the active cart.",
      "deleteItemTitle": "Remove item?",
      "deleteItemMessage": "This item will be removed and totals will recalculate.",
      "deleteLotTitle": "Delete saved lot?",
      "deleteLotMessage": "This permanently deletes the lot and all its items."
    },
    "detail": {
      "screenTitle": "Lot Details",
      "editItemTitle": "Edit Item",
      "addItemTitle": "Add Item to Lot",
      "editDetailsTitle": "Edit Lot Details",
      "notFoundTitle": "Lot not found",
      "notFoundSubtitle": "This lot may have been deleted.",
      "taperTag": "Taper {{value}}",
      "defaultTitlePrefix": "Lot"
    }
  },
  "history": {
    "searchPlaceholder": "Search by title, customer, or date (YYYY-MM-DD)",
    "emptyTitle": "No saved lots yet",
    "emptySubtitle": "Saved lots from your Lot Cart will appear here offline.",
    "noResultsTitle": "No matching lots",
    "noResultsSubtitle": "Try a different title, customer name, or date."
  },
  "settings": {
    "sections": {
      "language": "Language",
      "theme": "Appearance",
      "units": "Default Measurement Units",
      "currency": "Default Currency"
    },
    "languages": {
      "en": "English",
      "bn": "বাংলা"
    },
    "themes": {
      "system": "System",
      "light": "Light",
      "dark": "Dark"
    },
    "currencies": {
      "INR": "INR (₹)",
      "BDT": "BDT (৳)"
    },
    "footer": "100% offline. All lots and preferences stay privately on this device."
  }
}
```

Create `mobile/src/i18n/locales/bn.json`:

```json
{
  "app": {
    "name": "কাঠ সিএফটি ক্যালকুলেটর"
  },
  "tabs": {
    "calculator": "ক্যালকুলেটর",
    "lot": "লট",
    "history": "ইতিহাস",
    "settings": "সেটিংস"
  },
  "common": {
    "cancel": "বাতিল",
    "delete": "মুছুন",
    "save": "সংরক্ষণ",
    "edit": "সম্পাদনা",
    "clear": "মুছে ফেলুন",
    "apply": "প্রয়োগ",
    "close": "বন্ধ",
    "none": "কোনোটি নয়",
    "cft": "সিএফটি",
    "cbm": "সিবিএম",
    "pcs": "পিস",
    "perCft": "/ সিএফটি",
    "errorTitle": "ত্রুটি",
    "unexpectedError": "কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।"
  },
  "units": {
    "imperial": "ফুট / ইঞ্চি",
    "metric": "মিটার / সেমি",
    "ft": "ফুট",
    "in": "ইঞ্চি",
    "m": "মি",
    "cm": "সেমি"
  },
  "calc": {
    "modes": {
      "roundLog": "গোল কাঠ",
      "sawnTimber": "চেরা কাঠ",
      "standingTree": "দাঁড়ানো গাছ"
    },
    "fields": {
      "length": "দৈর্ঘ্য (লম্বা)",
      "usableHeight": "ব্যবহারযোগ্য উচ্চতা",
      "girth": "বেড়",
      "breastGirth": "বুক-সমান উচ্চতার বেড়",
      "width": "প্রস্থ (চওড়া)",
      "thickness": "পুরুত্ব (মোটা)",
      "taperFactor": "টেপার ফ্যাক্টর",
      "quantity": "সংখ্যা (পিস)",
      "trees": "গাছের সংখ্যা",
      "species": "কাঠের ধরন (ঐচ্ছিক)",
      "ratePerCft": "প্রতি সিএফটি দর (ঐচ্ছিক)"
    },
    "result": {
      "totalVolume": "মোট আয়তন",
      "perPiece": "{{cft}} সিএফটি / পিস",
      "estimatedAmount": "আনুমানিক মোট মূল্য"
    },
    "actions": {
      "addToLot": "লটে যোগ করুন",
      "saveChanges": "আইটেম সংরক্ষণ",
      "viewLot": "লট দেখুন"
    },
    "feedback": {
      "addedToLot": "লটে {{cft}} সিএফটি যোগ হয়েছে"
    },
    "errors": {
      "required": "আবশ্যক",
      "notFinite": "সঠিক সংখ্যা লিখুন",
      "notPositive": "০-এর বেশি হতে হবে",
      "negative": "ঋণাত্মক হতে পারবে না",
      "notInteger": "পূর্ণসংখ্যা লিখুন",
      "outOfRange": "{{min}} থেকে {{max}}-এর মধ্যে হতে হবে",
      "outOfRangeFt": "দৈর্ঘ্য {{min}} থেকে {{max}} ফুটের মধ্যে হতে হবে",
      "outOfRangeIn": "{{min}} থেকে {{max}} ইঞ্চির মধ্যে হতে হবে"
    }
  },
  "lot": {
    "summary": {
      "pieces": "মোট পিস",
      "totalCft": "মোট সিএফটি",
      "totalCbm": "মোট সিবিএম",
      "totalAmount": "মোট মূল্য"
    },
    "fields": {
      "title": "লটের নাম",
      "titlePlaceholder": "যেমন: কাঠের চালান #১",
      "customerName": "ক্রেতার নাম",
      "customerPlaceholder": "ঐচ্ছিক ক্রেতার নাম",
      "notes": "নোট",
      "notesPlaceholder": "ঐচ্ছিক ডেলিভারি বা পেমেন্ট নোট",
      "applyRateAll": "সব আইটেমে একই দর দিন",
      "currency": "মুদ্রা"
    },
    "actions": {
      "saveLot": "লট সংরক্ষণ করুন",
      "clearLot": "খালি করুন",
      "addItem": "আইটেম যোগ",
      "editDetails": "তথ্য সম্পাদনা",
      "deleteLot": "লট মুছুন",
      "goToCalculator": "ক্যালকুলেটরে যান"
    },
    "empty": {
      "title": "আপনার লট তালিকা খালি",
      "subtitle": "গোল কাঠ, চেরা কাঠ বা দাঁড়ানো গাছের হিসাব করে লটে যোগ করুন।"
    },
    "confirm": {
      "clearTitle": "বর্তমান লট খালি করবেন?",
      "clearMessage": "অসংরক্ষিত সব আইটেম তালিকা থেকে মুছে যাবে।",
      "deleteItemTitle": "আইটেম মুছবেন?",
      "deleteItemMessage": "এই আইটেমটি মুছে ফেলা হবে এবং মোট হিসাব আপডেট হবে।",
      "deleteLotTitle": "সংরক্ষিত লট মুছবেন?",
      "deleteLotMessage": "এই লট এবং এর সব আইটেম স্থায়ীভাবে মুছে যাবে।"
    },
    "detail": {
      "screenTitle": "লটের বিবরণ",
      "editItemTitle": "আইটেম সম্পাদনা",
      "addItemTitle": "লটে আইটেম যোগ করুন",
      "editDetailsTitle": "লটের তথ্য সম্পাদনা",
      "notFoundTitle": "লট পাওয়া যায়নি",
      "notFoundSubtitle": "এই লটটি হয়তো মুছে ফেলা হয়েছে।",
      "taperTag": "টেপার {{value}}",
      "defaultTitlePrefix": "লট"
    }
  },
  "history": {
    "searchPlaceholder": "নাম, ক্রেতা বা তারিখ (YYYY-MM-DD) দিয়ে খুঁজুন",
    "emptyTitle": "এখনও কোনো লট সংরক্ষিত নেই",
    "emptySubtitle": "সংরক্ষিত লটগুলো এখানে অফলাইনে দেখতে পাবেন।",
    "noResultsTitle": "কোনো মিল পাওয়া যায়নি",
    "noResultsSubtitle": "অন্য নাম, ক্রেতা বা তারিখ দিয়ে চেষ্টা করুন।"
  },
  "settings": {
    "sections": {
      "language": "ভাষা",
      "theme": "থিম",
      "units": "ডিফল্ট পরিমাপ একক",
      "currency": "ডিফল্ট মুদ্রা"
    },
    "languages": {
      "en": "English",
      "bn": "বাংলা"
    },
    "themes": {
      "system": "সিস্টেম",
      "light": "লাইট",
      "dark": "ডার্ক"
    },
    "currencies": {
      "INR": "রুপি (₹)",
      "BDT": "টাকা (৳)"
    },
    "footer": "১০০% অফলাইন। আপনার সব হিসাব ও সেটিংস শুধুমাত্র এই ফোনেই সংরক্ষিত থাকে।"
  }
}
```

Create `mobile/src/i18n/index.ts`:

```ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import bn from './locales/bn.json';
import en from './locales/en.json';

export type AppLanguage = 'en' | 'bn';

export const resources = {
  en: { translation: en },
  bn: { translation: bn },
} as const;

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    compatibilityJSON: 'v4',
    resources,
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
```

- [ ] **Step 6: Verify tests, typecheck, and expo-doctor (GREEN)**

Run from `mobile/`:

```bash
npm run typecheck
npm test
CI=1 npx expo-doctor
```

Expected: All 9 test suites pass (41 Phase 1 + 2 i18n = 43 tests), `typecheck` exits 0, `expo-doctor` 20/20 passed.

- [ ] **Step 7: Commit Task 1**

```bash
git add mobile/package.json mobile/package-lock.json mobile/src/db/types.ts mobile/src/theme/ mobile/src/i18n/
git commit -m "feat(ui): add theme tokens, bilingual i18next setup, and Milestone 2 dependencies"
```

---

### Task 2: Pure Calculator Form Logic & Pure Lot Draft Logic (TDD)

**Files:**
- Create: `mobile/src/features/calculator/calculatorForm.ts`
- Create: `mobile/src/features/lot/lotDraft.ts`
- Test: `mobile/src/features/calculator/__tests__/calculatorForm.test.ts`
- Test: `mobile/src/features/lot/__tests__/lotDraft.test.ts`

**Interfaces:**
- Consumes: `calculateVolume`, `feetInchesToFeet`, `feetInchesToInches`, `feetToMeters`, `inchesToCm`, `metersCmToFeet`, `metersCmToInches`, `roundDecimal`, `validateImperialComponents`, `validateMetricComponents`, `DEFAULT_TAPER_FACTOR` from `../../domain/math`; `LotItemInput`, `LotItemRecord` from `../../db/types`; `AppLanguage` from `../../i18n`
- Produces:
  - `mobile/src/features/calculator/calculatorForm.ts`:
    - `MeasurementFormField`, `MeasurementFormDraft`, `FieldErrorDescriptor`, `MeasurementFormEvaluation`, `DimensionUnitLabels`
    - `normalizeNumericInput(raw: string): string`
    - `createEmptyMeasurementDraft(calcType, unitSystem, overrides?)`
    - `lotItemToFormDraft(item: LotItemInput | LotItemRecord): MeasurementFormDraft`
    - `evaluateMeasurementForm(draft: MeasurementFormDraft, meta?: { inputSource?: InputSource; rawTranscript?: string | null }): MeasurementFormEvaluation`
    - `formatItemDimensions(item: Pick<LotItemInput, 'calcType' | 'unitSystem' | 'lengthFt' | 'girthIn' | 'widthIn' | 'thicknessIn' | 'taperFactor'>, labels: DimensionUnitLabels): string`
  - `mobile/src/features/lot/lotDraft.ts`:
    - `DraftLotItem`, `ActiveLotDraft`, `EMPTY_LOT_DRAFT`
    - `createDraftClientId(): string`
    - `serializeLotDraft(draft: ActiveLotDraft): string`
    - `parseLotDraft(raw: string | null): ActiveLotDraft`
    - `applyRateToAllDraftItems(items: ReadonlyArray<DraftLotItem>, ratePerCft: number): DraftLotItem[]`
    - `buildDefaultLotTitle(prefix: string, date?: Date): string`

- [ ] **Step 1: Write failing tests for `calculatorForm.ts` and `lotDraft.ts`**

Create `mobile/src/features/calculator/__tests__/calculatorForm.test.ts`:

```ts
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
});
```

Create `mobile/src/features/lot/__tests__/lotDraft.test.ts`:

```ts
import {
  applyRateToAllDraftItems,
  buildDefaultLotTitle,
  EMPTY_LOT_DRAFT,
  parseLotDraft,
  serializeLotDraft,
} from '../lotDraft';

describe('features/lot/lotDraft', () => {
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
```

- [ ] **Step 2: Run tests to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/features/calculator/__tests__/calculatorForm.test.ts src/features/lot/__tests__/lotDraft.test.ts
```

Expected: FAIL — cannot find modules `../calculatorForm` and `../lotDraft`.

- [ ] **Step 3: Implement `calculatorForm.ts` and `lotDraft.ts`**

Create `mobile/src/features/calculator/calculatorForm.ts`:

```ts
import type { LotItemInput, LotItemRecord } from '../../db/types';
import {
  type CalcResult,
  type CalcType,
  calculateVolume,
  type CanonicalCalcInput,
  DEFAULT_TAPER_FACTOR,
  feetInchesToFeet,
  feetInchesToInches,
  feetToMeters,
  inchesToCm,
  type InputSource,
  metersCmToFeet,
  metersCmToInches,
  roundDecimal,
  type UnitSystem,
  validateImperialComponents,
  validateMetricComponents,
  type ValidationError,
} from '../../domain/math';

export type MeasurementFormField =
  | 'lengthMajor'
  | 'lengthMinor'
  | 'girthMajor'
  | 'girthMinor'
  | 'widthInput'
  | 'thicknessInput'
  | 'taperFactor'
  | 'quantity'
  | 'ratePerCft';

export interface MeasurementFormDraft {
  calcType: CalcType;
  unitSystem: UnitSystem;
  lengthMajor: string;
  lengthMinor: string;
  girthMajor: string;
  girthMinor: string;
  widthInput: string;
  thicknessInput: string;
  taperFactor: string;
  quantity: string;
  ratePerCft: string;
  woodSpeciesId: number | null;
}

export interface FieldErrorDescriptor {
  key: string;
  params?: Record<string, number | string>;
}

export type FieldErrorMap = Partial<Record<MeasurementFormField, FieldErrorDescriptor>>;

export type MeasurementFormEvaluation =
  | {
      valid: true;
      canonicalInput: CanonicalCalcInput;
      lotItemInput: LotItemInput;
      result: CalcResult;
    }
  | {
      valid: false;
      fieldErrors: FieldErrorMap;
      result: null;
    };

export interface DimensionUnitLabels {
  ft: string;
  in: string;
  m: string;
  cm: string;
  taperPrefix: string;
}

const STRICT_NUMBER_REGEX = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

export function normalizeNumericInput(raw: string): string {
  return raw
    .replace(/[\u09E6-\u09EF]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
    .trim();
}

function parseStrictNumber(raw: string): { empty: boolean; value: number | null } {
  const normalized = normalizeNumericInput(raw);
  if (normalized.length === 0) {
    return { empty: true, value: null };
  }
  if (!STRICT_NUMBER_REGEX.test(normalized)) {
    return { empty: false, value: null };
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? { empty: false, value: parsed } : { empty: false, value: null };
}

function formatCleanNumber(value: number, maxDecimals = 2): string {
  const rounded = roundDecimal(value, maxDecimals);
  return String(rounded);
}

export function createEmptyMeasurementDraft(
  calcType: CalcType,
  unitSystem: UnitSystem,
  overrides: Partial<MeasurementFormDraft> = {},
): MeasurementFormDraft {
  return {
    calcType,
    unitSystem,
    lengthMajor: '',
    lengthMinor: '',
    girthMajor: '',
    girthMinor: '',
    widthInput: '',
    thicknessInput: '',
    taperFactor: '1.00',
    quantity: '1',
    ratePerCft: '',
    woodSpeciesId: null,
    ...overrides,
  };
}

export function lotItemToFormDraft(item: LotItemInput | LotItemRecord): MeasurementFormDraft {
  const isMetric = item.unitSystem === 'metric';
  const lengthMajor = isMetric
    ? formatCleanNumber(feetToMeters(item.lengthFt), 2)
    : formatCleanNumber(item.lengthFt, 2);

  const girthMinor =
    item.girthIn !== null && item.girthIn !== undefined
      ? isMetric
        ? formatCleanNumber(inchesToCm(item.girthIn), 1)
        : formatCleanNumber(item.girthIn, 2)
      : '';

  const widthInput =
    item.widthIn !== null && item.widthIn !== undefined
      ? isMetric
        ? formatCleanNumber(inchesToCm(item.widthIn), 1)
        : formatCleanNumber(item.widthIn, 2)
      : '';

  const thicknessInput =
    item.thicknessIn !== null && item.thicknessIn !== undefined
      ? isMetric
        ? formatCleanNumber(inchesToCm(item.thicknessIn), 1)
        : formatCleanNumber(item.thicknessIn, 2)
      : '';

  const taper =
    item.calcType === 'standing_tree'
      ? (item.taperFactor ?? DEFAULT_TAPER_FACTOR).toFixed(2)
      : '1.00';

  const ratePerCft =
    item.ratePerCft !== undefined && item.ratePerCft > 0 ? String(item.ratePerCft) : '';

  return createEmptyMeasurementDraft(item.calcType, item.unitSystem, {
    lengthMajor,
    lengthMinor: '',
    girthMajor: '',
    girthMinor,
    widthInput,
    thicknessInput,
    taperFactor: taper,
    quantity: String(item.quantity),
    ratePerCft,
    woodSpeciesId: item.woodSpeciesId ?? null,
  });
}

function mapValidationError(error: ValidationError): FieldErrorDescriptor {
  switch (error.code) {
    case 'REQUIRED':
      return { key: 'calc.errors.required' };
    case 'NOT_FINITE':
      return { key: 'calc.errors.notFinite' };
    case 'NOT_POSITIVE':
      return { key: 'calc.errors.notPositive' };
    case 'NEGATIVE':
      return { key: 'calc.errors.negative' };
    case 'NOT_INTEGER':
      return { key: 'calc.errors.notInteger' };
    case 'OUT_OF_RANGE': {
      const params = { min: error.min ?? 0, max: error.max ?? 0 };
      if (error.field === 'lengthFt') {
        return { key: 'calc.errors.outOfRangeFt', params };
      }
      if (
        error.field === 'girthIn' ||
        error.field === 'widthIn' ||
        error.field === 'thicknessIn'
      ) {
        return { key: 'calc.errors.outOfRangeIn', params };
      }
      return { key: 'calc.errors.outOfRange', params };
    }
    default:
      return { key: 'calc.errors.notFinite' };
  }
}

function parseDualDimension(
  majorRaw: string,
  minorRaw: string,
  unitSystem: UnitSystem,
  majorField: MeasurementFormField,
  minorField: MeasurementFormField,
  emptyTargetField: MeasurementFormField,
  fieldErrors: FieldErrorMap,
): { major: number; minor: number } | null {
  const majorParsed = parseStrictNumber(majorRaw);
  const minorParsed = parseStrictNumber(minorRaw);

  if (majorParsed.empty && minorParsed.empty) {
    fieldErrors[emptyTargetField] = { key: 'calc.errors.required' };
    return null;
  }

  let hasParseError = false;
  if (!majorParsed.empty && majorParsed.value === null) {
    fieldErrors[majorField] = { key: 'calc.errors.notFinite' };
    hasParseError = true;
  }
  if (!minorParsed.empty && minorParsed.value === null) {
    fieldErrors[minorField] = { key: 'calc.errors.notFinite' };
    hasParseError = true;
  }
  if (hasParseError) {
    return null;
  }

  const majorVal = majorParsed.value ?? 0;
  const minorVal = minorParsed.value ?? 0;

  const compRes =
    unitSystem === 'imperial'
      ? validateImperialComponents({ feet: majorVal, inches: minorVal }, 'dim')
      : validateMetricComponents({ meters: majorVal, centimeters: minorVal }, 'dim');

  if (!compRes.ok) {
    for (const err of compRes.errors) {
      const isMajorErr = err.field.endsWith('.feet') || err.field.endsWith('.meters');
      fieldErrors[isMajorErr ? majorField : minorField] = mapValidationError(err);
    }
    return null;
  }

  return { major: majorVal, minor: minorVal };
}

function parseSingleDimension(
  raw: string,
  field: MeasurementFormField,
  fieldErrors: FieldErrorMap,
): number | null {
  const parsed = parseStrictNumber(raw);
  if (parsed.empty) {
    fieldErrors[field] = { key: 'calc.errors.required' };
    return null;
  }
  if (parsed.value === null) {
    fieldErrors[field] = { key: 'calc.errors.notFinite' };
    return null;
  }
  if (parsed.value < 0) {
    fieldErrors[field] = { key: 'calc.errors.negative' };
    return null;
  }
  return parsed.value;
}

export function evaluateMeasurementForm(
  draft: MeasurementFormDraft,
  meta: { inputSource?: InputSource; rawTranscript?: string | null } = {},
): MeasurementFormEvaluation {
  const fieldErrors: FieldErrorMap = {};

  const lengthParts = parseDualDimension(
    draft.lengthMajor,
    draft.lengthMinor,
    draft.unitSystem,
    'lengthMajor',
    'lengthMinor',
    'lengthMajor',
    fieldErrors,
  );

  const qtyParsed = parseStrictNumber(draft.quantity);
  if (qtyParsed.empty) {
    fieldErrors.quantity = { key: 'calc.errors.required' };
  } else if (qtyParsed.value === null) {
    fieldErrors.quantity = { key: 'calc.errors.notFinite' };
  }

  const rateParsed = parseStrictNumber(draft.ratePerCft);
  if (!rateParsed.empty && rateParsed.value === null) {
    fieldErrors.ratePerCft = { key: 'calc.errors.notFinite' };
  }

  let lengthFt: number | null = null;
  if (lengthParts) {
    lengthFt =
      draft.unitSystem === 'imperial'
        ? feetInchesToFeet(lengthParts.major, lengthParts.minor)
        : metersCmToFeet(lengthParts.major, lengthParts.minor);
  }

  let canonicalInput: CanonicalCalcInput | null = null;

  if (draft.calcType === 'round_log' || draft.calcType === 'standing_tree') {
    const girthParts = parseDualDimension(
      draft.girthMajor,
      draft.girthMinor,
      draft.unitSystem,
      'girthMajor',
      'girthMinor',
      'girthMinor',
      fieldErrors,
    );

    const girthIn = girthParts
      ? draft.unitSystem === 'imperial'
        ? feetInchesToInches(girthParts.major, girthParts.minor)
        : metersCmToInches(girthParts.major, girthParts.minor)
      : null;

    let taperFactor = DEFAULT_TAPER_FACTOR;
    if (draft.calcType === 'standing_tree') {
      const taperParsed = parseStrictNumber(draft.taperFactor);
      if (!taperParsed.empty && taperParsed.value === null) {
        fieldErrors.taperFactor = { key: 'calc.errors.notFinite' };
      } else if (taperParsed.value !== null) {
        taperFactor = taperParsed.value;
      }
    }

    if (
      lengthFt !== null &&
      girthIn !== null &&
      qtyParsed.value !== null &&
      fieldErrors.taperFactor === undefined &&
      fieldErrors.ratePerCft === undefined
    ) {
      canonicalInput =
        draft.calcType === 'round_log'
          ? {
              calcType: 'round_log',
              unitSystem: draft.unitSystem,
              lengthFt,
              girthIn,
              quantity: qtyParsed.value,
              ratePerCft: rateParsed.value ?? 0,
            }
          : {
              calcType: 'standing_tree',
              unitSystem: draft.unitSystem,
              lengthFt,
              girthIn,
              taperFactor,
              quantity: qtyParsed.value,
              ratePerCft: rateParsed.value ?? 0,
            };
    }
  } else {
    const widthVal = parseSingleDimension(draft.widthInput, 'widthInput', fieldErrors);
    const thicknessVal = parseSingleDimension(draft.thicknessInput, 'thicknessInput', fieldErrors);

    const widthIn =
      widthVal !== null
        ? draft.unitSystem === 'imperial'
          ? widthVal
          : metersCmToInches(0, widthVal)
        : null;
    const thicknessIn =
      thicknessVal !== null
        ? draft.unitSystem === 'imperial'
          ? thicknessVal
          : metersCmToInches(0, thicknessVal)
        : null;

    if (
      lengthFt !== null &&
      widthIn !== null &&
      thicknessIn !== null &&
      qtyParsed.value !== null &&
      fieldErrors.ratePerCft === undefined
    ) {
      canonicalInput = {
        calcType: 'sawn_timber',
        unitSystem: draft.unitSystem,
        lengthFt,
        widthIn,
        thicknessIn,
        quantity: qtyParsed.value,
        ratePerCft: rateParsed.value ?? 0,
      };
    }
  }

  if (!canonicalInput) {
    // Still run partial checks on quantity / rate / taper when possible so inline feedback is immediate
    if (qtyParsed.value !== null) {
      if (!Number.isInteger(qtyParsed.value)) {
        fieldErrors.quantity = { key: 'calc.errors.notInteger' };
      } else if (qtyParsed.value <= 0) {
        fieldErrors.quantity = { key: 'calc.errors.notPositive' };
      } else if (qtyParsed.value > 9999) {
        fieldErrors.quantity = { key: 'calc.errors.outOfRange', params: { min: 1, max: 9999 } };
      }
    }
    if (rateParsed.value !== null && rateParsed.value < 0) {
      fieldErrors.ratePerCft = { key: 'calc.errors.negative' };
    }
    if (draft.calcType === 'standing_tree') {
      const taperParsed = parseStrictNumber(draft.taperFactor);
      if (taperParsed.value !== null && (taperParsed.value < 0.7 || taperParsed.value > 1.0)) {
        fieldErrors.taperFactor = {
          key: 'calc.errors.outOfRange',
          params: { min: 0.7, max: 1.0 },
        };
      }
    }
    return { valid: false, fieldErrors, result: null };
  }

  const calcRes = calculateVolume(canonicalInput);
  if (!calcRes.ok) {
    for (const err of calcRes.errors) {
      const mapped = mapValidationError(err);
      switch (err.field) {
        case 'lengthFt':
          fieldErrors.lengthMajor = mapped;
          break;
        case 'girthIn':
          fieldErrors.girthMinor = mapped;
          break;
        case 'widthIn':
          fieldErrors.widthInput = mapped;
          break;
        case 'thicknessIn':
          fieldErrors.thicknessInput = mapped;
          break;
        case 'taperFactor':
          fieldErrors.taperFactor = mapped;
          break;
        case 'quantity':
          fieldErrors.quantity = mapped;
          break;
        case 'ratePerCft':
          fieldErrors.ratePerCft = mapped;
          break;
      }
    }
    return { valid: false, fieldErrors, result: null };
  }

  const lotItemInput: LotItemInput = {
    calcType: canonicalInput.calcType,
    woodSpeciesId: draft.woodSpeciesId,
    unitSystem: canonicalInput.unitSystem,
    lengthFt: canonicalInput.lengthFt,
    girthIn: canonicalInput.calcType === 'sawn_timber' ? null : canonicalInput.girthIn,
    widthIn: canonicalInput.calcType === 'sawn_timber' ? canonicalInput.widthIn : null,
    thicknessIn: canonicalInput.calcType === 'sawn_timber' ? canonicalInput.thicknessIn : null,
    taperFactor:
      canonicalInput.calcType === 'standing_tree'
        ? (canonicalInput.taperFactor ?? DEFAULT_TAPER_FACTOR)
        : DEFAULT_TAPER_FACTOR,
    quantity: canonicalInput.quantity,
    ratePerCft: canonicalInput.ratePerCft ?? 0,
    inputSource: meta.inputSource ?? 'manual',
    rawTranscript: meta.rawTranscript ?? null,
  };

  return {
    valid: true,
    canonicalInput,
    lotItemInput,
    result: calcRes.value,
  };
}

export function formatItemDimensions(
  item: Pick<
    LotItemInput,
    'calcType' | 'unitSystem' | 'lengthFt' | 'girthIn' | 'widthIn' | 'thicknessIn' | 'taperFactor'
  >,
  labels: DimensionUnitLabels,
): string {
  const isMetric = item.unitSystem === 'metric';
  const lengthStr = isMetric
    ? `${formatCleanNumber(feetToMeters(item.lengthFt), 2)} ${labels.m}`
    : `${formatCleanNumber(item.lengthFt, 2)} ${labels.ft}`;

  if (item.calcType === 'sawn_timber') {
    const w = item.widthIn ?? 0;
    const t = item.thicknessIn ?? 0;
    const wStr = isMetric
      ? `${formatCleanNumber(inchesToCm(w), 1)} ${labels.cm}`
      : `${formatCleanNumber(w, 2)} ${labels.in}`;
    const tStr = isMetric
      ? `${formatCleanNumber(inchesToCm(t), 1)} ${labels.cm}`
      : `${formatCleanNumber(t, 2)} ${labels.in}`;
    return `${lengthStr} × ${wStr} × ${tStr}`;
  }

  const g = item.girthIn ?? 0;
  const gStr = isMetric
    ? `${formatCleanNumber(inchesToCm(g), 1)} ${labels.cm}`
    : `${formatCleanNumber(g, 2)} ${labels.in}`;

  if (
    item.calcType === 'standing_tree' &&
    item.taperFactor !== undefined &&
    item.taperFactor < 1.0
  ) {
    return `${lengthStr} × ${gStr} (${labels.taperPrefix} ${item.taperFactor.toFixed(2)})`;
  }

  return `${lengthStr} × ${gStr}`;
}
```

Create `mobile/src/features/lot/lotDraft.ts`:

```ts
import type { LotItemInput } from '../../db/types';
import { calculateVolume, validateCalcInput } from '../../domain/math';

export interface DraftLotItem {
  clientId: string;
  input: LotItemInput;
  volumeCft: number;
  amount: number;
}

export interface ActiveLotDraft {
  title: string;
  customerName: string;
  notes: string;
  items: DraftLotItem[];
}

export const EMPTY_LOT_DRAFT: ActiveLotDraft = {
  title: '',
  customerName: '',
  notes: '',
  items: [],
};

let clientIdCounter = 0;

export function createDraftClientId(): string {
  clientIdCounter += 1;
  return `draft-${Date.now()}-${clientIdCounter}`;
}

export function serializeLotDraft(draft: ActiveLotDraft): string {
  return JSON.stringify(draft);
}

function parseDraftItem(raw: unknown): DraftLotItem | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec['clientId'] !== 'string' || rec['clientId'].length === 0) {
    return null;
  }
  const rawInput = rec['input'];
  if (typeof rawInput !== 'object' || rawInput === null) {
    return null;
  }
  const inputRec = rawInput as Record<string, unknown>;
  const inputSource = inputRec['inputSource'];
  if (inputSource !== 'manual' && inputSource !== 'voice') {
    return null;
  }

  const validated = validateCalcInput(rawInput);
  if (!validated.ok) {
    return null;
  }
  const calc = calculateVolume(validated.value);
  if (!calc.ok) {
    return null;
  }

  const woodSpeciesId =
    typeof inputRec['woodSpeciesId'] === 'number' && Number.isInteger(inputRec['woodSpeciesId'])
      ? inputRec['woodSpeciesId']
      : null;
  const rawTranscript =
    typeof inputRec['rawTranscript'] === 'string' ? inputRec['rawTranscript'] : null;

  const normalized = validated.value;
  const cleanInput: LotItemInput = {
    calcType: normalized.calcType,
    woodSpeciesId,
    unitSystem: normalized.unitSystem,
    lengthFt: normalized.lengthFt,
    girthIn: normalized.calcType === 'sawn_timber' ? null : normalized.girthIn,
    widthIn: normalized.calcType === 'sawn_timber' ? normalized.widthIn : null,
    thicknessIn: normalized.calcType === 'sawn_timber' ? normalized.thicknessIn : null,
    taperFactor: normalized.calcType === 'standing_tree' ? normalized.taperFactor : 1.0,
    quantity: normalized.quantity,
    ratePerCft: normalized.ratePerCft,
    inputSource,
    rawTranscript,
  };

  return {
    clientId: rec['clientId'],
    input: cleanInput,
    volumeCft: calc.value.totalCft,
    amount: calc.value.amount,
  };
}

export function parseLotDraft(raw: string | null): ActiveLotDraft {
  if (!raw) {
    return { ...EMPTY_LOT_DRAFT, items: [] };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { ...EMPTY_LOT_DRAFT, items: [] };
    }
    const rec = parsed as Record<string, unknown>;
    const title = typeof rec['title'] === 'string' ? rec['title'] : '';
    const customerName = typeof rec['customerName'] === 'string' ? rec['customerName'] : '';
    const notes = typeof rec['notes'] === 'string' ? rec['notes'] : '';
    const rawItems = Array.isArray(rec['items']) ? rec['items'] : [];
    const items: DraftLotItem[] = [];
    for (const item of rawItems) {
      const validItem = parseDraftItem(item);
      if (validItem) {
        items.push(validItem);
      }
    }
    return { title, customerName, notes, items };
  } catch {
    return { ...EMPTY_LOT_DRAFT, items: [] };
  }
}

export function applyRateToAllDraftItems(
  items: ReadonlyArray<DraftLotItem>,
  ratePerCft: number,
): DraftLotItem[] {
  if (!Number.isFinite(ratePerCft) || ratePerCft < 0) {
    throw new RangeError('Rate per CFT must be a finite non-negative number');
  }
  return items.map((item) => ({
    ...item,
    input: {
      ...item.input,
      ratePerCft,
    },
    amount: item.volumeCft * ratePerCft,
  }));
}

export function buildDefaultLotTitle(prefix: string, date: Date = new Date()): string {
  const isoDate = date.toISOString().slice(0, 10);
  return `${prefix} · ${isoDate}`;
}
```

- [ ] **Step 4: Run tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest src/features/calculator/__tests__/calculatorForm.test.ts src/features/lot/__tests__/lotDraft.test.ts
npm run typecheck
```

Expected: All tests pass, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 2**

```bash
git add mobile/src/features/calculator/calculatorForm.ts mobile/src/features/calculator/__tests__/calculatorForm.test.ts mobile/src/features/lot/lotDraft.ts mobile/src/features/lot/__tests__/lotDraft.test.ts
git commit -m "feat(domain): add pure calculator form parser and active lot draft helpers"
```

---

### Task 3: `SettingsContext`, `LotCartContext` & Reusable UI Primitives (`SegmentedControl`, `NumericField`)

**Files:**
- Create: `mobile/src/state/SettingsContext.tsx`
- Create: `mobile/src/state/LotCartContext.tsx`
- Create: `mobile/src/components/SegmentedControl.tsx`
- Create: `mobile/src/components/NumericField.tsx`
- Test: `mobile/src/state/__tests__/LotCartContext.test.tsx`

**Interfaces:**
- Consumes: `getAllSettings`, `getSetting`, `setSetting`, `deleteSetting`, `createLotWithItems`, `LotItemInput`, `LotWithItems` from `../db`; `aggregateLotTotals`, `calculateVolume`, `validateCalcInput`, `CurrencyCode`, `LotTotals`, `UnitSystem` from `../domain/math`; `LIGHT_COLORS`, `DARK_COLORS`, `ThemeColors`, `ThemePreference`, `SPACING`, `RADIUS` from `../theme`; `i18n`, `AppLanguage` from `../i18n`; `lotDraft.ts` helpers
- Produces:
  - `mobile/src/state/SettingsContext.tsx`: `SettingsProvider`, `useSettings`
  - `mobile/src/state/LotCartContext.tsx`: `LotCartProvider`, `useLotCart`
  - `mobile/src/components/SegmentedControl.tsx`: `SegmentedControl<T>`
  - `mobile/src/components/NumericField.tsx`: `NumericField`

- [ ] **Step 1: Write failing test for `LotCartContext` hydration, draft backup, add/update/remove, and atomic save**

Create `mobile/src/state/__tests__/LotCartContext.test.tsx`:

```tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { SQLiteExecutor } from '../../db';
import { formatCft } from '../../domain/math';
import { LotCartProvider, useLotCart } from '../LotCartContext';

const mockGetSetting = jest.fn<Promise<string | null>, [SQLiteExecutor, string]>();
const mockSetSetting = jest.fn<Promise<void>, [SQLiteExecutor, string, string]>();
const mockDeleteSetting = jest.fn<Promise<boolean>, [SQLiteExecutor, string]>();
const mockCreateLotWithItems = jest.fn();

const fakeDb = {} as SQLiteExecutor;

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => fakeDb,
}));

jest.mock('../../db', () => ({
  getSetting: (...args: [SQLiteExecutor, string]) => mockGetSetting(...args),
  setSetting: (...args: [SQLiteExecutor, string, string]) => mockSetSetting(...args),
  deleteSetting: (...args: [SQLiteExecutor, string]) => mockDeleteSetting(...args),
  createLotWithItems: (...args: unknown[]) => mockCreateLotWithItems(...args),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <LotCartProvider>{children}</LotCartProvider>;
}

describe('state/LotCartContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSetting.mockResolvedValue(null);
    mockSetSetting.mockResolvedValue();
    mockDeleteSetting.mockResolvedValue(true);
  });

  it('adds items, calculates live totals, persists draft JSON, and saves atomically', async () => {
    mockCreateLotWithItems.mockResolvedValue({
      id: 42,
      title: 'Lot · 2026-11-28',
      customerName: 'Rahim',
      notes: '',
      currencyCode: 'INR',
      totalCft: 16000 / 2304,
      totalCbm: (16000 / 2304) * 0.0283168466,
      totalAmount: (16000 / 2304) * 1000,
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
      items: [],
    });

    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    await act(async () => {
      result.current.addItem({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
        ratePerCft: 1000,
        inputSource: 'manual',
      });
    });

    expect(result.current.itemCount).toBe(1);
    expect(formatCft(result.current.totals.totalCft)).toBe('6.94');
    expect(mockSetSetting).toHaveBeenCalledWith(fakeDb, 'active_lot_draft', expect.any(String));

    await act(async () => {
      result.current.setMetadata({ customerName: 'Rahim' });
    });

    let savedId = 0;
    await act(async () => {
      const saved = await result.current.saveLot('INR', 'Lot');
      savedId = saved.id;
    });

    expect(savedId).toBe(42);
    expect(mockCreateLotWithItems).toHaveBeenCalledTimes(1);
    expect(mockDeleteSetting).toHaveBeenCalledWith(fakeDb, 'active_lot_draft');
    expect(result.current.itemCount).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/state/__tests__/LotCartContext.test.tsx
```

Expected: FAIL — cannot find module `../LotCartContext`.

- [ ] **Step 3: Implement `SettingsContext.tsx`, `LotCartContext.tsx`, `SegmentedControl.tsx`, and `NumericField.tsx`**

Create `mobile/src/state/SettingsContext.tsx`:

```tsx
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { getAllSettings, setSetting } from '../db';
import type { CurrencyCode, UnitSystem } from '../domain/math';
import i18n, { type AppLanguage } from '../i18n';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors, type ThemePreference } from '../theme';

export interface SettingsContextValue {
  hydrated: boolean;
  language: AppLanguage;
  theme: ThemePreference;
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  isDark: boolean;
  colors: ThemeColors;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setUnitSystem: (unit: UnitSystem) => Promise<void>;
  setCurrencyCode: (currency: CurrencyCode) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function parseLanguage(val: string | undefined): AppLanguage {
  return val === 'bn' ? 'bn' : 'en';
}

function parseTheme(val: string | undefined): ThemePreference {
  if (val === 'light' || val === 'dark') {
    return val;
  }
  return 'system';
}

function parseUnitSystem(val: string | undefined): UnitSystem {
  return val === 'metric' ? 'metric' : 'imperial';
}

function parseCurrency(val: string | undefined): CurrencyCode {
  return val === 'BDT' ? 'BDT' : 'INR';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useColorScheme();

  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguageState] = useState<AppLanguage>('en');
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [unitSystem, setUnitSystemState] = useState<UnitSystem>('imperial');
  const [currencyCode, setCurrencyCodeState] = useState<CurrencyCode>('INR');

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const all = await getAllSettings(db);
        if (!active) return;

        const nextLang = parseLanguage(all['language']);
        const nextTheme = parseTheme(all['theme']);
        const nextUnit = parseUnitSystem(all['unit_system']);
        const nextCurrency = parseCurrency(all['currency_code']);

        setLanguageState(nextLang);
        setThemeState(nextTheme);
        setUnitSystemState(nextUnit);
        setCurrencyCodeState(nextCurrency);
        await i18n.changeLanguage(nextLang);
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [db]);

  const setLanguage = useCallback(
    async (next: AppLanguage) => {
      setLanguageState(next);
      await i18n.changeLanguage(next);
      await setSetting(db, 'language', next);
    },
    [db],
  );

  const setTheme = useCallback(
    async (next: ThemePreference) => {
      setThemeState(next);
      await setSetting(db, 'theme', next);
    },
    [db],
  );

  const setUnitSystem = useCallback(
    async (next: UnitSystem) => {
      setUnitSystemState(next);
      await setSetting(db, 'unit_system', next);
    },
    [db],
  );

  const setCurrencyCode = useCallback(
    async (next: CurrencyCode) => {
      setCurrencyCodeState(next);
      await setSetting(db, 'currency_code', next);
    },
    [db],
  );

  const isDark = theme === 'dark' || (theme === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<SettingsContextValue>(
    () => ({
      hydrated,
      language,
      theme,
      unitSystem,
      currencyCode,
      isDark,
      colors,
      setLanguage,
      setTheme,
      setUnitSystem,
      setCurrencyCode,
    }),
    [
      hydrated,
      language,
      theme,
      unitSystem,
      currencyCode,
      isDark,
      colors,
      setLanguage,
      setTheme,
      setUnitSystem,
      setCurrencyCode,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}
```

Create `mobile/src/state/LotCartContext.tsx`:

```tsx
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  createLotWithItems,
  deleteSetting,
  getSetting,
  type LotItemInput,
  LotValidationError,
  type LotWithItems,
  setSetting,
} from '../db';
import {
  aggregateLotTotals,
  calculateVolume,
  type CurrencyCode,
  type LotTotals,
  validateCalcInput,
} from '../domain/math';
import {
  type ActiveLotDraft,
  applyRateToAllDraftItems,
  buildDefaultLotTitle,
  createDraftClientId,
  type DraftLotItem,
  EMPTY_LOT_DRAFT,
  parseLotDraft,
  serializeLotDraft,
} from '../features/lot/lotDraft';

export interface LotCartContextValue {
  hydrated: boolean;
  draft: ActiveLotDraft;
  totals: LotTotals;
  itemCount: number;
  addItem: (item: LotItemInput) => DraftLotItem;
  updateItem: (clientId: string, item: LotItemInput) => void;
  removeItem: (clientId: string) => void;
  setMetadata: (patch: Partial<Pick<ActiveLotDraft, 'title' | 'customerName' | 'notes'>>) => void;
  applyRateToAll: (ratePerCft: number) => void;
  clearCart: () => Promise<void>;
  saveLot: (currencyCode: CurrencyCode, defaultTitlePrefix: string) => Promise<LotWithItems>;
}

const LotCartContext = createContext<LotCartContextValue | null>(null);

function computeDraftItem(clientId: string, item: LotItemInput): DraftLotItem {
  const validated = validateCalcInput(item);
  if (!validated.ok) {
    throw new LotValidationError('Invalid lot item measurement', validated.errors);
  }
  const calc = calculateVolume(validated.value);
  if (!calc.ok) {
    throw new LotValidationError('Invalid lot item measurement', calc.errors);
  }
  return {
    clientId,
    input: {
      ...item,
      ratePerCft: validated.value.ratePerCft,
      taperFactor:
        validated.value.calcType === 'standing_tree' ? validated.value.taperFactor : 1.0,
    },
    volumeCft: calc.value.totalCft,
    amount: calc.value.amount,
  };
}

export function LotCartProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState<ActiveLotDraft>({ ...EMPTY_LOT_DRAFT, items: [] });

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const raw = await getSetting(db, 'active_lot_draft');
        if (!active) return;
        setDraft(parseLotDraft(raw));
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [db]);

  const persistDraft = useCallback(
    (next: ActiveLotDraft) => {
      const isEmpty =
        next.items.length === 0 &&
        next.title.trim().length === 0 &&
        next.customerName.trim().length === 0 &&
        next.notes.trim().length === 0;
      if (isEmpty) {
        void deleteSetting(db, 'active_lot_draft');
      } else {
        void setSetting(db, 'active_lot_draft', serializeLotDraft(next));
      }
    },
    [db],
  );

  const addItem = useCallback(
    (item: LotItemInput): DraftLotItem => {
      const created = computeDraftItem(createDraftClientId(), item);
      setDraft((prev) => {
        const next: ActiveLotDraft = { ...prev, items: [...prev.items, created] };
        persistDraft(next);
        return next;
      });
      return created;
    },
    [persistDraft],
  );

  const updateItem = useCallback(
    (clientId: string, item: LotItemInput) => {
      const updated = computeDraftItem(clientId, item);
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: prev.items.map((existing) => (existing.clientId === clientId ? updated : existing)),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const removeItem = useCallback(
    (clientId: string) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: prev.items.filter((existing) => existing.clientId !== clientId),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const setMetadata = useCallback(
    (patch: Partial<Pick<ActiveLotDraft, 'title' | 'customerName' | 'notes'>>) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = { ...prev, ...patch };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const applyRateToAll = useCallback(
    (ratePerCft: number) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: applyRateToAllDraftItems(prev.items, ratePerCft),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const clearCart = useCallback(async () => {
    setDraft({ ...EMPTY_LOT_DRAFT, items: [] });
    await deleteSetting(db, 'active_lot_draft');
  }, [db]);

  const saveLot = useCallback(
    async (currencyCode: CurrencyCode, defaultTitlePrefix: string): Promise<LotWithItems> => {
      const title = draft.title.trim() || buildDefaultLotTitle(defaultTitlePrefix);
      const saved = await createLotWithItems(
        db,
        {
          title,
          customerName: draft.customerName,
          notes: draft.notes,
          currencyCode,
        },
        draft.items.map((item) => item.input),
      );
      setDraft({ ...EMPTY_LOT_DRAFT, items: [] });
      await deleteSetting(db, 'active_lot_draft');
      return saved;
    },
    [db, draft],
  );

  const totals = useMemo(
    () =>
      aggregateLotTotals(
        draft.items.map((item) => ({
          quantity: item.input.quantity,
          volumeCft: item.volumeCft,
          amount: item.amount,
        })),
      ),
    [draft.items],
  );

  const value = useMemo<LotCartContextValue>(
    () => ({
      hydrated,
      draft,
      totals,
      itemCount: draft.items.length,
      addItem,
      updateItem,
      removeItem,
      setMetadata,
      applyRateToAll,
      clearCart,
      saveLot,
    }),
    [
      hydrated,
      draft,
      totals,
      addItem,
      updateItem,
      removeItem,
      setMetadata,
      applyRateToAll,
      clearCart,
      saveLot,
    ],
  );

  return <LotCartContext.Provider value={value}>{children}</LotCartContext.Provider>;
}

export function useLotCart(): LotCartContextValue {
  const ctx = useContext(LotCartContext);
  if (!ctx) {
    throw new Error('useLotCart must be used within LotCartProvider');
  }
  return ctx;
}
```

Create `mobile/src/components/SegmentedControl.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RADIUS, SPACING, type ThemeColors } from '../theme';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  testID?: string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  colors: ThemeColors;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  colors,
}: SegmentedControlProps<T>) {
  return (
    <View
      style={[
        styles.track,
        { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
      ]}
      accessibilityRole="radiogroup"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={option.testID}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              selected && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: selected ? colors.primaryText : colors.text },
                selected && styles.labelSelected,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  option: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  labelSelected: {
    fontWeight: '700',
  },
});
```

Create `mobile/src/components/NumericField.tsx`:

```tsx
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { RADIUS, SPACING, type ThemeColors } from '../theme';

interface NumericFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  unit?: string;
  placeholder?: string;
  error?: string;
  keyboardType?: 'decimal-pad' | 'number-pad';
  colors: ThemeColors;
  testID?: string;
}

export function NumericField({
  label,
  value,
  onChangeText,
  onBlur,
  unit,
  placeholder = '0',
  error,
  keyboardType = 'decimal-pad',
  colors,
  testID,
}: NumericFieldProps) {
  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      >
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          returnKeyType="done"
          accessibilityLabel={label}
          style={[styles.input, { color: colors.text }]}
        />
        {unit ? <Text style={[styles.unit, { color: colors.textMuted }]}>{unit}</Text> : null}
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: colors.danger }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    paddingVertical: SPACING.sm,
  },
  unit: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
});
```

- [ ] **Step 4: Run tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest src/state/__tests__/LotCartContext.test.tsx
npm run typecheck
```

Expected: PASS, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 3**

```bash
git add mobile/src/state/ mobile/src/components/
git commit -m "feat(state): add SettingsContext, LotCartContext with SQLite draft backup, and UI primitives"
```

---

### Task 4: Calculator UI Components, Calculator Screen & RNTL Component Tests (TDD)

**Files:**
- Create: `mobile/src/features/calculator/LiveResultCard.tsx`
- Create: `mobile/src/features/calculator/SpeciesPicker.tsx`
- Create: `mobile/src/features/calculator/MeasurementForm.tsx`
- Modify: `mobile/app/(tabs)/index.tsx`
- Test: `mobile/src/features/calculator/__tests__/MeasurementForm.test.tsx`

**Interfaces:**
- Consumes: `evaluateMeasurementForm`, `createEmptyMeasurementDraft`, `lotItemToFormDraft` from `./calculatorForm`; `SegmentedControl`, `NumericField` from `../../components/`; `useSettings`, `useLotCart` from `../../state/`; `listSpecies`, `WoodSpecies`, `LotItemInput`, `LotItemRecord` from `../../db`; `formatCft`, `formatCbm`, `formatCurrency` from `../../domain/math`; `LIGHT_COLORS`, `ThemeColors`, `formatCurrencySymbol` from `../../theme`
- Produces:
  - `LiveResultCard`, `SpeciesPicker`, `MeasurementForm` (reusable by Task 5/6 `EditItemModal`)
  - Complete Calculator screen at `mobile/app/(tabs)/index.tsx`

- [ ] **Step 1: Write failing RNTL v14 component tests for `MeasurementForm`**

Create `mobile/src/features/calculator/__tests__/MeasurementForm.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { LotItemInput, WoodSpecies } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { MeasurementForm } from '../MeasurementForm';

const MOCK_SPECIES: WoodSpecies[] = [
  { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1200, isFavorite: true },
  { id: 2, nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 0, isFavorite: false },
];

describe('features/calculator/MeasurementForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('computes Round Log 40 in x 10 ft live as 6.94 CFT and 0.197 CBM and submits LotItemInput', async () => {
    const onSubmit = jest.fn<void, [LotItemInput]>();

    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={onSubmit}
        />
      </I18nextProvider>,
    );

    const submitBtn = screen.getByTestId('measurement-submit-btn');
    expect(submitBtn.props.accessibilityState?.disabled).toBe(true);

    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');

    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('6.94');
    expect(screen.getByTestId('live-cbm-value')).toHaveTextContent('0.197');
    expect(screen.getByTestId('measurement-submit-btn').props.accessibilityState?.disabled).toBe(
      false,
    );

    await fireEvent.press(screen.getByTestId('measurement-submit-btn'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      calcType: 'round_log',
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      quantity: 1,
      inputSource: 'manual',
    });
  });

  it('disables submit and displays inline validation error for zero or invalid dimensions', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.changeText(screen.getByTestId('field-length-major'), '0');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');

    expect(screen.getByTestId('measurement-submit-btn').props.accessibilityState?.disabled).toBe(
      true,
    );
    expect(screen.getByText('Must be greater than 0')).toBeTruthy();
  });

  it('switches to Sawn Timber (10 ft x 6 in x 2 in x 4 pcs -> 3.33 CFT) and Standing Tree taper presets', async () => {
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="INR"
          language="en"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    await fireEvent.press(screen.getByTestId('mode-sawn_timber'));
    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-width'), '6');
    await fireEvent.changeText(screen.getByTestId('field-thickness'), '2');
    await fireEvent.changeText(screen.getByTestId('field-quantity'), '4');

    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('3.33');

    await fireEvent.press(screen.getByTestId('mode-standing_tree'));
    await fireEvent.changeText(screen.getByTestId('field-length-major'), '10');
    await fireEvent.changeText(screen.getByTestId('field-girth-minor'), '40');
    await fireEvent.changeText(screen.getByTestId('field-quantity'), '1');
    await fireEvent.press(screen.getByTestId('taper-preset-0.85'));

    // 6.9444 * 0.85 = 5.9027 -> 5.90 CFT
    expect(screen.getByTestId('live-cft-value')).toHaveTextContent('5.90');
  });

  it('renders Bengali labels immediately when language switches to bn', async () => {
    await i18n.changeLanguage('bn');
    await render(
      <I18nextProvider i18n={i18n}>
        <MeasurementForm
          unitSystem="imperial"
          currencyCode="BDT"
          language="bn"
          speciesList={MOCK_SPECIES}
          colors={LIGHT_COLORS}
          onSubmit={jest.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('গোল কাঠ')).toBeTruthy();
    expect(screen.getByText('সেগুন')).toBeTruthy();
    expect(screen.getByText('লটে যোগ করুন')).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/features/calculator/__tests__/MeasurementForm.test.tsx
```

Expected: FAIL — cannot find module `../MeasurementForm`.

- [ ] **Step 3: Implement `LiveResultCard.tsx`, `SpeciesPicker.tsx`, `MeasurementForm.tsx`, and `app/(tabs)/index.tsx`**

Create `mobile/src/features/calculator/LiveResultCard.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import {
  type CalcResult,
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
} from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LiveResultCardProps {
  result: CalcResult | null;
  quantity: number;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
}

export function LiveResultCard({
  result,
  quantity,
  currencyCode,
  colors,
}: LiveResultCardProps) {
  const { t } = useTranslation();
  const cftText = formatCft(result?.totalCft ?? 0);
  const cbmText = formatCbm(result?.totalCbm ?? 0);
  const symbol = formatCurrencySymbol(currencyCode);
  const showAmount = result !== null && result.amount > 0;
  const showPerPiece = result !== null && quantity > 1;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.primary, borderColor: colors.primary },
      ]}
    >
      <Text style={[styles.caption, { color: colors.primaryText }]}>
        {t('calc.result.totalVolume')}
      </Text>
      <View style={styles.mainRow}>
        <View style={styles.metricBlock}>
          <Text
            testID="live-cft-value"
            style={[styles.primaryValue, { color: colors.primaryText }]}
          >
            {cftText}
          </Text>
          <Text style={[styles.unitLabel, { color: colors.primaryText }]}>{t('common.cft')}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.metricBlock}>
          <Text
            testID="live-cbm-value"
            style={[styles.secondaryValue, { color: colors.primaryText }]}
          >
            {cbmText}
          </Text>
          <Text style={[styles.unitLabel, { color: colors.primaryText }]}>{t('common.cbm')}</Text>
        </View>
      </View>

      {showPerPiece || showAmount ? (
        <View style={styles.footerRow}>
          {showPerPiece ? (
            <Text style={[styles.footerText, { color: colors.primaryText }]}>
              {t('calc.result.perPiece', { cft: formatCft(result.unitCft) })}
            </Text>
          ) : (
            <View />
          )}
          {showAmount ? (
            <Text
              testID="live-amount-value"
              style={[styles.amountText, { color: colors.primaryText }]}
            >
              {symbol}
              {formatCurrency(result.amount)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.85,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  metricBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  primaryValue: {
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  secondaryValue: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unitLabel: {
    fontSize: 13,
    fontWeight: '700',
    opacity: 0.9,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginHorizontal: SPACING.sm,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.22)',
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.9,
    fontVariant: ['tabular-nums'],
  },
  amountText: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
```

Create `mobile/src/features/calculator/SpeciesPicker.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WoodSpecies } from '../../db';
import type { AppLanguage } from '../../i18n';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';

interface SpeciesPickerProps {
  speciesList: ReadonlyArray<WoodSpecies>;
  selectedSpeciesId: number | null;
  language: AppLanguage;
  colors: ThemeColors;
  onSelect: (species: WoodSpecies | null) => void;
}

export function SpeciesPicker({
  speciesList,
  selectedSpeciesId,
  language,
  colors,
  onSelect,
}: SpeciesPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{t('calc.fields.species')}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <Pressable
          onPress={() => onSelect(null)}
          style={[
            styles.chip,
            {
              backgroundColor:
                selectedSpeciesId === null ? colors.secondary : colors.surface,
              borderColor:
                selectedSpeciesId === null ? colors.secondary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              { color: selectedSpeciesId === null ? '#FFFFFF' : colors.text },
            ]}
          >
            {t('common.none')}
          </Text>
        </Pressable>

        {speciesList.map((species) => {
          const active = selectedSpeciesId === species.id;
          const displayName = language === 'bn' ? species.nameBn : species.nameEn;
          return (
            <Pressable
              key={species.id}
              onPress={() => onSelect(species)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.secondary : colors.surface,
                  borderColor: active ? colors.secondary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? '#FFFFFF' : colors.text }]}>
                {displayName}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: SPACING.xs,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  row: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
```

Create `mobile/src/features/calculator/MeasurementForm.tsx`:

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NumericField } from '../../components/NumericField';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotItemInput, LotItemRecord, WoodSpecies } from '../../db';
import type { CalcType, CurrencyCode, UnitSystem } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import {
  createEmptyMeasurementDraft,
  evaluateMeasurementForm,
  lotItemToFormDraft,
  type MeasurementFormDraft,
  type MeasurementFormField,
  normalizeNumericInput,
} from './calculatorForm';
import { LiveResultCard } from './LiveResultCard';
import { SpeciesPicker } from './SpeciesPicker';

const TAPER_PRESETS = ['1.00', '0.90', '0.85', '0.80', '0.70'] as const;

interface MeasurementFormProps {
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  initialItem?: LotItemInput | LotItemRecord;
  submitLabel?: string;
  resetDimensionsAfterSubmit?: boolean;
  onSubmit: (item: LotItemInput) => void;
}

export function MeasurementForm({
  unitSystem,
  currencyCode,
  language,
  speciesList,
  colors,
  initialItem,
  submitLabel,
  resetDimensionsAfterSubmit = false,
  onSubmit,
}: MeasurementFormProps) {
  const { t } = useTranslation();

  const [draft, setDraft] = useState<MeasurementFormDraft>(() =>
    initialItem
      ? lotItemToFormDraft(initialItem)
      : createEmptyMeasurementDraft('round_log', unitSystem),
  );
  const [touched, setTouched] = useState<Partial<Record<MeasurementFormField, boolean>>>({});

  // Sync external unit system toggle when creating a new item (not editing an existing row)
  useEffect(() => {
    if (!initialItem) {
      setDraft((prev) =>
        prev.unitSystem === unitSystem ? prev : { ...prev, unitSystem },
      );
    }
  }, [unitSystem, initialItem]);

  const evaluation = useMemo(
    () =>
      evaluateMeasurementForm(draft, {
        inputSource: initialItem?.inputSource ?? 'manual',
        rawTranscript: initialItem?.rawTranscript ?? null,
      }),
    [draft, initialItem?.inputSource, initialItem?.rawTranscript],
  );

  const updateField = (field: MeasurementFormField, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const getFieldError = (field: MeasurementFormField): string | undefined => {
    if (evaluation.valid) return undefined;
    const descriptor = evaluation.fieldErrors[field];
    if (!descriptor) return undefined;
    const rawValue = draft[field];
    const shouldShow = Boolean(touched[field]) || rawValue.trim().length > 0;
    if (!shouldShow) return undefined;
    return t(descriptor.key, descriptor.params);
  };

  const handleModeChange = (nextMode: CalcType) => {
    setDraft((prev) => ({ ...prev, calcType: nextMode }));
    setTouched({});
  };

  const handleStepQuantity = (delta: number) => {
    const current = Number(normalizeNumericInput(draft.quantity));
    const safeCurrent = Number.isInteger(current) && current >= 1 ? current : 1;
    const next = Math.min(9999, Math.max(1, safeCurrent + delta));
    updateField('quantity', String(next));
  };

  const handleSelectSpecies = (species: WoodSpecies | null) => {
    setDraft((prev) => ({
      ...prev,
      woodSpeciesId: species ? species.id : null,
      ratePerCft:
        species && species.defaultRatePerCft > 0 && prev.ratePerCft.trim().length === 0
          ? String(species.defaultRatePerCft)
          : prev.ratePerCft,
    }));
  };

  const handleClear = () => {
    setDraft((prev) =>
      createEmptyMeasurementDraft(prev.calcType, prev.unitSystem, {
        woodSpeciesId: prev.woodSpeciesId,
        ratePerCft: prev.ratePerCft,
      }),
    );
    setTouched({});
  };

  const handleSubmit = () => {
    if (!evaluation.valid) return;
    onSubmit(evaluation.lotItemInput);
    if (resetDimensionsAfterSubmit) {
      handleClear();
    }
  };

  const isImperial = draft.unitSystem === 'imperial';
  const majorUnit = isImperial ? t('units.ft') : t('units.m');
  const minorUnit = isImperial ? t('units.in') : t('units.cm');
  const currencySymbol = formatCurrencySymbol(currencyCode);
  const parsedQty = Number(normalizeNumericInput(draft.quantity));

  const modeOptions = [
    { value: 'round_log' as const, label: t('calc.modes.roundLog'), testID: 'mode-round_log' },
    { value: 'sawn_timber' as const, label: t('calc.modes.sawnTimber'), testID: 'mode-sawn_timber' },
    {
      value: 'standing_tree' as const,
      label: t('calc.modes.standingTree'),
      testID: 'mode-standing_tree',
    },
  ];

  return (
    <View style={styles.container}>
      <SegmentedControl
        options={modeOptions}
        value={draft.calcType}
        onChange={handleModeChange}
        colors={colors}
      />

      <LiveResultCard
        result={evaluation.valid ? evaluation.result : null}
        quantity={Number.isInteger(parsedQty) && parsedQty > 0 ? parsedQty : 1}
        currencyCode={currencyCode}
        colors={colors}
      />

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {/* Length / Usable Height */}
        <Text style={[styles.groupTitle, { color: colors.text }]}>
          {draft.calcType === 'standing_tree'
            ? t('calc.fields.usableHeight')
            : t('calc.fields.length')}
        </Text>
        <View style={styles.row}>
          <NumericField
            testID="field-length-major"
            label={majorUnit}
            unit={majorUnit}
            value={draft.lengthMajor}
            onChangeText={(v) => updateField('lengthMajor', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, lengthMajor: true }))}
            error={getFieldError('lengthMajor')}
            colors={colors}
          />
          <NumericField
            testID="field-length-minor"
            label={minorUnit}
            unit={minorUnit}
            value={draft.lengthMinor}
            onChangeText={(v) => updateField('lengthMinor', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, lengthMinor: true }))}
            error={getFieldError('lengthMinor')}
            colors={colors}
          />
        </View>

        {/* Mode-specific dimensions */}
        {draft.calcType === 'sawn_timber' ? (
          <View style={styles.row}>
            <NumericField
              testID="field-width"
              label={t('calc.fields.width')}
              unit={minorUnit}
              value={draft.widthInput}
              onChangeText={(v) => updateField('widthInput', v)}
              onBlur={() => setTouched((prev) => ({ ...prev, widthInput: true }))}
              error={getFieldError('widthInput')}
              colors={colors}
            />
            <NumericField
              testID="field-thickness"
              label={t('calc.fields.thickness')}
              unit={minorUnit}
              value={draft.thicknessInput}
              onChangeText={(v) => updateField('thicknessInput', v)}
              onBlur={() => setTouched((prev) => ({ ...prev, thicknessInput: true }))}
              error={getFieldError('thicknessInput')}
              colors={colors}
            />
          </View>
        ) : (
          <>
            <Text style={[styles.groupTitle, { color: colors.text }]}>
              {draft.calcType === 'standing_tree'
                ? t('calc.fields.breastGirth')
                : t('calc.fields.girth')}
            </Text>
            <View style={styles.row}>
              <NumericField
                testID="field-girth-major"
                label={majorUnit}
                unit={majorUnit}
                value={draft.girthMajor}
                onChangeText={(v) => updateField('girthMajor', v)}
                onBlur={() => setTouched((prev) => ({ ...prev, girthMajor: true }))}
                error={getFieldError('girthMajor')}
                colors={colors}
              />
              <NumericField
                testID="field-girth-minor"
                label={minorUnit}
                unit={minorUnit}
                value={draft.girthMinor}
                onChangeText={(v) => updateField('girthMinor', v)}
                onBlur={() => setTouched((prev) => ({ ...prev, girthMinor: true }))}
                error={getFieldError('girthMinor')}
                colors={colors}
              />
            </View>
          </>
        )}

        {/* Standing tree taper factor */}
        {draft.calcType === 'standing_tree' ? (
          <View style={styles.taperSection}>
            <NumericField
              testID="field-taper"
              label={t('calc.fields.taperFactor')}
              value={draft.taperFactor}
              onChangeText={(v) => updateField('taperFactor', v)}
              onBlur={() => setTouched((prev) => ({ ...prev, taperFactor: true }))}
              placeholder="1.00"
              error={getFieldError('taperFactor')}
              colors={colors}
            />
            <View style={styles.presetRow}>
              {TAPER_PRESETS.map((preset) => {
                const active = normalizeNumericInput(draft.taperFactor) === preset;
                return (
                  <Pressable
                    key={preset}
                    testID={`taper-preset-${preset}`}
                    onPress={() => updateField('taperFactor', preset)}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: active ? colors.secondary : colors.surfaceMuted,
                        borderColor: active ? colors.secondary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Quantity stepper + Rate */}
        <View style={styles.row}>
          <View style={styles.qtyColumn}>
            <Text style={[styles.qtyLabel, { color: colors.textMuted }]}>
              {draft.calcType === 'standing_tree'
                ? t('calc.fields.trees')
                : t('calc.fields.quantity')}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
                onPress={() => handleStepQuantity(-1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>−</Text>
              </Pressable>
              <View style={styles.qtyInputWrap}>
                <NumericField
                  testID="field-quantity"
                  label=""
                  value={draft.quantity}
                  onChangeText={(v) => updateField('quantity', v)}
                  onBlur={() => setTouched((prev) => ({ ...prev, quantity: true }))}
                  keyboardType="number-pad"
                  placeholder="1"
                  error={getFieldError('quantity')}
                  colors={colors}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
                onPress={() => handleStepQuantity(1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>+</Text>
              </Pressable>
            </View>
          </View>

          <NumericField
            testID="field-rate"
            label={t('calc.fields.ratePerCft')}
            unit={`${currencySymbol}`}
            value={draft.ratePerCft}
            onChangeText={(v) => updateField('ratePerCft', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, ratePerCft: true }))}
            placeholder="0"
            error={getFieldError('ratePerCft')}
            colors={colors}
          />
        </View>

        <SpeciesPicker
          speciesList={speciesList}
          selectedSpeciesId={draft.woodSpeciesId}
          language={language}
          colors={colors}
          onSelect={handleSelectSpecies}
        />
      </View>

      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          onPress={handleClear}
          style={[
            styles.secondaryBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
            {t('common.clear')}
          </Text>
        </Pressable>

        <Pressable
          testID="measurement-submit-btn"
          accessibilityRole="button"
          accessibilityState={{ disabled: !evaluation.valid }}
          disabled={!evaluation.valid}
          onPress={handleSubmit}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: evaluation.valid ? colors.primary : colors.surfaceMuted,
              opacity: evaluation.valid ? 1 : 0.65,
            },
          ]}
        >
          <Text
            style={[
              styles.primaryBtnText,
              { color: evaluation.valid ? colors.primaryText : colors.textMuted },
            ]}
          >
            {submitLabel ?? t('calc.actions.addToLot')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: -SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
    alignItems: 'flex-start',
  },
  taperSection: {
    gap: SPACING.sm,
  },
  presetRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  presetChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  qtyColumn: {
    flex: 1,
  },
  qtyLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.xs,
  },
  stepBtn: {
    width: 40,
    height: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  stepBtnText: {
    fontSize: 20,
    fontWeight: '700',
  },
  qtyInputWrap: {
    flex: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  secondaryBtn: {
    minHeight: 50,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
```

Replace `mobile/app/(tabs)/index.tsx`:

```tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listSpecies, type LotItemInput, type WoodSpecies } from '@/src/db';
import { formatCft } from '@/src/domain/math';
import { MeasurementForm } from '@/src/features/calculator/MeasurementForm';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

export default function CalculatorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, currencyCode, colors, setLanguage, setUnitSystem } = useSettings();
  const { addItem } = useLotCart();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [lastAddedCft, setLastAddedCft] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listSpecies(db).then((rows) => {
        if (active) setSpeciesList(rows);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const handleAddToLot = (item: LotItemInput) => {
    const added = addItem(item);
    setLastAddedCft(formatCft(added.volumeCft));
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Text style={[styles.heading, { color: colors.text }]} numberOfLines={1}>
              {t('app.name')}
            </Text>
            <View style={styles.pillGroup}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void setUnitSystem(unitSystem === 'imperial' ? 'metric' : 'imperial')
                }
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.text }]}>
                  {unitSystem === 'imperial' ? t('units.imperial') : t('units.metric')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void setLanguage(language === 'en' ? 'bn' : 'en')}
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.primaryText }]}>
                  {language === 'en' ? 'বাংলা' : 'EN'}
                </Text>
              </Pressable>
            </View>
          </View>

          {lastAddedCft ? (
            <View
              style={[
                styles.banner,
                { backgroundColor: colors.successSurface, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.bannerText, { color: colors.text }]}>
                {t('calc.feedback.addedToLot', { cft: lastAddedCft })}
              </Text>
              <Pressable
                onPress={() => {
                  setLastAddedCft(null);
                  router.push('/(tabs)/lot');
                }}
              >
                <Text style={[styles.bannerLink, { color: colors.primary }]}>
                  {t('calc.actions.viewLot')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <MeasurementForm
            unitSystem={unitSystem}
            currencyCode={currencyCode}
            language={language}
            speciesList={speciesList}
            colors={colors}
            resetDimensionsAfterSubmit
            onSubmit={handleAddToLot}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xl * 2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  heading: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  pillGroup: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  quickPill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bannerLink: {
    fontSize: 13,
    fontWeight: '800',
  },
});
```

- [ ] **Step 4: Run tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest src/features/calculator/__tests__/MeasurementForm.test.tsx
npm run typecheck
```

Expected: All tests pass, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 4**

```bash
git add mobile/src/features/calculator/ mobile/app/(tabs)/index.tsx
git commit -m "feat(calculator): build live Round Log, Sawn Timber, and Standing Tree calculator screen"
```

---

### Task 5: Lot Cart UI (`LotSummaryCard`, `LotItemRow`, `EditItemModal`, `app/(tabs)/lot.tsx`)

**Files:**
- Create: `mobile/src/features/lot/LotSummaryCard.tsx`
- Create: `mobile/src/features/lot/LotItemRow.tsx`
- Create: `mobile/src/features/lot/EditItemModal.tsx`
- Modify: `mobile/app/(tabs)/lot.tsx`

**Interfaces:**
- Consumes: `MeasurementForm`, `formatItemDimensions`, `normalizeNumericInput` from `../calculator/`; `useLotCart`, `useSettings` from `../../state/`; `listSpecies`, `LotItemInput`, `LotItemRecord`, `WoodSpecies` from `../../db`; `formatCft`, `formatCbm`, `formatCurrency`, `CurrencyCode`, `LotTotals` from `../../domain/math`; `ThemeColors`, `formatCurrencySymbol`, `RADIUS`, `SPACING` from `../../theme`
- Produces:
  - Reusable `LotSummaryCard`, `LotItemRow`, `EditItemModal` (also consumed by Task 6 `app/lot/[id].tsx`)
  - Complete Active Lot Cart screen at `mobile/app/(tabs)/lot.tsx`

- [ ] **Step 1: Create `LotSummaryCard.tsx`, `LotItemRow.tsx`, and `EditItemModal.tsx`**

Create `mobile/src/features/lot/LotSummaryCard.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import {
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
  type LotTotals,
} from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LotSummaryCardProps {
  totals: LotTotals;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
}

export function LotSummaryCard({ totals, currencyCode, colors }: LotSummaryCardProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  return (
    <View style={[styles.card, { backgroundColor: colors.primary }]}>
      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalCft')}
          </Text>
          <Text style={[styles.bigValue, { color: colors.primaryText }]}>
            {formatCft(totals.totalCft)}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalCbm')}
          </Text>
          <Text style={[styles.bigValue, { color: colors.primaryText }]}>
            {formatCbm(totals.totalCbm)}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.pieces')}
          </Text>
          <Text style={[styles.smallValue, { color: colors.primaryText }]}>
            {totals.totalPieces}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalAmount')}
          </Text>
          <Text style={[styles.smallValue, { color: colors.primaryText }]}>
            {symbol}
            {formatCurrency(totals.totalAmount)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  grid: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cell: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  bigValue: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  smallValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
});
```

Create `mobile/src/features/lot/LotItemRow.tsx`:

```tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LotItemInput } from '../../db';
import { type CurrencyCode, formatCft, formatCurrency } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import { formatItemDimensions } from '../calculator/calculatorForm';

interface LotItemRowProps {
  index: number;
  item: Pick<
    LotItemInput,
    | 'calcType'
    | 'unitSystem'
    | 'lengthFt'
    | 'girthIn'
    | 'widthIn'
    | 'thicknessIn'
    | 'taperFactor'
    | 'quantity'
    | 'ratePerCft'
  >;
  volumeCft: number;
  amount: number;
  speciesName: string | null;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onEdit: () => void;
  onDelete: () => void;
}

export function LotItemRow({
  index,
  item,
  volumeCft,
  amount,
  speciesName,
  currencyCode,
  colors,
  onEdit,
  onDelete,
}: LotItemRowProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  const modeLabel =
    item.calcType === 'round_log'
      ? t('calc.modes.roundLog')
      : item.calcType === 'sawn_timber'
        ? t('calc.modes.sawnTimber')
        : t('calc.modes.standingTree');

  const dimensions = formatItemDimensions(item, {
    ft: t('units.ft'),
    in: t('units.in'),
    m: t('units.m'),
    cm: t('units.cm'),
    taperPrefix: t('lot.detail.taperTag', { value: '' }).trim(),
  });

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <Text style={[styles.indexText, { color: colors.textMuted }]}>#{index + 1}</Text>
          <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.badgeText, { color: colors.text }]}>{modeLabel}</Text>
          </View>
          {speciesName ? (
            <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.badgeText, { color: '#FFFFFF' }]}>{speciesName}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.iconActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.edit')}
            onPress={onEdit}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <MaterialCommunityIcons name="pencil-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.delete')}
            onPress={onDelete}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger} />
          </Pressable>
        </View>
      </View>

      <Text style={[styles.dimensions, { color: colors.text }]}>
        {dimensions} · {item.quantity} {t('common.pcs')}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={[styles.cftText, { color: colors.primary }]}>
          {formatCft(volumeCft)} {t('common.cft')}
        </Text>
        <View style={styles.priceGroup}>
          {(item.ratePerCft ?? 0) > 0 ? (
            <Text style={[styles.rateText, { color: colors.textMuted }]}>
              @{symbol}
              {formatCurrency(item.ratePerCft ?? 0)}
              {t('common.perCft')}
            </Text>
          ) : null}
          {amount > 0 ? (
            <Text style={[styles.amountText, { color: colors.text }]}>
              {symbol}
              {formatCurrency(amount)}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flexWrap: 'wrap',
    flex: 1,
  },
  indexText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconBtn: {
    padding: 4,
  },
  dimensions: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
  },
  cftText: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.sm,
  },
  rateText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
```

Create `mobile/src/features/lot/EditItemModal.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LotItemInput, LotItemRecord, WoodSpecies } from '../../db';
import type { CurrencyCode, UnitSystem } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { SPACING, type ThemeColors } from '../../theme';
import { MeasurementForm } from '../calculator/MeasurementForm';

interface EditItemModalProps {
  visible: boolean;
  title: string;
  initialItem?: LotItemInput | LotItemRecord;
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  onClose: () => void;
  onSubmit: (item: LotItemInput) => void;
}

export function EditItemModal({
  visible,
  title,
  initialItem,
  unitSystem,
  currencyCode,
  language,
  speciesList,
  colors,
  onClose,
  onSubmit,
}: EditItemModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={[styles.closeText, { color: colors.primary }]}>{t('common.close')}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <MeasurementForm
            unitSystem={initialItem?.unitSystem ?? unitSystem}
            currencyCode={currencyCode}
            language={language}
            speciesList={speciesList}
            colors={colors}
            initialItem={initialItem}
            submitLabel={t('calc.actions.saveChanges')}
            onSubmit={onSubmit}
          />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl * 2,
  },
});
```

- [ ] **Step 2: Implement Active Lot Cart screen at `mobile/app/(tabs)/lot.tsx`**

Replace `mobile/app/(tabs)/lot.tsx`:

```tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { listSpecies, type LotItemInput, type WoodSpecies } from '@/src/db';
import { normalizeNumericInput } from '@/src/features/calculator/calculatorForm';
import { EditItemModal } from '@/src/features/lot/EditItemModal';
import type { DraftLotItem } from '@/src/features/lot/lotDraft';
import { LotItemRow } from '@/src/features/lot/LotItemRow';
import { LotSummaryCard } from '@/src/features/lot/LotSummaryCard';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';
import { formatCurrencySymbol, RADIUS, SPACING } from '@/src/theme';

export default function LotScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, currencyCode, colors } = useSettings();
  const {
    draft,
    totals,
    itemCount,
    setMetadata,
    applyRateToAll,
    updateItem,
    removeItem,
    clearCart,
    saveLot,
  } = useLotCart();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [bulkRate, setBulkRate] = useState('');
  const [editingItem, setEditingItem] = useState<DraftLotItem | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listSpecies(db).then((rows) => {
        if (active) setSpeciesList(rows);
      });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const speciesMap = useMemo(() => {
    const map = new Map<number, WoodSpecies>();
    for (const s of speciesList) {
      map.set(s.id, s);
    }
    return map;
  }, [speciesList]);

  const handleApplyRateAll = () => {
    const parsed = Number(normalizeNumericInput(bulkRate));
    if (!Number.isFinite(parsed) || parsed < 0) {
      Alert.alert(t('common.errorTitle'), t('calc.errors.notFinite'));
      return;
    }
    applyRateToAll(parsed);
    setBulkRate('');
  };

  const handleConfirmClear = () => {
    Alert.alert(t('lot.confirm.clearTitle'), t('lot.confirm.clearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('lot.actions.clearLot'),
        style: 'destructive',
        onPress: () => void clearCart(),
      },
    ]);
  };

  const handleConfirmRemove = (clientId: string) => {
    Alert.alert(t('lot.confirm.deleteItemTitle'), t('lot.confirm.deleteItemMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => removeItem(clientId),
      },
    ]);
  };

  const handleSaveLot = async () => {
    if (itemCount === 0 || saving) return;
    setSaving(true);
    try {
      const saved = await saveLot(currencyCode, t('lot.detail.defaultTitlePrefix'));
      router.push({ pathname: '/lot/[id]', params: { id: String(saved.id) } });
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = (updated: LotItemInput) => {
    if (!editingItem) return;
    updateItem(editingItem.clientId, updated);
    setEditingItem(null);
  };

  if (itemCount === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('lot.empty.title')}</Text>
        <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
          {t('lot.empty.subtitle')}
        </Text>
        <Pressable
          onPress={() => router.push('/(tabs)')}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            {t('lot.actions.goToCalculator')}
          </Text>
        </Pressable>
      </View>
    );
  }

  const symbol = formatCurrencySymbol(currencyCode);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <LotSummaryCard totals={totals} currencyCode={currencyCode} colors={colors} />

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.title')}
            </Text>
            <TextInput
              value={draft.title}
              onChangeText={(title) => setMetadata({ title })}
              placeholder={t('lot.fields.titlePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.customerName')}
            </Text>
            <TextInput
              value={draft.customerName}
              onChangeText={(customerName) => setMetadata({ customerName })}
              placeholder={t('lot.fields.customerPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.notes')}
            </Text>
            <TextInput
              value={draft.notes}
              onChangeText={(notes) => setMetadata({ notes })}
              placeholder={t('lot.fields.notesPlaceholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.textInput,
                styles.notesInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.applyRateAll')} ({symbol})
            </Text>
            <View style={styles.rateRow}>
              <TextInput
                value={bulkRate}
                onChangeText={setBulkRate}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.textInput,
                  styles.rateInput,
                  { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
                ]}
              />
              <Pressable
                disabled={bulkRate.trim().length === 0}
                onPress={handleApplyRateAll}
                style={[
                  styles.applyBtn,
                  {
                    backgroundColor:
                      bulkRate.trim().length > 0 ? colors.secondary : colors.surfaceMuted,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.applyBtnText,
                    { color: bulkRate.trim().length > 0 ? '#FFFFFF' : colors.textMuted },
                  ]}
                >
                  {t('common.apply')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.itemsList}>
          {draft.items.map((item, idx) => {
            const sp = item.input.woodSpeciesId ? speciesMap.get(item.input.woodSpeciesId) : null;
            const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : null;
            return (
              <LotItemRow
                key={item.clientId}
                index={idx}
                item={item.input}
                volumeCft={item.volumeCft}
                amount={item.amount}
                speciesName={speciesName}
                currencyCode={currencyCode}
                colors={colors}
                onEdit={() => setEditingItem(item)}
                onDelete={() => handleConfirmRemove(item.clientId)}
              />
            );
          })}
        </View>

        <View style={styles.footerActions}>
          <Pressable
            onPress={handleConfirmClear}
            style={[
              styles.clearBtn,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.clearBtnText, { color: colors.danger }]}>
              {t('lot.actions.clearLot')}
            </Text>
          </Pressable>
          <Pressable
            disabled={saving}
            onPress={() => void handleSaveLot()}
            style={[
              styles.saveBtn,
              { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
              {t('lot.actions.saveLot')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <EditItemModal
        visible={editingItem !== null}
        title={t('lot.detail.editItemTitle')}
        initialItem={editingItem?.input}
        unitSystem={unitSystem}
        currencyCode={currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setEditingItem(null)}
        onSubmit={handleEditSubmit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xl * 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  textInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 64,
    paddingTop: SPACING.sm,
    textAlignVertical: 'top',
  },
  rateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  rateInput: {
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemsList: {
    gap: SPACING.sm,
  },
  footerActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  clearBtn: {
    minHeight: 50,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  primaryBtn: {
    minHeight: 48,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
```

- [ ] **Step 3: Run typecheck and full test suite**

Run from `mobile/`:

```bash
npm run typecheck
npm test
```

Expected: `typecheck` exits 0, all tests pass.

- [ ] **Step 4: Commit Task 5**

```bash
git add mobile/src/features/lot/ mobile/app/(tabs)/lot.tsx
git commit -m "feat(lot): build active Lot Cart screen, summary card, item rows, and edit modal"
```

---

### Task 6: History Screen & Saved Lot Detail/Edit Screen (`LotHistoryCard`, `EditLotMetadataModal`, `app/(tabs)/history.tsx`, `app/lot/[id].tsx`)

**Files:**
- Create: `mobile/src/features/history/LotHistoryCard.tsx`
- Create: `mobile/src/features/history/EditLotMetadataModal.tsx`
- Modify: `mobile/app/(tabs)/history.tsx`
- Create: `mobile/app/lot/[id].tsx`

**Interfaces:**
- Consumes: `listLots`, `getLotById`, `updateLotMetadata`, `addItemToLot`, `updateLotItem`, `deleteLotItem`, `deleteLot`, `listSpecies`, `LotRecord`, `LotWithItems`, `LotItemInput`, `LotItemRecord`, `WoodSpecies` from `@/src/db`; `aggregateLotTotals`, `formatCft`, `formatCbm`, `formatCurrency`, `CurrencyCode` from `@/src/domain/math`; `LotSummaryCard`, `LotItemRow`, `EditItemModal` from `@/src/features/lot/`; `SegmentedControl` from `@/src/components/SegmentedControl`; `useSettings` from `@/src/state/SettingsContext`
- Produces:
  - Complete History search & listing screen (`mobile/app/(tabs)/history.tsx`)
  - Complete Saved Lot Detail & Edit route (`mobile/app/lot/[id].tsx`)

- [ ] **Step 1: Create `LotHistoryCard.tsx` and `EditLotMetadataModal.tsx`**

Create `mobile/src/features/history/LotHistoryCard.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LotRecord } from '../../db';
import { formatCbm, formatCft, formatCurrency } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LotHistoryCardProps {
  lot: LotRecord;
  colors: ThemeColors;
  onPress: () => void;
}

export function LotHistoryCard({ lot, colors, onPress }: LotHistoryCardProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(lot.currencyCode);
  const displayDate = lot.createdAt.slice(0, 10);

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {lot.title}
        </Text>
        <Text style={[styles.date, { color: colors.textMuted }]}>{displayDate}</Text>
      </View>

      {lot.customerName ? (
        <Text style={[styles.customer, { color: colors.textMuted }]} numberOfLines={1}>
          {lot.customerName}
        </Text>
      ) : null}

      <View style={styles.metricsRow}>
        <Text style={[styles.cft, { color: colors.primary }]}>
          {formatCft(lot.totalCft)} {t('common.cft')}
        </Text>
        <Text style={[styles.cbm, { color: colors.textMuted }]}>
          {formatCbm(lot.totalCbm)} {t('common.cbm')}
        </Text>
        {lot.totalAmount > 0 ? (
          <Text style={[styles.amount, { color: colors.text }]}>
            {symbol}
            {formatCurrency(lot.totalAmount)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  date: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  customer: {
    fontSize: 13,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
  },
  cft: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  cbm: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
```

Create `mobile/src/features/history/EditLotMetadataModal.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotRecord, UpdateLotMetadataPatch } from '../../db';
import type { CurrencyCode } from '../../domain/math';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';

interface EditLotMetadataModalProps {
  visible: boolean;
  lot: LotRecord | null;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (patch: UpdateLotMetadataPatch) => Promise<void>;
}

export function EditLotMetadataModal({
  visible,
  lot,
  colors,
  onClose,
  onSave,
}: EditLotMetadataModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('INR');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lot && visible) {
      setTitle(lot.title);
      setCustomerName(lot.customerName);
      setNotes(lot.notes);
      setCurrencyCode(lot.currencyCode);
    }
  }, [lot, visible]);

  const titleValid = title.trim().length > 0;

  const handleSave = async () => {
    if (!titleValid || saving) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        customerName: customerName.trim(),
        notes: notes.trim(),
        currencyCode,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('lot.detail.editDetailsTitle')}
          </Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={[styles.closeText, { color: colors.primary }]}>{t('common.close')}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('lot.fields.title')}</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('lot.fields.titlePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: titleValid ? colors.border : colors.danger,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {!titleValid ? (
              <Text style={[styles.error, { color: colors.danger }]}>
                {t('calc.errors.required')}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('lot.fields.customerName')}
            </Text>
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder={t('lot.fields.customerPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('lot.fields.notes')}</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={t('lot.fields.notesPlaceholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.input,
                styles.notesInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('lot.fields.currency')}
            </Text>
            <SegmentedControl
              options={[
                { value: 'INR' as const, label: t('settings.currencies.INR') },
                { value: 'BDT' as const, label: t('settings.currencies.BDT') },
              ]}
              value={currencyCode}
              onChange={setCurrencyCode}
              colors={colors}
            />
          </View>

          <Pressable
            disabled={!titleValid || saving}
            onPress={() => void handleSave()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: titleValid ? colors.primary : colors.surfaceMuted,
                opacity: titleValid && !saving ? 1 : 0.6,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                { color: titleValid ? colors.primaryText : colors.textMuted },
              ]}
            >
              {t('common.save')}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 72,
    paddingTop: SPACING.sm,
    textAlignVertical: 'top',
  },
  error: {
    fontSize: 12,
    fontWeight: '500',
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
```

- [ ] **Step 2: Implement History screen (`mobile/app/(tabs)/history.tsx`) and Saved Lot Detail screen (`mobile/app/lot/[id].tsx`)**

Replace `mobile/app/(tabs)/history.tsx`:

```tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { listLots, type LotRecord } from '@/src/db';
import { LotHistoryCard } from '@/src/features/history/LotHistoryCard';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

export default function HistoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { colors } = useSettings();

  const [query, setQuery] = useState('');
  const [lots, setLots] = useState<LotRecord[]>([]);

  const loadLots = useCallback(
    async (searchText: string) => {
      const rows = await listLots(db, searchText.trim() ? { query: searchText } : {});
      setLots(rows);
    },
    [db],
  );

  useFocusEffect(
    useCallback(() => {
      void loadLots(query);
    }, [loadLots, query]),
  );

  useEffect(() => {
    void loadLots(query);
  }, [loadLots, query]);

  const hasQuery = query.trim().length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('history.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {hasQuery ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <MaterialCommunityIcons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlatList
        data={lots}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={lots.length === 0 ? styles.emptyList : styles.list}
        renderItem={({ item }) => (
          <LotHistoryCard
            lot={item}
            colors={colors}
            onPress={() => router.push({ pathname: '/lot/[id]', params: { id: String(item.id) } })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {hasQuery ? t('history.noResultsTitle') : t('history.emptyTitle')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {hasQuery ? t('history.noResultsSubtitle') : t('history.emptySubtitle')}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  list: {
    padding: SPACING.lg,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  emptyBox: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
```

Create `mobile/app/lot/[id].tsx`:

```tsx
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  addItemToLot,
  deleteLot,
  deleteLotItem,
  getLotById,
  listSpecies,
  type LotItemInput,
  type LotItemRecord,
  type LotWithItems,
  type UpdateLotMetadataPatch,
  updateLotItem,
  updateLotMetadata,
  type WoodSpecies,
} from '@/src/db';
import { aggregateLotTotals } from '@/src/domain/math';
import { EditLotMetadataModal } from '@/src/features/history/EditLotMetadataModal';
import { EditItemModal } from '@/src/features/lot/EditItemModal';
import { LotItemRow } from '@/src/features/lot/LotItemRow';
import { LotSummaryCard } from '@/src/features/lot/LotSummaryCard';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

export default function LotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lotId = Number(id);
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, colors } = useSettings();

  const [lot, setLot] = useState<LotWithItems | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [editingItem, setEditingItem] = useState<LotItemRecord | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);

  const loadData = useCallback(async () => {
    if (!Number.isInteger(lotId) || lotId <= 0) {
      setLot(null);
      setLoaded(true);
      return;
    }
    const [fetchedLot, species] = await Promise.all([getLotById(db, lotId), listSpecies(db)]);
    setLot(fetchedLot);
    setSpeciesList(species);
    setLoaded(true);
  }, [db, lotId]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const speciesMap = useMemo(() => {
    const map = new Map<number, WoodSpecies>();
    for (const s of speciesList) {
      map.set(s.id, s);
    }
    return map;
  }, [speciesList]);

  const totals = useMemo(() => {
    if (!lot) {
      return { totalPieces: 0, totalCft: 0, totalCbm: 0, totalAmount: 0 };
    }
    return aggregateLotTotals(
      lot.items.map((item) => ({
        quantity: item.quantity,
        volumeCft: item.volumeCft,
        amount: item.amount,
      })),
    );
  }, [lot]);

  const handleSaveMetadata = async (patch: UpdateLotMetadataPatch) => {
    if (!lot) return;
    try {
      await updateLotMetadata(db, lot.id, patch);
      await loadData();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleAddItem = async (input: LotItemInput) => {
    if (!lot) return;
    try {
      await addItemToLot(db, lot.id, input);
      setAddingItem(false);
      await loadData();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleUpdateItem = async (input: LotItemInput) => {
    if (!editingItem) return;
    try {
      await updateLotItem(db, editingItem.id, input);
      setEditingItem(null);
      await loadData();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleConfirmDeleteItem = (itemId: number) => {
    Alert.alert(t('lot.confirm.deleteItemTitle'), t('lot.confirm.deleteItemMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteLotItem(db, itemId);
              await loadData();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  const handleConfirmDeleteLot = () => {
    if (!lot) return;
    Alert.alert(t('lot.confirm.deleteLotTitle'), t('lot.confirm.deleteLotMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('lot.actions.deleteLot'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteLot(db, lot.id);
              router.back();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  if (loaded && !lot) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {t('lot.detail.notFoundTitle')}
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
          {t('lot.detail.notFoundSubtitle')}
        </Text>
      </View>
    );
  }

  if (!lot) {
    return <View style={[styles.screen, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <LotSummaryCard totals={totals} currencyCode={lot.currencyCode} colors={colors} />

        <View
          style={[
            styles.metaCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.metaHeader}>
            <View style={styles.metaTitles}>
              <Text style={[styles.lotTitle, { color: colors.text }]}>{lot.title}</Text>
              <Text style={[styles.metaSub, { color: colors.textMuted }]}>
                {lot.createdAt.slice(0, 10)}
                {lot.customerName ? ` · ${lot.customerName}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => setEditingMeta(true)}
              style={[styles.editMetaBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.editMetaText, { color: colors.primary }]}>
                {t('lot.actions.editDetails')}
              </Text>
            </Pressable>
          </View>
          {lot.notes ? (
            <Text style={[styles.notes, { color: colors.textMuted }]}>{lot.notes}</Text>
          ) : null}
        </View>

        <View style={styles.itemsList}>
          {lot.items.map((item, idx) => {
            const sp = item.woodSpeciesId ? speciesMap.get(item.woodSpeciesId) : null;
            const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : null;
            return (
              <LotItemRow
                key={item.id}
                index={idx}
                item={item}
                volumeCft={item.volumeCft}
                amount={item.amount}
                speciesName={speciesName}
                currencyCode={lot.currencyCode}
                colors={colors}
                onEdit={() => setEditingItem(item)}
                onDelete={() => handleConfirmDeleteItem(item.id)}
              />
            );
          })}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => setAddingItem(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.addBtnText, { color: colors.primaryText }]}>
              + {t('lot.actions.addItem')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleConfirmDeleteLot}
            style={[
              styles.deleteBtn,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.deleteBtnText, { color: colors.danger }]}>
              {t('lot.actions.deleteLot')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <EditLotMetadataModal
        visible={editingMeta}
        lot={lot}
        colors={colors}
        onClose={() => setEditingMeta(false)}
        onSave={handleSaveMetadata}
      />

      <EditItemModal
        visible={addingItem}
        title={t('lot.detail.addItemTitle')}
        unitSystem={unitSystem}
        currencyCode={lot.currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setAddingItem(false)}
        onSubmit={(input) => void handleAddItem(input)}
      />

      <EditItemModal
        visible={editingItem !== null}
        title={t('lot.detail.editItemTitle')}
        initialItem={editingItem ?? undefined}
        unitSystem={unitSystem}
        currencyCode={lot.currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setEditingItem(null)}
        onSubmit={(input) => void handleUpdateItem(input)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xl * 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptySubtitle: {
    fontSize: 14,
  },
  metaCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  metaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  metaTitles: {
    flex: 1,
    gap: 2,
  },
  lotTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  metaSub: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  editMetaBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  editMetaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  itemsList: {
    gap: SPACING.sm,
  },
  actionsRow: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  addBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  deleteBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
```

- [ ] **Step 3: Run typecheck and full test suite**

Run from `mobile/`:

```bash
npm run typecheck
npm test
```

Expected: `typecheck` exits 0, all tests pass.

- [ ] **Step 4: Commit Task 6**

```bash
git add mobile/src/features/history/ mobile/app/(tabs)/history.tsx mobile/app/lot/
git commit -m "feat(history): add saved lots search screen and lot detail/edit screen"
```

---

### Task 7: Settings Screen, Root Provider Tree, Themed 4-Tab Bar & Full Milestone 2 Verification

**Files:**
- Modify: `mobile/app/(tabs)/settings.tsx`
- Modify: `mobile/app/_layout.tsx`
- Modify: `mobile/app/(tabs)/_layout.tsx`

**Interfaces:**
- Consumes: `DATABASE_NAME`, `initializeDatabase` from `@/src/db`; `SettingsProvider`, `useSettings` from `@/src/state/SettingsContext`; `LotCartProvider`, `useLotCart` from `@/src/state/LotCartContext`; `SegmentedControl` from `@/src/components/SegmentedControl`; `@/src/i18n` (imported for side-effect initialization)
- Produces: Complete themed & localized navigation root, tab bar with Lot item count badge, and functional Settings screen.

- [ ] **Step 1: Implement Settings screen (`mobile/app/(tabs)/settings.tsx`)**

Replace `mobile/app/(tabs)/settings.tsx`:

```tsx
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SegmentedControl } from '@/src/components/SegmentedControl';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const {
    language,
    theme,
    unitSystem,
    currencyCode,
    colors,
    setLanguage,
    setTheme,
    setUnitSystem,
    setCurrencyCode,
  } = useSettings();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.language')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'en' as const, label: t('settings.languages.en') },
            { value: 'bn' as const, label: t('settings.languages.bn') },
          ]}
          value={language}
          onChange={(v) => void setLanguage(v)}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.theme')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'system' as const, label: t('settings.themes.system') },
            { value: 'light' as const, label: t('settings.themes.light') },
            { value: 'dark' as const, label: t('settings.themes.dark') },
          ]}
          value={theme}
          onChange={(v) => void setTheme(v)}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.units')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'imperial' as const, label: t('units.imperial') },
            { value: 'metric' as const, label: t('units.metric') },
          ]}
          value={unitSystem}
          onChange={(v) => void setUnitSystem(v)}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.currency')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'INR' as const, label: t('settings.currencies.INR') },
            { value: 'BDT' as const, label: t('settings.currencies.BDT') },
          ]}
          value={currencyCode}
          onChange={(v) => void setCurrencyCode(v)}
          colors={colors}
        />
      </View>

      <Text style={[styles.footer, { color: colors.textMuted }]}>{t('settings.footer')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
});
```

- [ ] **Step 2: Wire root providers & themed Stack in `mobile/app/_layout.tsx` and themed 4-tab bar in `mobile/app/(tabs)/_layout.tsx`**

Replace `mobile/app/_layout.tsx`:

```tsx
import '@/src/i18n';
import { DATABASE_NAME, initializeDatabase } from '@/src/db';
import { LotCartProvider } from '@/src/state/LotCartContext';
import { SettingsProvider, useSettings } from '@/src/state/SettingsContext';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';

function RootNavigator() {
  const { colors, isDark } = useSettings();
  const { t } = useTranslation();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="lot/[id]"
          options={{ title: t('lot.detail.screenTitle') }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <SettingsProvider>
        <LotCartProvider>
          <RootNavigator />
        </LotCartProvider>
      </SettingsProvider>
    </SQLiteProvider>
  );
}
```

Replace `mobile/app/(tabs)/_layout.tsx`:

```tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';

export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useSettings();
  const { itemCount } = useLotCart();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.calculator'),
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="calculator-variant" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="lot"
        options={{
          title: t('tabs.lot'),
          tabBarBadge: itemCount > 0 ? itemCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="clipboard-list-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t('tabs.history'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog-outline" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
```

- [ ] **Step 3: Run full Milestone 2 verification suite**

Run from `mobile/`:

```bash
npm run typecheck
npm test
CI=1 npx expo-doctor
```

Expected:
- `npm run typecheck`: exit 0 (0 TypeScript errors under strict mode)
- `npm test`: All Phase 1 + Milestone 2 Jest suites pass with 0 failures
- `CI=1 npx expo-doctor`: 20/20 checks passed

- [ ] **Step 4: Commit Task 7**

```bash
git add mobile/app/(tabs)/settings.tsx mobile/app/_layout.tsx mobile/app/(tabs)/_layout.tsx
git commit -m "feat(app): add Settings screen, themed root providers, and localized 4-tab navigation"
```
