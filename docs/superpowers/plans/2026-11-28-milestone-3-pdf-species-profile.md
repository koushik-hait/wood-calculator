# Wood CFT Calculator — Milestone 3 (Offline PDF Memos, Species Rate List & Local Profile) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver Milestone 3 for Wood CFT Calculator: local shop/user profile settings (`shop_name`, `user_name`), full Wood Species & default rate-list management (`/species`), and 100% offline PDF memo generation, Android share-sheet integration (`expo-print`, `expo-sharing`), and direct printing from Saved Lot Detail (`/lot/[id]`).

**Architecture:** Reuses Phase 1's SQLite schema (`wood_species`, `app_settings`) and Milestone 2's theme/i18n/form primitives with zero schema migrations and zero outbound network calls. Pure TypeScript modules handle species validation (`speciesForm.ts`) and self-contained offline HTML memo generation (`lotPdfTemplate.ts`) with strict HTML escaping, while `pdfExport.ts` wraps `expo-print` and `expo-sharing`.

**Tech Stack:** React Native 0.88, React 19.3, Expo SDK 58, Expo Router, `expo-sqlite`, `expo-print`, `expo-sharing`, `i18next`, `react-i18next`, `@expo/vector-icons`, TypeScript strict mode, Jest (`jest-expo`), `@testing-library/react-native` v14+.

## Global Constraints

- **Design Spec:** `docs/superpowers/specs/2026-11-28-milestone-3-pdf-species-profile-design.md`
- **Baseline:** Milestone 2 merged on `master` (`9477605`, 15 suites / 74 tests passing).
- **Package manager:** `npm` inside `mobile/`; install `expo-print` and `expo-sharing` via `npx expo install`.
- **TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`; `npm run typecheck` must exit 0.
- **Privacy & offline:** Zero network calls, zero external URLs/fonts/images in PDF HTML (`http://` / `https://` strictly forbidden), zero new Android permissions (`app.json` remains `android.permissions: []`).
- **Database schema:** Zero SQLite DDL changes or schema version bumps.
- **RNTL v14 async API:** Always `await render(...)`, `await renderHook(...)`, `await fireEvent.*(...)`, and `await act(...)`.
- **Contrast:** Text over `colors.secondary` must use `colors.secondaryText`; text over `colors.primary` must use `colors.primaryText`.
- **Bilingual parity:** `en.json` and `bn.json` must retain 100% recursive key parity with zero empty strings.

---

## File Map

| Path | Responsibility |
| --- | --- |
| `mobile/package.json` | Add `expo-print` and `expo-sharing` |
| `mobile/src/i18n/locales/en.json` | Add `settings.profile`, `settings.speciesNav`, `species.*`, and `pdf.*` English keys |
| `mobile/src/i18n/locales/bn.json` | Add matching Bengali keys (100% parity) |
| `mobile/src/state/SettingsContext.tsx` | Hydrate/persist `shopName` (`shop_name`) and `userName` (`user_name`) |
| `mobile/src/state/__tests__/SettingsContext.test.tsx` | Test hydrating, trimming, deleting empty, and persisting `shopName` & `userName` |
| `mobile/src/features/species/speciesForm.ts` | Pure parser/validator for species EN/BN names and `defaultRatePerCft` (Bengali digits supported) |
| `mobile/src/features/species/SpeciesListItem.tsx` | Row card showing localized primary/secondary names, rate, favorite star, Edit/Delete actions |
| `mobile/src/features/species/EditSpeciesModal.tsx` | Modal form for creating or editing a `WoodSpecies` record |
| `mobile/src/features/species/__tests__/speciesForm.test.ts` | Pure unit tests for `speciesForm.ts` |
| `mobile/src/features/species/__tests__/speciesComponents.test.tsx` | RNTL v14 component tests for `SpeciesListItem` & `EditSpeciesModal` |
| `mobile/app/species.tsx` | Wood Species & Default Rate List stack screen |
| `mobile/app/_layout.tsx` | Register `<Stack.Screen name="species" ... />` |
| `mobile/src/features/calculator/SpeciesPicker.tsx` | Add optional `onManagePress` link beside species label |
| `mobile/src/features/calculator/MeasurementForm.tsx` | Pass optional `onManageSpecies` through to `SpeciesPicker` |
| `mobile/app/(tabs)/index.tsx` | Wire `onManageSpecies={() => router.push('/species')}` |
| `mobile/app/(tabs)/settings.tsx` | Add Shop/User profile header card & Manage Species navigation card |
| `mobile/src/features/pdf/lotPdfTemplate.ts` | Pure `escapeHtml` + `buildLotPdfHtml` self-contained offline A4 HTML memo generator |
| `mobile/src/features/pdf/pdfExport.ts` | `PdfSharingUnavailableError`, `shareLotPdf`, and `printLotMemo` via `expo-print` & `expo-sharing` |
| `mobile/src/features/pdf/__tests__/lotPdfTemplate.test.ts` | Pure unit tests for HTML output, XSS escaping, EN/BN copy, totals, zero URLs |
| `mobile/src/features/pdf/__tests__/pdfExport.test.ts` | Unit tests mocking `expo-print` & `expo-sharing` |
| `mobile/app/lot/[id].tsx` | Wire **Share PDF** and **Print** action buttons using `useSettings()` shop/user profile |

---

### Task 1: `expo-print` & `expo-sharing`, Bilingual Keys & `SettingsContext` Profile Fields (TDD)

**Files:**
- Modify: `mobile/package.json` (and `mobile/package-lock.json`)
- Modify: `mobile/src/i18n/locales/en.json`
- Modify: `mobile/src/i18n/locales/bn.json`
- Modify: `mobile/src/state/SettingsContext.tsx`
- Create: `mobile/src/state/__tests__/SettingsContext.test.tsx`

**Interfaces:**
- Consumes: `getAllSettings`, `setSetting`, `deleteSetting` from `../db`
- Produces: `SettingsContextValue` extended with `shopName: string`, `userName: string`, `setShopName: (name: string) => Promise<void>`, `setUserName: (name: string) => Promise<void>`

- [ ] **Step 1: Install `expo-print` and `expo-sharing` in `mobile/`**

Run from `mobile/`:

```bash
npx expo install expo-print expo-sharing
```

Expected: Adds `expo-print` and `expo-sharing` matching Expo SDK 58 to `mobile/package.json` and `mobile/package-lock.json`.

- [ ] **Step 2: Write failing test for `SettingsContext` profile hydration & persistence**

Create `mobile/src/state/__tests__/SettingsContext.test.tsx`:

```tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { SQLiteExecutor } from '../../db';
import { SettingsProvider, useSettings } from '../SettingsContext';

const mockGetAllSettings = jest.fn<Promise<Record<string, string>>, [SQLiteExecutor]>();
const mockSetSetting = jest.fn<Promise<void>, [SQLiteExecutor, string, string]>();
const mockDeleteSetting = jest.fn<Promise<boolean>, [SQLiteExecutor, string]>();

const fakeDb = {} as SQLiteExecutor;

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => fakeDb,
}));

jest.mock('../../db', () => ({
  getAllSettings: (db: SQLiteExecutor) => mockGetAllSettings(db),
  setSetting: (...args: [SQLiteExecutor, string, string]) => mockSetSetting(...args),
  deleteSetting: (...args: [SQLiteExecutor, string]) => mockDeleteSetting(...args),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

describe('state/SettingsContext profile fields', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetSetting.mockResolvedValue();
    mockDeleteSetting.mockResolvedValue(true);
  });

  it('hydrates shopName and userName and trims/persists updates or deletes when empty', async () => {
    mockGetAllSettings.mockResolvedValue({
      language: 'en',
      theme: 'light',
      unit_system: 'imperial',
      currency_code: 'INR',
      shop_name: 'Bengal Timber Mart',
      user_name: 'Koushik',
    });

    const { result } = await renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    expect(result.current.shopName).toBe('Bengal Timber Mart');
    expect(result.current.userName).toBe('Koushik');

    await act(async () => {
      await result.current.setShopName('  Green Sawmill  ');
      await result.current.setUserName('   ');
    });

    expect(result.current.shopName).toBe('Green Sawmill');
    expect(result.current.userName).toBe('');
    expect(mockSetSetting).toHaveBeenCalledWith(fakeDb, 'shop_name', 'Green Sawmill');
    expect(mockDeleteSetting).toHaveBeenCalledWith(fakeDb, 'user_name');
  });
});
```

- [ ] **Step 3: Run test to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/state/__tests__/SettingsContext.test.tsx
```

Expected: FAIL — `result.current.shopName` is `undefined` / `result.current.setShopName` is not a function.

- [ ] **Step 4: Add Milestone 3 translation keys to `en.json` and `bn.json`**

Add to `mobile/src/i18n/locales/en.json` (merge into `"calc.fields"`, `"settings"`, and add top-level `"species"` and `"pdf"` sections):

Under `"calc" -> "fields"`:
- Add `"manageSpecies": "Manage"`

Under `"settings" -> "sections"`:
- Add `"profile": "Shop & Memo Header"`, `"species": "Wood Species & Rates"`

Add under `"settings"`:
```json
    "profile": {
      "shopName": "Shop / Sawmill Name (Optional)",
      "shopNamePlaceholder": "e.g. Green Valley Timber Mart",
      "userName": "Your Name (Prepared By)",
      "userNamePlaceholder": "Optional name shown on PDF bills",
      "helper": "Stored only on this device. Printed on exported PDF memos.",
      "save": "Save Profile",
      "saved": "Profile saved"
    },
    "speciesNav": {
      "title": "Manage Wood Species & Default Rates",
      "subtitle": "Add species, mark favorites, or set default CFT rates"
    }
```

Add top-level `"species"` and `"pdf"` blocks to `mobile/src/i18n/locales/en.json`:
```json
  "species": {
    "screenTitle": "Wood Species & Rates",
    "addTitle": "Add Wood Species",
    "editTitle": "Edit Wood Species",
    "actions": {
      "add": "Add Species",
      "favorite": "Toggle favorite"
    },
    "fields": {
      "nameEn": "English Name",
      "nameEnPlaceholder": "e.g. Teak / Segun",
      "nameBn": "Bengali Name",
      "nameBnPlaceholder": "যেমন: সেগুন",
      "defaultRate": "Default Rate per CFT",
      "markFavorite": "Pin as Favorite"
    },
    "noDefaultRate": "No default rate",
    "emptyTitle": "No wood species",
    "emptySubtitle": "Tap Add Species to create your timber price list.",
    "confirm": {
      "deleteTitle": "Delete wood species?",
      "deleteMessage": "Existing saved lots keep their measurements, with this species name cleared."
    },
    "errors": {
      "required": "Required"
    }
  },
  "pdf": {
    "actions": {
      "sharePdf": "Share PDF",
      "print": "Print",
      "sharing": "Preparing PDF..."
    },
    "dialogTitle": "Share Wood CFT Memo",
    "memoBadge": "TIMBER VOLUME MEMO",
    "lotPrefix": "Lot",
    "dateLabel": "Date",
    "customerLabel": "Customer",
    "preparedByLabel": "Prepared By",
    "columns": {
      "hash": "#",
      "item": "Type & Species",
      "dimensions": "Dimensions",
      "qty": "Qty",
      "cft": "CFT",
      "rate": "Rate",
      "amount": "Amount"
    },
    "notesLabel": "Notes",
    "footer": "Generated offline by Wood CFT Calculator",
    "errors": {
      "sharingUnavailable": "PDF sharing is not available on this device.",
      "exportFailed": "Could not generate or share PDF. Please try again."
    }
  }
```

Add matching Bengali keys to `mobile/src/i18n/locales/bn.json`:

Under `"calc" -> "fields"`:
- Add `"manageSpecies": "পরিচালনা"`

Under `"settings" -> "sections"`:
- Add `"profile": "দোকান ও মেমোর শিরোনাম"`, `"species": "কাঠের ধরন ও দর তালিকা"`

Add under `"settings"`:
```json
    "profile": {
      "shopName": "দোকান / স-মিলের নাম (ঐচ্ছিক)",
      "shopNamePlaceholder": "যেমন: গ্রীন ভ্যালি টিম্বার মার্ট",
      "userName": "আপনার নাম (প্রস্তুতকারক)",
      "userNamePlaceholder": "ঐচ্ছিক নাম (পিডিএফ বিলে দেখাবে)",
      "helper": "শুধুমাত্র এই ফোনে সংরক্ষিত থাকে। পিডিএফ মেমোতে প্রদর্শিত হবে।",
      "save": "প্রোফাইল সংরক্ষণ",
      "saved": "প্রোফাইল সংরক্ষিত হয়েছে"
    },
    "speciesNav": {
      "title": "কাঠের ধরন ও ডিফল্ট দর পরিচালনা",
      "subtitle": "নতুন কাঠ যোগ করুন, প্রিয় চিহ্নিত করুন বা সিএফটি দর সেট করুন"
    }
