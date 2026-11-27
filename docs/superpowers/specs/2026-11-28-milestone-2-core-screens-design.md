# Wood CFT Calculator — Milestone 2 (Core Screens & Bilingual UI) Design Spec

**Date:** 2026-11-28  
**Status:** Draft for review  
**Source PRD/TRD:** Wood CFT Calculator PRD and TRD (Final v1.1 — Decisions locked)  
**Baseline:** Phase 1 merged on `master` (`0b4efca`, 8 test suites / 41 tests passing)  
**Target Scope:** Milestone 2 — Core screens for Round Log, Sawn Timber, Standing Tree, Lot Cart, History + Saved Lot Detail/Edit, Light/Dark theme, and English/Bengali (`i18next`) UI toggle.

---

## 1. Purpose & Boundaries

Milestone 2 builds the complete offline manual calculation, lot-building, history-management, and bilingual UI experience on top of Phase 1's pure TypeScript math engine (`mobile/src/domain/math/`) and local SQLite persistence layer (`mobile/src/db/`).

### In Scope for Milestone 2
- **Bilingual UI (`i18next` + `react-i18next`):** Static offline JSON bundles (`en.json`, `bn.json`) with one-tap **EN / বাংলা** toggle in the Calculator header and in Settings; wood species render `nameEn` or `nameBn` according to active language.
- **Light & Dark Theme (`ThemeContext` via `SettingsContext`):** High-contrast Warm Timber & Deep Forest design tokens using pure React Native `StyleSheet` and `@expo/vector-icons`, supporting `'system' | 'light' | 'dark'` persisted in SQLite `app_settings`.
- **Calculator Screen (`app/(tabs)/index.tsx`):** Live-updating Round Log (Hoppus), Sawn Timber, and Standing Tree (taper factor `0.70–1.00`, default `1.00`) modes; Imperial (`ft`/`in`) and Metric (`m`/`cm`) input with automatic Bengali numeral (`০–৯`) normalization; wood species chip picker; optional rate per CFT; inline field validation; and fast **Add to Lot** workflow.
- **Lot Cart (`app/(tabs)/lot.tsx`) & Draft Resilience (`LotCartContext`):** Multi-item calculation list with live aggregate totals (pieces, CFT, CBM, amount), lot metadata (title, customer name, notes), one-tap "Apply rate to all items", per-item edit/delete, SQLite-backed JSON draft persistence (`app_settings` key `'active_lot_draft'`), and atomic **Save Lot** via `createLotWithItems`.
- **History (`app/(tabs)/history.tsx`) & Saved Lot Detail/Edit (`app/lot/[id].tsx`):** Search saved lots by title, customer name, or date; inspect full itemized lot; edit metadata (`updateLotMetadata`); add/edit/delete individual rows (`addItemToLot`, `updateLotItem`, `deleteLotItem`); and delete lots (`deleteLot`) behind native confirmation alerts.
- **Settings Basics (`app/(tabs)/settings.tsx`):** Persisted preferences for Language (`en`/`bn`), Theme (`system`/`light`/`dark`), Default Unit System (`imperial`/`metric`), and Currency (`INR ₹`/`BDT ৳`).

### Explicit Non-Goals for Milestone 2
- Offline PDF memo generation (`expo-print`, `expo-sharing`), custom wood species CRUD/rate-list management UI, and shop/user profile memo header (Milestone 3).
- Audio capture, stateless Node.js voice proxy (`api/`), Gemini Bengali voice extraction, and `expo-speech-recognition` offline fallback (Milestone 4).
- EAS Build closed testing and Play Store release artifacts (Milestone 5).
- Any outbound network requests, analytics, ads, or user accounts.

---

## 2. Dependencies & Directory Architecture

### 2.1 New Packages in `mobile/`
- Runtime (`npx expo install` / `npm install`):
  - `i18next`
  - `react-i18next`
  - `@expo/vector-icons` (verified via `npx expo install @expo/vector-icons` so version matches Expo SDK 58)
- DevDependency (`npx expo install ... --dev`):
  - `@testing-library/react-native` (v14+ for Expo SDK 58 / React 19.3)

### 2.2 File Structure Inside `mobile/`

```text
mobile/
├── app/
│   ├── _layout.tsx                    # SQLiteProvider -> SettingsProvider -> LotCartProvider -> Stack
│   ├── (tabs)/
│   │   ├── _layout.tsx                # Themed 4-tab navigator with icons + Lot count badge
│   │   ├── index.tsx                  # Calculator screen
│   │   ├── lot.tsx                    # Active Lot Cart screen
│   │   ├── history.tsx                # Saved Lots History + live search screen
│   │   └── settings.tsx               # Language, Theme, Units, Currency settings screen
│   └── lot/
│       └── [id].tsx                   # Saved Lot Detail & Edit screen
└── src/
    ├── db/
    │   └── types.ts                   # Additive: add 'active_lot_draft' to AppSettingKey
    ├── theme/
    │   ├── tokens.ts                  # Light & Dark ThemeColors + spacing/radius/typography tokens
    │   └── index.ts
    ├── i18n/
    │   ├── locales/
    │   │   ├── en.json                # Complete English UI strings
    │   │   └── bn.json                # Complete Bengali UI strings (100% key parity with en.json)
    │   ├── index.ts                   # i18next initialization (synchronous static resources, fallback 'en')
    │   └── __tests__/
    │       └── i18n.test.ts           # Key parity & language switching tests
    ├── state/
    │   ├── SettingsContext.tsx        # Hydrates/persists language, theme, unitSystem, currencyCode + theme tokens
    │   └── LotCartContext.tsx         # Active lot cart items/metadata + SQLite JSON draft backup
    ├── components/
    │   ├── SegmentedControl.tsx       # Reusable accessible segmented pill selector (minHeight 44-48)
    │   └── NumericField.tsx           # Labeled numeric input with unit suffix & inline error message
    └── features/
        ├── calculator/
        │   ├── calculatorForm.ts      # Pure TS parser (Bengali digit norm, ft/in, m/cm), evaluation & error mapping
        │   ├── LiveResultCard.tsx     # Tabular-nums CFT / CBM / per-piece / Amount readout
        │   ├── SpeciesPicker.tsx      # Localized horizontal species chip selector
        │   ├── MeasurementForm.tsx    # Reusable Round Log / Sawn Timber / Standing Tree form
        │   └── __tests__/
        │       ├── calculatorForm.test.ts
        │       └── MeasurementForm.test.tsx
        ├── lot/
        │   ├── lotDraft.ts            # Pure TS draft serializer/parser, default lot title, apply-rate-to-all
        │   ├── LotSummaryCard.tsx     # Pieces, Total CFT, Total CBM, Total Amount header card
        │   ├── LotItemRow.tsx         # Reusable itemized row card (Lot Cart + Saved Lot Detail)
        │   ├── EditItemModal.tsx      # Modal wrapping MeasurementForm for editing/adding items
        │   └── __tests__/
        │       └── lotDraft.test.ts
        └── history/
            ├── LotHistoryCard.tsx     # Saved lot card (title, customer, date, CFT/CBM, amount)
            └── EditLotMetadataModal.tsx # Modal for editing saved lot title, customer, notes, currency
```

---

## 3. Theme, Bilingual `i18next` & `SettingsContext`

### 3.1 Theme Tokens (`src/theme/tokens.ts`)

High-contrast **Warm Timber & Deep Forest** palette designed for outdoor timber-yard sunlight readability:

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `background` | `#F7F5F0` | `#121412` | Screen canvas |
| `surface` | `#FFFFFF` | `#1C201C` | Cards, inputs, modals |
| `surfaceMuted` | `#EFECE4` | `#252B25` | Segmented control tracks, subtle chips |
| `primary` | `#1B5E20` | `#66BB6A` | Primary CTA, active tab, live CFT accent |
| `primaryText` | `#FFFFFF` | `#0B1A0D` | Text/icons on `primary` |
| `secondary` | `#9C5A1A` | `#E09F3E` | Timber accent, standing-tree/species highlights |
| `text` | `#1A1C19` | `#F2F4F0` | Primary text |
| `textMuted` | `#5C615A` | `#A4ABA2` | Secondary labels, hints, placeholders |
| `border` | `#DDD8CE` | `#2E352E` | Card & input borders |
| `danger` | `#C62828` | `#EF5350` | Validation errors & delete actions |
| `dangerSurface` | `#FDECEA` | `#331B1B` | Error banners / destructive button fill |
| `successSurface` | `#E8F5E9` | `#19301C` | Feedback toast background |

- Minimum touch target height: `48` for primary buttons, segmented controls, and numeric inputs.
- All numeric readouts use `fontVariant: ['tabular-nums']` to prevent horizontal layout jitter while typing.

### 3.2 Bilingual `i18next` (`src/i18n/`)
- Initialized synchronously with static JSON imports (`en.json`, `bn.json`), `fallbackLng: 'en'`, `interpolation: { escapeValue: false }`, and `compatibilityJSON: 'v4'` (standard modern `i18next`).
- No HTTP backend or async loader — 100% offline in airplane mode.
- Helper `formatCurrencySymbol(code: CurrencyCode): string` returns `'₹'` for `'INR'` and `'৳'` for `'BDT'`.
- Species labels select `language === 'bn' ? species.nameBn : species.nameEn`.