```

Add top-level `"species"` and `"pdf"` blocks to `mobile/src/i18n/locales/bn.json`:
```json
  "species": {
    "screenTitle": "কাঠের ধরন ও দর",
    "addTitle": "নতুন কাঠ যোগ করুন",
    "editTitle": "কাঠের তথ্য সম্পাদনা",
    "actions": {
      "add": "কাঠ যোগ করুন",
      "favorite": "প্রিয় পরিবর্তন"
    },
    "fields": {
      "nameEn": "ইংরেজি নাম",
      "nameEnPlaceholder": "যেমন: Segun",
      "nameBn": "বাংলা নাম",
      "nameBnPlaceholder": "যেমন: সেগুন",
      "defaultRate": "প্রতি সিএফটি ডিফল্ট দর",
      "markFavorite": "প্রিয় হিসেবে পিন করুন"
    },
    "noDefaultRate": "কোনো ডিফল্ট দর নেই",
    "emptyTitle": "কোনো কাঠের ধরন নেই",
    "emptySubtitle": "দর তালিকা তৈরি করতে কাঠ যোগ করুন বাটনে ট্যাপ করুন।",
    "confirm": {
      "deleteTitle": "কাঠের ধরন মুছবেন?",
      "deleteMessage": "আগের সংরক্ষিত লটগুলোর পরিমাপ অক্ষুণ্ণ থাকবে, শুধু কাঠের নাম সরে যাবে।"
    },
    "errors": {
      "required": "আবশ্যক"
    }
  },
  "pdf": {
    "actions": {
      "sharePdf": "পিডিএফ শেয়ার",
      "print": "প্রিন্ট",
      "sharing": "পিডিএফ তৈরি হচ্ছে..."
    },
    "dialogTitle": "কাঠ সিএফটি মেমো শেয়ার করুন",
    "memoBadge": "কাঠের পরিমাপ মেমো",
    "lotPrefix": "লট",
    "dateLabel": "তারিখ",
    "customerLabel": "ক্রেতা",
    "preparedByLabel": "প্রস্তুতকারক",
    "columns": {
      "hash": "#",
      "item": "ধরন ও কাঠ",
      "dimensions": "পরিমাপ",
      "qty": "পিস",
      "cft": "সিএফটি",
      "rate": "দর",
      "amount": "মোট মূল্য"
    },
    "notesLabel": "নোট",
    "footer": "Wood CFT Calculator দ্বারা অফলাইনে তৈরি",
    "errors": {
      "sharingUnavailable": "এই ডিভাইসে পিডিএফ শেয়ার সুবিধা উপলব্ধ নয়।",
      "exportFailed": "পিডিএফ তৈরি বা শেয়ার করা যায়নি। আবার চেষ্টা করুন।"
    }
  }
```

- [ ] **Step 5: Update `mobile/src/state/SettingsContext.tsx` to hydrate and persist `shopName` & `userName`**

Update `mobile/src/state/SettingsContext.tsx`:
- Import `deleteSetting` alongside `getAllSettings` and `setSetting` from `../db`.
- Add `shopName: string`, `userName: string`, `setShopName: (name: string) => Promise<void>`, and `setUserName: (name: string) => Promise<void>` to `SettingsContextValue`.
- Hydrate `setShopNameState((all['shop_name'] ?? '').trim())` and `setUserNameState((all['user_name'] ?? '').trim())`.
- Implement `setShopName` and `setUserName` using a shared helper:
  - Trim the string.
  - Update state immediately.
  - If trimmed is empty, `await deleteSetting(db, key)`; otherwise `await setSetting(db, key, trimmed)`.
- Include all 4 in the memoized context value.

- [ ] **Step 6: Verify tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest src/state/__tests__/SettingsContext.test.tsx src/i18n/__tests__/i18n.test.ts
npm run typecheck
```

Expected: All tests pass (including 100% EN/BN key parity!), `typecheck` exits 0.

- [ ] **Step 7: Commit Task 1**

```bash
git add mobile/package.json mobile/package-lock.json mobile/src/i18n/ mobile/src/state/SettingsContext.tsx mobile/src/state/__tests__/SettingsContext.test.tsx
git commit -m "feat(m3): install expo-print/sharing, add M3 translations, and support shop/user profile settings"
```

---

### Task 2: Pure Species Form Validation & Species UI Components (`SpeciesListItem`, `EditSpeciesModal`) (TDD)

**Files:**
- Create: `mobile/src/features/species/speciesForm.ts`
- Create: `mobile/src/features/species/SpeciesListItem.tsx`
- Create: `mobile/src/features/species/EditSpeciesModal.tsx`
- Test: `mobile/src/features/species/__tests__/speciesForm.test.ts`
- Test: `mobile/src/features/species/__tests__/speciesComponents.test.tsx`

**Interfaces:**
- Consumes: `CreateSpeciesInput`, `WoodSpecies` from `../../db`; `CurrencyCode`, `formatCurrency` from `../../domain/math`; `normalizeNumericInput` from `../calculator/calculatorForm`; `NumericField` from `../../components/NumericField`; `AppLanguage` from `../../i18n`; `ThemeColors`, `formatCurrencySymbol`, `RADIUS`, `SPACING` from `../../theme`
- Produces:
  - `mobile/src/features/species/speciesForm.ts`: `SpeciesFormDraft`, `SpeciesField`, `SpeciesFormEvaluation`, `createEmptySpeciesDraft`, `speciesToFormDraft`, `validateSpeciesForm`
  - `mobile/src/features/species/SpeciesListItem.tsx`: `SpeciesListItem`
  - `mobile/src/features/species/EditSpeciesModal.tsx`: `EditSpeciesModal`

- [ ] **Step 1: Write failing unit & component tests**

Create `mobile/src/features/species/__tests__/speciesForm.test.ts`:

```ts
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
});
```

Create `mobile/src/features/species/__tests__/speciesComponents.test.tsx`:

```tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import type { CreateSpeciesInput, WoodSpecies } from '../../../db';
import i18n from '../../../i18n';
import { LIGHT_COLORS } from '../../../theme';
import { EditSpeciesModal } from '../EditSpeciesModal';
import { SpeciesListItem } from '../SpeciesListItem';

const SAMPLE_SPECIES: WoodSpecies = {
  id: 1,
  nameEn: 'Segun',
  nameBn: 'সেগুন',
  defaultRatePerCft: 1200,
  isFavorite: true,
};

describe('features/species UI components', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('SpeciesListItem renders localized names, default rate, and triggers favorite/edit/delete', async () => {
    const onToggleFavorite = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();

    await render(
      <I18nextProvider i18n={i18n}>
        <SpeciesListItem
          species={SAMPLE_SPECIES}
          language="en"
          currencyCode="INR"
          colors={LIGHT_COLORS}
          onToggleFavorite={onToggleFavorite}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('Segun')).toBeTruthy();
    expect(screen.getByText('সেগুন')).toBeTruthy();
    expect(screen.getByText('₹1200.00 / CFT')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Toggle favorite'));
    await fireEvent.press(screen.getByLabelText('Edit'));
    await fireEvent.press(screen.getByLabelText('Delete'));

    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('EditSpeciesModal validates inputs, accepts Bengali rate digits, and stays open on failure', async () => {
    const onClose = jest.fn();
    const onSave = jest
      .fn<Promise<void>, [CreateSpeciesInput]>()
      .mockRejectedValueOnce(new Error('DB write error'))
      .mockResolvedValueOnce(undefined);

    await render(
      <I18nextProvider i18n={i18n}>
        <EditSpeciesModal
          visible
          title="Add Wood Species"
          currencyCode="INR"
          colors={LIGHT_COLORS}
          onClose={onClose}
          onSave={onSave}
        />
      </I18nextProvider>,
    );

    const saveBtn = screen.getByTestId('species-save-btn');
    expect(saveBtn.props.accessibilityState?.disabled).toBe(true);

    await fireEvent.changeText(screen.getByTestId('species-name-en'), 'Jackfruit');
    await fireEvent.changeText(screen.getByTestId('species-name-bn'), 'কাঁঠাল');
    await fireEvent.changeText(screen.getByTestId('species-rate'), '৯৫০');
    await fireEvent.press(screen.getByTestId('species-favorite-toggle'));

    expect(screen.getByTestId('species-save-btn').props.accessibilityState?.disabled).toBe(false);

    // First save rejects -> modal must remain open
    await fireEvent.press(screen.getByTestId('species-save-btn'));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({
        nameEn: 'Jackfruit',
        nameBn: 'কাঁঠাল',
        defaultRatePerCft: 950,
        isFavorite: true,
      });
    });
    expect(onClose).not.toHaveBeenCalled();

    // Retry succeeds -> modal closes
    await fireEvent.press(screen.getByTestId('species-save-btn'));
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/features/species/__tests__/speciesForm.test.ts src/features/species/__tests__/speciesComponents.test.tsx
```

Expected: FAIL — cannot find modules `../speciesForm`, `../SpeciesListItem`, `../EditSpeciesModal`.

- [ ] **Step 3: Implement `speciesForm.ts`, `SpeciesListItem.tsx`, and `EditSpeciesModal.tsx`**

Create `mobile/src/features/species/speciesForm.ts`:

```ts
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

export function speciesToFormDraft(species: WoodSpecies): SpeciesFormDraft {
  return {
    nameEn: species.nameEn,
    nameBn: species.nameBn,
    defaultRatePerCft: species.defaultRatePerCft > 0 ? String(species.defaultRatePerCft) : '',
    isFavorite: species.isFavorite,
  };
}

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
        defaultRatePerCft = parsed;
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
```

Create `mobile/src/features/species/SpeciesListItem.tsx`:

```tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { WoodSpecies } from '../../db';
import { type CurrencyCode, formatCurrency } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface SpeciesListItemProps {
  species: WoodSpecies;
  language: AppLanguage;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Row card for viewing and managing a single wood species and its default CFT rate. */
export function SpeciesListItem({
  species,
  language,
  currencyCode,
  colors,
  onToggleFavorite,
  onEdit,
  onDelete,
}: SpeciesListItemProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);
  const primaryName = language === 'bn' ? species.nameBn : species.nameEn;
  const secondaryName = language === 'bn' ? species.nameEn : species.nameBn;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('species.actions.favorite')}
        accessibilityState={{ selected: species.isFavorite }}
        onPress={onToggleFavorite}
        hitSlop={8}
        style={styles.starBtn}
      >
        <MaterialCommunityIcons
          name={species.isFavorite ? 'star' : 'star-outline'}
          size={24}
          color={species.isFavorite ? colors.secondary : colors.textMuted}
        />
      </Pressable>

      <View style={styles.infoCol}>
        <Text style={[styles.primaryName, { color: colors.text }]} numberOfLines={1}>
          {primaryName}
        </Text>
        <Text style={[styles.secondaryName, { color: colors.textMuted }]} numberOfLines={1}>
          {secondaryName}
        </Text>
        <Text
          style={[
            styles.rateText,
            { color: species.defaultRatePerCft > 0 ? colors.primary : colors.textMuted },
          ]}
        >
          {species.defaultRatePerCft > 0
            ? `${symbol}${formatCurrency(species.defaultRatePerCft)} ${t('common.perCft')}`
            : t('species.noDefaultRate')}
        </Text>
      </View>

      <View style={styles.actions}>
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
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  starBtn: {
    padding: 4,
  },
  infoCol: {
    flex: 1,
    gap: 2,
  },
  primaryName: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryName: {
    fontSize: 13,
  },
  rateText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconBtn: {
    padding: 4,
  },
});
```

Create `mobile/src/features/species/EditSpeciesModal.tsx`:

```tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NumericField } from '../../components/NumericField';
import type { CreateSpeciesInput, WoodSpecies } from '../../db';
import type { CurrencyCode } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import {
  createEmptySpeciesDraft,
  type SpeciesField,
  type SpeciesFormDraft,
  speciesToFormDraft,
  validateSpeciesForm,
} from './speciesForm';

interface EditSpeciesModalProps {
  visible: boolean;
  title: string;
  initialSpecies?: WoodSpecies;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (input: CreateSpeciesInput) => Promise<void>;
}

interface EditSpeciesFormBodyProps {
  title: string;
  initialSpecies?: WoodSpecies;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (input: CreateSpeciesInput) => Promise<void>;
}

function EditSpeciesFormBody({
  title,
  initialSpecies,
  currencyCode,
  colors,
  onClose,
  onSave,
}: EditSpeciesFormBodyProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  const [draft, setDraft] = useState<SpeciesFormDraft>(() =>
    initialSpecies ? speciesToFormDraft(initialSpecies) : createEmptySpeciesDraft(),
  );
  const [touched, setTouched] = useState<Partial<Record<SpeciesField, boolean>>>({});
  const [saving, setSaving] = useState(false);

  const evaluation = useMemo(() => validateSpeciesForm(draft), [draft]);

  const getError = (field: SpeciesField): string | undefined => {
    if (evaluation.valid) return undefined;
    const err = evaluation.fieldErrors[field];
    if (!err) return undefined;
    const raw = draft[field];
    if (!touched[field] && raw.trim().length === 0) return undefined;
    return t(err.key);
  };

  const handleSave = async () => {
    setTouched({ nameEn: true, nameBn: true, defaultRatePerCft: true });
    if (!evaluation.valid || saving) return;
    setSaving(true);
    try {
      await onSave(evaluation.value);
      onClose();
    } catch {
      // Caller surfaces alert; keep modal open with user edits intact.
    } finally {
      setSaving(false);
    }
  };

  const nameEnErr = getError('nameEn');
  const nameBnErr = getError('nameBn');
  const rateErr = getError('defaultRatePerCft');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
          <Text style={[styles.closeText, { color: colors.primary }]}>{t('common.close')}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('species.fields.nameEn')}
            </Text>
            <TextInput
              testID="species-name-en"
              value={draft.nameEn}
              onChangeText={(nameEn) => {
                setTouched((prev) => ({ ...prev, nameEn: true }));
                setDraft((prev) => ({ ...prev, nameEn }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, nameEn: true }))}
              placeholder={t('species.fields.nameEnPlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('species.fields.nameEn')}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: nameEnErr ? colors.danger : colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {nameEnErr ? (
              <Text style={[styles.error, { color: colors.danger }]}>{nameEnErr}</Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('species.fields.nameBn')}
            </Text>
            <TextInput
              testID="species-name-bn"
              value={draft.nameBn}
              onChangeText={(nameBn) => {
                setTouched((prev) => ({ ...prev, nameBn: true }));
                setDraft((prev) => ({ ...prev, nameBn }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, nameBn: true }))}
              placeholder={t('species.fields.nameBnPlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('species.fields.nameBn')}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: nameBnErr ? colors.danger : colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {nameBnErr ? (
              <Text style={[styles.error, { color: colors.danger }]}>{nameBnErr}</Text>
            ) : null}
          </View>

          <View style={styles.row}>
            <NumericField
              testID="species-rate"
              label={t('species.fields.defaultRate')}
              unit={symbol}
              value={draft.defaultRatePerCft}
              onChangeText={(defaultRatePerCft) => {
                setTouched((prev) => ({ ...prev, defaultRatePerCft: true }));
                setDraft((prev) => ({ ...prev, defaultRatePerCft }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, defaultRatePerCft: true }))}
              placeholder="0"
              error={rateErr}
              colors={colors}
            />
          </View>

          <Pressable
            testID="species-favorite-toggle"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: draft.isFavorite }}
            onPress={() => setDraft((prev) => ({ ...prev, isFavorite: !prev.isFavorite }))}
            style={[
              styles.favoriteRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons
              name={draft.isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={draft.isFavorite ? colors.secondary : colors.textMuted}
            />
            <Text style={[styles.favoriteText, { color: colors.text }]}>
              {t('species.fields.markFavorite')}
            </Text>
          </Pressable>

          <Pressable
            testID="species-save-btn"
            accessibilityRole="button"
            accessibilityState={{ disabled: !evaluation.valid || saving }}
            disabled={!evaluation.valid || saving}
            onPress={() => void handleSave()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: evaluation.valid ? colors.primary : colors.surfaceMuted,
                opacity: evaluation.valid && !saving ? 1 : 0.6,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                { color: evaluation.valid ? colors.primaryText : colors.textMuted },
              ]}
            >
              {t('common.save')}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Modal wrapping the species create/edit form; unmounts inner state when hidden. */
export function EditSpeciesModal({
  visible,
  title,
  initialSpecies,
  currencyCode,
  colors,
  onClose,
  onSave,
}: EditSpeciesModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <EditSpeciesFormBody
          title={title}
          initialSpecies={initialSpecies}
          currencyCode={currencyCode}
          colors={colors}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
  },
  error: {
    fontSize: 12,
    fontWeight: '500',
  },
  favoriteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
  },
  favoriteText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
```