### 3.3 `SettingsContext` (`src/state/SettingsContext.tsx`)
- Hydrates once on mount inside `<SQLiteProvider>` using `getAllSettings(db)` from `src/db`:
  - `language: 'en' | 'bn'` (default `'en'`)
  - `theme: 'system' | 'light' | 'dark'` (default `'system'`)
  - `unitSystem: UnitSystem` (`'imperial' | 'metric'`, default `'imperial'`)
  - `currencyCode: CurrencyCode` (`'INR' | 'BDT'`, default `'INR'`)
- Synchronizes `i18n.changeLanguage(language)` immediately on hydration and on every `setLanguage` call.
- Resolves `resolvedColorScheme = theme === 'system' ? (systemScheme ?? 'light') : theme` and exposes `colors: ThemeColors` and `isDark: boolean`.
- Every setter (`setLanguage`, `setTheme`, `setUnitSystem`, `setCurrencyCode`) updates React state optimistically and persists to SQLite via `setSetting(db, key, value)`.

---

## 4. Calculator Engine UI & Reusable `MeasurementForm`

### 4.1 Pure Form Logic (`src/features/calculator/calculatorForm.ts`)

Separates string/keypad parsing from React UI so every edge case is unit-tested cleanly:
- **Bengali numeral normalization:** `normalizeNumericInput(raw: string): string` maps Bengali digits `০১২৩৪৫৬৭৮৯` (`U+09E6..U+09EF`) to ASCII `0123456789` and trims whitespace before numeric parsing.
- **Form draft state (`MeasurementFormDraft`):**
  ```ts
  export interface MeasurementFormDraft {
    calcType: CalcType;
    unitSystem: UnitSystem;
    lengthMajor: string;      // ft (imperial) or m (metric)
    lengthMinor: string;      // in (imperial, optional -> 0) or cm (metric, optional -> 0)
    girthMajor: string;       // ft (imperial, optional -> 0) or m (metric, optional -> 0)
    girthMinor: string;       // in (imperial) or cm (metric)
    widthInput: string;       // in (imperial) or cm (metric)
    thicknessInput: string;   // in (imperial) or cm (metric)
    taperFactor: string;      // default '1.00' (standing_tree only)
    quantity: string;         // default '1'
    ratePerCft: string;       // optional -> 0
    woodSpeciesId: number | null;
  }
  ```
- **Conversion & validation (`evaluateMeasurementForm(draft)`):**
  - Parses each field with strict numeric checking (rejecting malformed strings like `'12..3'` or `'abc'` with `NOT_FINITE`).
  - Validates non-negative sub-components via Phase 1's `validateImperialComponents` / `validateMetricComponents`.
  - Converts components into canonical imperial units via `feetInchesToFeet`, `feetInchesToInches`, `metersCmToFeet`, `metersCmToInches`.
  - Evaluates via Phase 1's `calculateVolume(canonicalInput)`.
  - Returns `{ valid: true, canonicalInput, lotItemInput, result } | { valid: false, fieldErrors, result: null }`, mapping canonical errors (`lengthFt`, `girthIn`, `widthIn`, `thicknessIn`, `taperFactor`, `quantity`, `ratePerCft`) to form field keys with i18n translation keys + min/max interpolation params.
- **Reverse conversion for editing (`lotItemToFormDraft(item)`):**
  - Converts a saved `LotItemRecord` or `DraftLotItem` back into a `MeasurementFormDraft` matching `item.unitSystem` (using `feetToMeters` / `inchesToCm` when `unitSystem === 'metric'`, formatted cleanly without trailing `.00` clutter) so editing existing rows preserves the user's original unit system and taper factor.
  - When `MeasurementForm` submits an edited item, it preserves the original `inputSource` and `rawTranscript` (defaulting to `'manual'` and `null` for new entries).
- **Readable dimension formatting (`formatItemDimensions(item, labels)`):**
  - Pure helper formatting Round Log, Sawn Timber, and Standing Tree dimensions in the item's `unitSystem` (imperial `ft`/`in` or metric `m`/`cm`), including taper factor when `< 1.00`, reused by both Lot Cart and Saved Lot Detail rows.