- [ ] **Step 4: Run tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest --no-cache src/features/species/__tests__/speciesForm.test.ts src/features/species/__tests__/speciesComponents.test.tsx
npm run typecheck
```

Expected: All tests pass, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 2**

```bash
git add mobile/src/features/species/
git commit -m "feat(species): add pure species form validation, list item, and create/edit modal"
```

---

### Task 3: Species Rate-List Screen (`/species`), Settings Profile Card & Calculator Manage Link

**Files:**
- Create: `mobile/app/species.tsx`
- Modify: `mobile/app/_layout.tsx`
- Modify: `mobile/app/(tabs)/settings.tsx`
- Modify: `mobile/src/features/calculator/SpeciesPicker.tsx`
- Modify: `mobile/src/features/calculator/MeasurementForm.tsx`
- Modify: `mobile/app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: `listSpecies`, `createSpecies`, `updateSpecies`, `toggleSpeciesFavorite`, `deleteSpecies`, `CreateSpeciesInput`, `WoodSpecies` from `@/src/db`; `SpeciesListItem`, `EditSpeciesModal` from `@/src/features/species/`; `useSettings` (`shopName`, `userName`, `setShopName`, `setUserName`, `hydrated`, `language`, `currencyCode`, `colors`)
- Produces: Complete `/species` screen, Settings Profile & Species entry points, and Calculator Manage Species shortcut.

- [ ] **Step 1: Create `mobile/app/species.tsx`**

```tsx
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  createSpecies,
  type CreateSpeciesInput,
  deleteSpecies,
  listSpecies,
  toggleSpeciesFavorite,
  updateSpecies,
  type WoodSpecies,
} from '@/src/db';
import { EditSpeciesModal } from '@/src/features/species/EditSpeciesModal';
import { SpeciesListItem } from '@/src/features/species/SpeciesListItem';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Screen for managing local wood species, bilingual names, favorites, and default CFT rates. */
export default function SpeciesScreen() {
  const { t } = useTranslation();
  const db = useSQLiteContext();
  const { language, currencyCode, colors } = useSettings();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [modalMode, setModalMode] = useState<'closed' | 'create' | WoodSpecies>('closed');
  const requestIdRef = useRef(0);

  const loadSpecies = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const rows = await listSpecies(db);
      if (requestId === requestIdRef.current) {
        setSpeciesList(rows);
      }
    } catch {
      // Keep previous list if read fails.
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void loadSpecies();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadSpecies]),
  );

  const handleSaveSpecies = async (input: CreateSpeciesInput) => {
    try {
      if (modalMode === 'create') {
        await createSpecies(db, input);
      } else if (modalMode !== 'closed') {
        await updateSpecies(db, modalMode.id, input);
      }
      await loadSpecies();
    } catch (err) {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
      throw err;
    }
  };

  const handleToggleFavorite = async (id: number) => {
    try {
      await toggleSpeciesFavorite(db, id);
      await loadSpecies();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleConfirmDelete = (species: WoodSpecies) => {
    Alert.alert(t('species.confirm.deleteTitle'), t('species.confirm.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteSpecies(db, species.id);
              await loadSpecies();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  const isEditing = modalMode !== 'closed' && modalMode !== 'create';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setModalMode('create')}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.addBtnText, { color: colors.primaryText }]}>
            + {t('species.actions.add')}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={speciesList}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={speciesList.length === 0 ? styles.emptyList : styles.list}
        renderItem={({ item }) => (
          <SpeciesListItem
            species={item}
            language={language}
            currencyCode={currencyCode}
            colors={colors}
            onToggleFavorite={() => void handleToggleFavorite(item.id)}
            onEdit={() => setModalMode(item)}
            onDelete={() => handleConfirmDelete(item)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {t('species.emptyTitle')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {t('species.emptySubtitle')}
            </Text>
          </View>
        }
      />

      <EditSpeciesModal
        visible={modalMode !== 'closed'}
        title={isEditing ? t('species.editTitle') : t('species.addTitle')}
        initialSpecies={isEditing ? modalMode : undefined}
        currencyCode={currencyCode}
        colors={colors}
        onClose={() => setModalMode('closed')}
        onSave={handleSaveSpecies}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  addBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  list: {
    padding: SPACING.lg,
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

- [ ] **Step 2: Register `species` route in `mobile/app/_layout.tsx`**

In `mobile/app/_layout.tsx`, add `<Stack.Screen name="species" options={{ title: t('species.screenTitle') }} />` inside `<Stack>`.

- [ ] **Step 3: Add Shop/User Profile card and Manage Species nav card to `mobile/app/(tabs)/settings.tsx`**

Update `mobile/app/(tabs)/settings.tsx`:
- Import `MaterialCommunityIcons` from `@expo/vector-icons`, `useRouter` from `expo-router`, and `useEffect`, `useState`, `Alert`, `Pressable`, `TextInput`.
- Read `shopName`, `userName`, `hydrated`, `setShopName`, `setUserName` from `useSettings()`.
- Keep local `shopNameDraft`, `userNameDraft`, `savingProfile`, `savedBanner`, syncing from `shopName` / `userName` once `hydrated` becomes `true` (or when persisted values change).
- Compute `profileDirty = shopNameDraft.trim() !== shopName || userNameDraft.trim() !== userName`.
- **Save Profile** button calls `await setShopName(shopNameDraft)` and `await setUserName(userNameDraft)` inside `try / catch / finally`, showing `"Profile saved"` feedback banner on success and `Alert.alert` on error.
- **Manage Wood Species & Default Rates** pressable card routes via `router.push('/species')`.

- [ ] **Step 4: Add optional `onManagePress` shortcut to `SpeciesPicker.tsx`, `MeasurementForm.tsx`, and `app/(tabs)/index.tsx`**

- In `SpeciesPicker.tsx`: add optional `onManagePress?: () => void`; render a row header with `<Text>{t('calc.fields.species')}</Text>` and, when `onManagePress` is provided, a subtle `<Pressable onPress={onManagePress}><Text style={{ color: colors.primary }}>{t('calc.fields.manageSpecies')}</Text></Pressable>`.
- In `MeasurementForm.tsx`: add optional `onManageSpecies?: () => void` and pass `onManagePress={onManageSpecies}` to `<SpeciesPicker>`.
- In `mobile/app/(tabs)/index.tsx`: pass `onManageSpecies={() => router.push('/species')}` to `<MeasurementForm>`.

- [ ] **Step 5: Verify typecheck and full test suite**

Run from `mobile/`:

```bash
npm run typecheck
npm test
```

Expected: `typecheck` exits 0, all tests pass.

- [ ] **Step 6: Commit Task 3**

```bash
git add mobile/app/species.tsx mobile/app/_layout.tsx mobile/app/(tabs)/settings.tsx mobile/src/features/calculator/SpeciesPicker.tsx mobile/src/features/calculator/MeasurementForm.tsx mobile/app/(tabs)/index.tsx
git commit -m "feat(species,settings): add species rate-list screen, shop/user profile settings, and calculator manage link"
```

---

### Task 4: Pure Offline PDF Memo Template (`lotPdfTemplate.ts`) & Export/Print Wrapper (`pdfExport.ts`) (TDD)

**Files:**
- Create: `mobile/src/features/pdf/lotPdfTemplate.ts`
- Create: `mobile/src/features/pdf/pdfExport.ts`
- Test: `mobile/src/features/pdf/__tests__/lotPdfTemplate.test.ts`
- Test: `mobile/src/features/pdf/__tests__/pdfExport.test.ts`

**Interfaces:**
- Consumes: `LotWithItems`, `WoodSpecies` from `../../db`; `aggregateLotTotals`, `formatCbm`, `formatCft`, `formatCurrency` from `../../domain/math`; `AppLanguage` from `../../i18n`; `formatCurrencySymbol` from `../../theme`; `formatItemDimensions` from `../calculator/calculatorForm`; `* as Print` from `expo-print`; `* as Sharing` from `expo-sharing`
- Produces:
  - `mobile/src/features/pdf/lotPdfTemplate.ts`: `LotPdfTemplateParams`, `escapeHtml`, `buildLotPdfHtml`
  - `mobile/src/features/pdf/pdfExport.ts`: `PdfSharingUnavailableError`, `shareLotPdf`, `printLotMemo`

- [ ] **Step 1: Write failing tests for `lotPdfTemplate.ts` and `pdfExport.ts`**

Create `mobile/src/features/pdf/__tests__/lotPdfTemplate.test.ts`:

```ts
import type { LotWithItems, WoodSpecies } from '../../../db';
import { buildLotPdfHtml, escapeHtml } from '../lotPdfTemplate';

const SPECIES_MAP = new Map<number, WoodSpecies>([
  [1, { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1000, isFavorite: true }],
]);

const SAMPLE_LOT: LotWithItems = {
  id: 12,
  title: 'Yard Bill <Special> & "Test"',
  customerName: "Karim & Sons 'Timber'",
  notes: 'Cash paid <on site>',
  currencyCode: 'INR',
  totalCft: 16000 / 2304 + (10 * 6 * 2 * 4) / 144,
  totalCbm: (16000 / 2304 + (10 * 6 * 2 * 4) / 144) * 0.0283168466,
  totalAmount: (16000 / 2304) * 1000 + ((10 * 6 * 2 * 4) / 144) * 1200,
  createdAt: '2026-11-28T06:00:00.000Z',
  updatedAt: '2026-11-28T06:00:00.000Z',
  items: [
    {
      id: 1,
      lotId: 12,
      calcType: 'round_log',
      woodSpeciesId: 1,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      widthIn: null,
      thicknessIn: null,
      taperFactor: 1.0,
      quantity: 1,
      ratePerCft: 1000,
      volumeCft: 16000 / 2304,
      amount: (16000 / 2304) * 1000,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
    {
      id: 2,
      lotId: 12,
      calcType: 'sawn_timber',
      woodSpeciesId: null,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: null,
      widthIn: 6,
      thicknessIn: 2,
      taperFactor: 1.0,
      quantity: 4,
      ratePerCft: 1200,
      volumeCft: (10 * 6 * 2 * 4) / 144,
      amount: ((10 * 6 * 2 * 4) / 144) * 1200,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
  ],
};

describe('features/pdf/lotPdfTemplate', () => {
  it('escapes HTML special characters safely', () => {
    expect(escapeHtml(`<script>alert("x'&")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;',
    );
  });

  it('builds a self-contained offline English PDF memo with totals, shop header, and escaped fields', () => {
    const html = buildLotPdfHtml({
      lot: SAMPLE_LOT,
      speciesMap: SPECIES_MAP,
      language: 'en',
      shopName: '<Timber & Co>',
      userName: 'Rohan',
    });

    // Zero outbound URLs (Acceptance Criterion #6 offline privacy)
    expect(html).not.toMatch(/https?:\/\//i);

    // Header & escaped metadata
    expect(html).toContain('&lt;Timber &amp; Co&gt;');
    expect(html).toContain('Rohan');
    expect(html).toContain('Yard Bill &lt;Special&gt; &amp; &quot;Test&quot;');
    expect(html).toContain('Karim &amp; Sons &#39;Timber&#39;');
    expect(html).toContain('Cash paid &lt;on site&gt;');
    expect(html).toContain('2026-11-28');

    // Itemized dimensions, species, rates, and CFT (Acceptance Criterion #3)
    expect(html).toContain('Segun');
    expect(html).toContain('10 ft × 40 in');
    expect(html).toContain('6.94');
    expect(html).toContain('10 ft × 6 in × 2 in');
    expect(html).toContain('3.33');
    expect(html).toContain('₹1000.00');
    expect(html).toContain('₹1200.00');

    // Grand totals (6.9444 + 3.3333 = 10.2777 -> 10.28 CFT, 0.291 CBM, 5 pcs)
    expect(html).toContain('10.28');
    expect(html).toContain('0.291');
    expect(html).toContain('10944.44');
  });

  it('renders Bengali labels and species names when language is bn', () => {
    const html = buildLotPdfHtml({
      lot: { ...SAMPLE_LOT, currencyCode: 'BDT' },
      speciesMap: SPECIES_MAP,
      language: 'bn',
    });

    expect(html).toContain('গোল কাঠ');
    expect(html).toContain('চেরা কাঠ');
    expect(html).toContain('সেগুন');
    expect(html).toContain('মোট সিএফটি');
    expect(html).toContain('৳');
  });
});
```

Create `mobile/src/features/pdf/__tests__/pdfExport.test.ts`:

```ts
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { LotWithItems } from '../../../db';
import { PdfSharingUnavailableError, printLotMemo, shareLotPdf } from '../pdfExport';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const SAMPLE_LOT: LotWithItems = {
  id: 1,
  title: 'Test Lot',
  customerName: '',
  notes: '',
  currencyCode: 'INR',
  totalCft: 16000 / 2304,
  totalCbm: (16000 / 2304) * 0.0283168466,
  totalAmount: 0,
  createdAt: '2026-11-28T06:00:00.000Z',
  updatedAt: '2026-11-28T06:00:00.000Z',
  items: [
    {
      id: 1,
      lotId: 1,
      calcType: 'round_log',
      woodSpeciesId: null,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      widthIn: null,
      thicknessIn: null,
      taperFactor: 1.0,
      quantity: 1,
      ratePerCft: 0,
      volumeCft: 16000 / 2304,
      amount: 0,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
  ],
};

describe('features/pdf/pdfExport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('generates PDF via expo-print and opens Android share sheet via expo-sharing', async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///data/cache/Print/lot-1.pdf',
    });
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);

    const uri = await shareLotPdf(
      {
        lot: SAMPLE_LOT,
        speciesMap: new Map(),
        language: 'en',
        shopName: 'Sawmill',
      },
      'Share Wood CFT Memo',
    );

    expect(uri).toBe('file:///data/cache/Print/lot-1.pdf');
    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('Sawmill'),
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///data/cache/Print/lot-1.pdf', {
      mimeType: 'application/pdf',
      UTI: '.pdf',
      dialogTitle: 'Share Wood CFT Memo',
    });
  });

  it('throws PdfSharingUnavailableError when Sharing is unavailable', async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///data/cache/Print/lot-1.pdf',
    });
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);

    await expect(
      shareLotPdf(
        { lot: SAMPLE_LOT, speciesMap: new Map(), language: 'en' },
        'Share',
      ),
    ).rejects.toThrow(PdfSharingUnavailableError);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('prints memo HTML via Print.printAsync', async () => {
    (Print.printAsync as jest.Mock).mockResolvedValue(undefined);

    await printLotMemo({
      lot: SAMPLE_LOT,
      speciesMap: new Map(),
      language: 'en',
    });

    expect(Print.printAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('Test Lot'),
    });
  });
});
```

- [ ] **Step 2: Run tests to verify RED failure**

Run from `mobile/`:

```bash
npx jest src/features/pdf/__tests__/lotPdfTemplate.test.ts src/features/pdf/__tests__/pdfExport.test.ts
```

Expected: FAIL — cannot find modules `../lotPdfTemplate` and `../pdfExport`.

- [ ] **Step 3: Implement `lotPdfTemplate.ts` and `pdfExport.ts`**

Create `mobile/src/features/pdf/lotPdfTemplate.ts`:

```ts
import type { LotWithItems, WoodSpecies } from '../../db';
import {
  aggregateLotTotals,
  formatCbm,
  formatCft,
  formatCurrency,
} from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import bn from '../../i18n/locales/bn.json';
import en from '../../i18n/locales/en.json';
import { formatCurrencySymbol } from '../../theme';
import { formatItemDimensions } from '../calculator/calculatorForm';

export interface LotPdfTemplateParams {
  lot: LotWithItems;
  speciesMap: ReadonlyMap<number, WoodSpecies>;
  language: AppLanguage;
  shopName?: string;
  userName?: string;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes HTML special characters to prevent markup corruption or injection. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/** Builds a self-contained offline A4 HTML memo for a saved timber lot. */
export function buildLotPdfHtml({
  lot,
  speciesMap,
  language,
  shopName,
  userName,
}: LotPdfTemplateParams): string {
  const dict = language === 'bn' ? bn : en;
  const symbol = formatCurrencySymbol(lot.currencyCode);
  const totals = aggregateLotTotals(
    lot.items.map((item) => ({
      quantity: item.quantity,
      volumeCft: item.volumeCft,
      amount: item.amount,
    })),
  );

  const headerTitle = (shopName ?? '').trim() || dict.app.name;
  const preparedBy = (userName ?? '').trim();
  const dateText = lot.createdAt.slice(0, 10);

  const rowsHtml = lot.items
    .map((item, idx) => {
      const modeLabel =
        item.calcType === 'round_log'
          ? dict.calc.modes.roundLog
          : item.calcType === 'sawn_timber'
            ? dict.calc.modes.sawnTimber
            : dict.calc.modes.standingTree;

      const sp = item.woodSpeciesId ? speciesMap.get(item.woodSpeciesId) : undefined;
      const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : '';

      const dimensions = formatItemDimensions(item, {
        ft: dict.units.ft,
        in: dict.units.in,
        m: dict.units.m,
        cm: dict.units.cm,
        taperPrefix: dict.lot.detail.taperTag.replace('{{value}}', '').trim(),
      });

      const rateCell =
        item.ratePerCft > 0 ? `${symbol}${formatCurrency(item.ratePerCft)}` : '—';
      const amountCell =
        item.amount > 0 ? `${symbol}${formatCurrency(item.amount)}` : '—';

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>
            <div class="item-type">${escapeHtml(modeLabel)}</div>
            ${speciesName ? `<div class="item-species">${escapeHtml(speciesName)}</div>` : ''}
          </td>
          <td class="mono">${escapeHtml(dimensions)}</td>
          <td class="num">${item.quantity}</td>
          <td class="num bold">${formatCft(item.volumeCft)}</td>
          <td class="num">${escapeHtml(rateCell)}</td>
          <td class="num bold">${escapeHtml(amountCell)}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${language}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Noto Sans Bengali', 'Noto Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1A1C19;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      border-bottom: 2px solid #1B5E20;
      padding-bottom: 12px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .shop-name {
      font-size: 20px;
      font-weight: 800;
      color: #1B5E20;
      margin: 0 0 4px 0;
    }
    .badge {
      display: inline-block;
      background: #E8F5E9;
      color: #1B5E20;
      border: 1px solid #1B5E20;
      border-radius: 4px;
      padding: 2px 8px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.4px;
    }
    .meta-right {
      text-align: right;
      font-size: 12px;
    }
    .lot-title {
      font-size: 16px;
      font-weight: 700;
      margin: 0 0 6px 0;
    }
    .meta-line {
      color: #454943;
      margin: 2px 0;
    }
    .summary-grid {
      display: flex;
      gap: 10px;
      margin-bottom: 16px;
    }
    .summary-box {
      flex: 1;
      border: 1px solid #DDD8CE;
      background: #F7F5F0;
      border-radius: 6px;
      padding: 8px 10px;
    }
    .summary-box.highlight {
      background: #1B5E20;
      border-color: #1B5E20;
      color: #FFFFFF;
    }
    .summary-label {
      font-size: 10px;
      text-transform: uppercase;
      opacity: 0.85;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .summary-val {
      font-size: 16px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    th {
      background: #EFECE4;
      color: #1A1C19;
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      padding: 8px 6px;
      border-top: 1px solid #C8C2B6;
      border-bottom: 1px solid #C8C2B6;
    }
    th.num, td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    td {
      padding: 7px 6px;
      border-bottom: 1px solid #E5E1D8;
      vertical-align: top;
    }
    .item-type {
      font-weight: 700;
    }
    .item-species {
      font-size: 11px;
      color: #9C5A1A;
      font-weight: 600;
    }
    .mono {
      font-variant-numeric: tabular-nums;
    }
    .bold {
      font-weight: 700;
    }
    .notes-box {
      border: 1px solid #DDD8CE;
      background: #FAF8F4;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 16px;
      font-size: 11px;
    }
    .footer {
      border-top: 1px solid #DDD8CE;
      padding-top: 8px;
      font-size: 10px;
      color: #5C615A;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="shop-name">${escapeHtml(headerTitle)}</h1>
      <span class="badge">${escapeHtml(dict.pdf.memoBadge)}</span>
      ${
        preparedBy
          ? `<div class="meta-line" style="margin-top:6px;">${escapeHtml(dict.pdf.preparedByLabel)}: <strong>${escapeHtml(preparedBy)}</strong></div>`
          : ''
      }
    </div>
    <div class="meta-right">
      <div class="lot-title">${escapeHtml(lot.title)}</div>
      <div class="meta-line">${escapeHtml(dict.pdf.lotPrefix)} #${lot.id} · ${escapeHtml(dict.pdf.dateLabel)}: ${escapeHtml(dateText)}</div>
      ${
        lot.customerName.trim()
          ? `<div class="meta-line">${escapeHtml(dict.pdf.customerLabel)}: <strong>${escapeHtml(lot.customerName)}</strong></div>`
          : ''
      }
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.pieces)}</div>
      <div class="summary-val">${totals.totalPieces}</div>
    </div>
    <div class="summary-box highlight">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalCft)}</div>
      <div class="summary-val">${formatCft(totals.totalCft)}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalCbm)}</div>
      <div class="summary-val">${formatCbm(totals.totalCbm)}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalAmount)}</div>
      <div class="summary-val">${escapeHtml(symbol)}${formatCurrency(totals.totalAmount)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="num">${escapeHtml(dict.pdf.columns.hash)}</th>
        <th>${escapeHtml(dict.pdf.columns.item)}</th>
        <th>${escapeHtml(dict.pdf.columns.dimensions)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.qty)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.cft)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.rate)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.amount)}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  ${
    lot.notes.trim()
      ? `<div class="notes-box"><strong>${escapeHtml(dict.pdf.notesLabel)}:</strong> ${escapeHtml(lot.notes)}</div>`
      : ''
  }

  <div class="footer">${escapeHtml(dict.pdf.footer)}</div>
</body>
</html>`;
}
```

Create `mobile/src/features/pdf/pdfExport.ts`:

```ts
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { buildLotPdfHtml, type LotPdfTemplateParams } from './lotPdfTemplate';

export class PdfSharingUnavailableError extends Error {
  constructor() {
    super('PDF sharing is unavailable on this device.');
    this.name = 'PdfSharingUnavailableError';
  }
}

/** Generates a local PDF bill in cache and opens the OS share sheet offline. */
export async function shareLotPdf(
  params: LotPdfTemplateParams,
  dialogTitle: string,
): Promise<string> {
  const html = buildLotPdfHtml(params);
  const { uri } = await Print.printToFileAsync({ html });
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new PdfSharingUnavailableError();
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: '.pdf',
    dialogTitle,
  });
  return uri;
}

/** Sends a lot memo directly to the native print / Save-as-PDF dialog offline. */
export async function printLotMemo(params: LotPdfTemplateParams): Promise<void> {
  const html = buildLotPdfHtml(params);
  await Print.printAsync({ html });
}
```

- [ ] **Step 4: Run tests and typecheck (GREEN)**

Run from `mobile/`:

```bash
npx jest src/features/pdf/__tests__/lotPdfTemplate.test.ts src/features/pdf/__tests__/pdfExport.test.ts
npm run typecheck
```

Expected: All tests pass, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 4**

```bash
git add mobile/src/features/pdf/
git commit -m "feat(pdf): add offline HTML memo template and expo-print/sharing export service"
```

---

### Task 5: Wire Share PDF & Print Actions on Saved Lot Detail (`/lot/[id]`) + Full Milestone 3 Verification

**Files:**
- Modify: `mobile/app/lot/[id].tsx`

**Interfaces:**
- Consumes: `shareLotPdf`, `printLotMemo`, `PdfSharingUnavailableError` from `@/src/features/pdf/pdfExport`; `shopName`, `userName`, `language`, `unitSystem`, `colors` from `@/src/state/SettingsContext`
- Produces: Complete **Share PDF** and **Print** export workflow on Saved Lot Detail (`app/lot/[id].tsx`).

- [ ] **Step 1: Add Share PDF & Print buttons to `mobile/app/lot/[id].tsx`**

Update `mobile/app/lot/[id].tsx`:
- Import `MaterialCommunityIcons` from `@expo/vector-icons` and `PdfSharingUnavailableError`, `printLotMemo`, `shareLotPdf` from `@/src/features/pdf/pdfExport`.
- Read `shopName` and `userName` from `useSettings()`.
- Track `const [exporting, setExporting] = useState(false);`.
- Add `handleSharePdf` and `handlePrintMemo` guarded by `if (!lot || lot.items.length === 0 || exporting) return;`, setting `exporting` true/false in `try / catch / finally`, catching `PdfSharingUnavailableError` with `t('pdf.errors.sharingUnavailable')` and generic errors with `t('pdf.errors.exportFailed')`.
- Render an export button row directly below the metadata card (`lot.items.length > 0` or disabled when empty):
  - **Share PDF** button (`backgroundColor: colors.secondary`, text/icon `colors.secondaryText`)
  - **Print** button (`backgroundColor: colors.surface`, `borderColor: colors.border`, text/icon `colors.text`)

- [ ] **Step 2: Run full Milestone 3 verification suite**

Run from `mobile/`:

```bash
npm run typecheck
npm test -- --no-cache
npm test
CI=1 npx expo-doctor || true
```

Expected:
- `npm run typecheck`: exits 0 (0 errors)
- `npm test -- --no-cache` and `npm test`: all Phase 1 + Milestone 2 + Milestone 3 suites pass with 0 failures
- `CI=1 npx expo-doctor`: confirms `expo-print` and `expo-sharing` pass cleanly (note any pre-existing 4 SDK 58 patch warnings unchanged from Phase 1/M2).

- [ ] **Step 3: Commit Task 5**

```bash
git add mobile/app/lot/[id].tsx
git commit -m "feat(lot): add offline Share PDF and Print actions on Saved Lot Detail screen"
```