### 4.2 Calculator Screen (`app/(tabs)/index.tsx`) & `MeasurementForm.tsx`
- **Root Stack theming (`app/_layout.tsx`):** Wraps an inner `RootNavigator` inside `<SQLiteProvider> -> <SettingsProvider> -> <LotCartProvider>` so both `(tabs)` and `/lot/[id]` headers reflect the active theme colors and localized titles.
- **Header:** App title + quick **EN / বাংলা** pill + quick **ft·in / m·cm** pill (updating `SettingsContext`).
- **Mode tabs:** 3-segment selector for **Round Log**, **Sawn Timber**, **Standing Tree**.
- **Live Result Card (`LiveResultCard.tsx`):** Shows live `formatCft(totalCft)` CFT, `formatCbm(totalCbm)` CBM, per-piece CFT (when `quantity > 1`), and `formatCurrency(amount)` (when `ratePerCft > 0`).
- **Inputs:**
  - Round Log: Length (`ft` + `in` or `m` + `cm`), Girth (`ft` optional + `in`, or `m` optional + `cm`), Quantity (`-` / `+` stepper + numeric field).
  - Sawn Timber: Length (`ft` + `in` or `m` + `cm`), Width (`in` or `cm`), Thickness (`in` or `cm`), Quantity stepper.
  - Standing Tree: Usable Height (`ft` + `in` or `m` + `cm`), Breast-Height Girth (`ft` optional + `in`, or `m` optional + `cm`), Taper Factor quick chips (`1.00`, `0.90`, `0.85`, `0.80`, `0.70`) + editable decimal input, Quantity stepper.
  - Optional Species chip strip (`SpeciesPicker.tsx`, refreshes on focus from `listSpecies(db)`) + optional Rate/CFT field (selecting a species with `defaultRatePerCft > 0` pre-fills Rate/CFT if currently empty).
- **Validation & submission UX:**
  - Inline error text appears below any field once edited (touched) or when non-empty and invalid.
  - **Add to Lot** button is disabled whenever `!evaluation.valid`.
  - On tap **Add to Lot**: appends the computed item to `LotCartContext`, shows a dismissible banner (`Added 6.94 CFT` + `View Lot` link navigating to `/(tabs)/lot`), and resets only the dimension fields + quantity back to `'1'` (retaining mode, unit system, species, and rate for rapid multi-log logging).

---

## 5. Lot Cart, History & Saved Lot Detail/Edit

### 5.1 Additive `AppSettingKey` (`mobile/src/db/types.ts`)
Add `'active_lot_draft'` to the `AppSettingKey` union (no SQLite DDL or migration changes required — `app_settings` is already a `key TEXT PRIMARY KEY, value TEXT NOT NULL` table).

### 5.2 Pure Draft Helpers (`src/features/lot/lotDraft.ts`)
- `DraftLotItem`: `{ clientId: string; input: LotItemInput; volumeCft: number; amount: number }`.
- `ActiveLotDraft`: `{ title: string; customerName: string; notes: string; items: DraftLotItem[] }`.
- `serializeLotDraft(draft)` / `parseLotDraft(raw)`: validates JSON structure strictly on hydrate; returns empty draft on `null`, invalid JSON, or corrupted shapes so bad draft data can never crash startup.
- `applyRateToAllDraftItems(items, ratePerCft)`: updates every item's `ratePerCft` and recomputes `amount = volumeCft * ratePerCft` from full-precision `volumeCft` (rejects negative/non-finite rates).
- `buildDefaultLotTitle(language, date = new Date())`: generates a clean fallback title when the user saves without typing one (e.g., `Lot · 2026-11-28` / `লট · 2026-11-28`).

### 5.3 `LotCartContext` (`src/state/LotCartContext.tsx`)
- Hydrates `ActiveLotDraft` from `getSetting(db, 'active_lot_draft')` on mount.
- Persists updates to `setSetting(db, 'active_lot_draft', serializeLotDraft(next))` (and deletes the key on clear or save).
- Exposes: `draft`, `totals` (`aggregateLotTotals`), `itemCount`, `addItem(itemInput)`, `updateItem(clientId, itemInput)`, `removeItem(clientId)`, `setMetadata(patch)`, `applyRateToAll(ratePerCft)`, `clearCart()`, `saveLot(currencyCode)`.
- `saveLot(currencyCode)` calls `createLotWithItems(db, { title: trimmed || defaultTitle, customerName, notes, currencyCode }, items.map(i => i.input))`, clears the cart + draft key only after the SQLite transaction succeeds, and returns the saved `LotWithItems`.

### 5.4 Lot Cart Screen (`app/(tabs)/lot.tsx`)
- Top `LotSummaryCard`: Total Pieces, Total CFT, Total CBM, Total Amount (in active currency).
- Metadata card: Lot Title input, Customer Name input, Notes input, and **"Apply rate to all"** inline row (rate input + `Apply` button).
- Itemized list using `LotItemRow`: calc type badge, species name (localized), readable dimensions summary, quantity, CFT (`2dp`), rate, amount, plus **Edit** (opens `EditItemModal`) and **Delete** icon buttons.
- Bottom action bar: **Clear** (with `Alert.alert` confirmation) and primary **Save Lot** button (disabled while empty or saving). On save success, navigates via `router.push(\`/lot/\${saved.id}\`)`.
- Empty state when `items.length === 0` with a button routing to `/(tabs)` (Calculator).

### 5.5 History Screen (`app/(tabs)/history.tsx`)
- Search input at top filtering saved lots via `listLots(db, { query })` across title, customer name, and date (`YYYY-MM-DD`).
- Reloads via `useFocusEffect` whenever the tab gains focus so newly saved, edited, or deleted lots stay synchronized with SQLite.
- Renders `FlatList` of `LotHistoryCard` rows (title, customer name, formatted date, total CFT, total CBM, total amount in the lot's stored `currencyCode`).
- Tapping a card pushes `/lot/${lot.id}`. Empty state distinguishes between "no saved lots yet" and "no search matches".

### 5.6 Saved Lot Detail & Edit Screen (`app/lot/[id].tsx`)
- Registered in root `app/_layout.tsx` `<Stack>` with localized header title and back button.
- Loads `getLotById(db, id)` and `listSpecies(db)` on mount/focus; displays a friendly not-found state if the ID is invalid or deleted.
- Displays `LotSummaryCard`, customer/notes/date metadata card with an **Edit Details** button (`EditLotMetadataModal` -> `updateLotMetadata`), itemized `LotItemRow` list, **+ Add Item** button (`EditItemModal` -> `addItemToLot`), per-row **Edit** (`EditItemModal` -> `updateLotItem`) and **Delete** (confirmation alert -> `deleteLotItem`), and a **Delete Lot** destructive button (confirmation alert -> `deleteLot` + `router.back()`).

---

## 6. Error Handling & Offline Guarantees

- **Zero network dependency:** Every screen, translation bundle, calculation, and database call operates 100% locally with airplane mode on.
- **SQLite error resilience:** Every repository call in screens catches unexpected SQLite errors and surfaces a localized alert without losing user input in the active form/cart.
- **Safe draft recovery:** Corrupted `active_lot_draft` JSON falls back to an empty cart without blocking app startup.
- **Destructive action guards:** Clearing the active cart, deleting a saved lot item, or deleting a saved lot always requires explicit `Alert.alert` confirmation.

---

## 7. Testing & Verification Plan

All tests run via `npm test` in `mobile/` alongside all 41 existing Phase 1 tests:

1. **Pure Unit Tests:**
   - `src/i18n/__tests__/i18n.test.ts`: asserts recursive key parity between `en.json` and `bn.json` (no missing or extra keys, no empty strings) and verifies `i18n.changeLanguage('bn')` switches translated output.
   - `src/features/calculator/__tests__/calculatorForm.test.ts`: verifies imperial (`ft + in`), metric (`m + cm`), Bengali digits (`৪০`, `১০`), Standing Tree taper bounds, inline error-to-field mapping, and `lotItemToFormDraft` edit round-trip for all 3 `calcType` modes.
   - `src/features/lot/__tests__/lotDraft.test.ts`: verifies draft serialization/parsing, malformed JSON recovery, default title generation, and `applyRateToAllDraftItems` full-precision recalculation.
2. **Component Integration Tests (`@testing-library/react-native` v14+):**
   - `src/features/calculator/__tests__/MeasurementForm.test.tsx`:
     - Entering Round Log `length = 10 ft`, `girth = 40 in` displays live `6.94` CFT and `0.197` CBM, enables **Add to Lot**, and emits the validated `LotItemInput` on press.
     - Empty or invalid (`0`, out-of-range) input disables **Add to Lot** and renders inline validation error text.
     - Switching to **Sawn Timber** (`10 ft × 6 in × 2 in × 4 pcs`) displays `3.33` CFT; switching to **Standing Tree** exposes taper factor controls (`0.85` preset updates CFT live).
     - Switching `i18next` language from `'en'` to `'bn'` updates labels to Bengali immediately.
3. **Health Checks:**
   - `npm run typecheck` (`tsc --noEmit`): 0 errors under strict TypeScript.
   - `npm test`: All Phase 1 + Milestone 2 Jest suites pass with zero failures.
   - `CI=1 npx expo-doctor`: 20/20 checks pass.
