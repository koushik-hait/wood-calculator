# Wood CFT Calculator — Milestone 3 (Offline PDF Memos, Species Rate List & Local Profile) Design Spec

**Date:** 2026-11-28  
**Status:** Draft for review  
**Source PRD/TRD:** Wood CFT Calculator PRD and TRD (Final v1.1 — Decisions locked)  
**Baseline:** Milestone 2 merged on `master` (`9477605`, 15 test suites / 74 tests passing)  
**Target Scope:** Milestone 3 — Offline PDF bill generation (`expo-print`, `expo-sharing`), Wood Species & default rate-list management (`/species`), and local shop/user profile settings (`shop_name`, `user_name`).

---

## 1. Purpose & Boundaries

Milestone 3 completes the offline commercial workflow for timber buyers, carpenters, and small sawmills:
1. Configure a local Shop / Sawmill name and prepared-by User name (stored strictly in SQLite `app_settings`).
2. Manage Wood Species (add, edit bilingual names & default CFT rates, toggle favorites, delete) in SQLite `wood_species`.
3. Generate, share (WhatsApp / system share sheet), and print clean offline PDF memos directly from any saved lot (`/lot/[id]`) with zero network traffic.

### In Scope for Milestone 3
- **Local Shop / User Profile (`SettingsContext` + `app/(tabs)/settings.tsx`):** Hydrate and persist `shop_name` and `user_name` in `app_settings` (keys already present in `AppSettingKey`) and render them in exported PDF memo headers.
- **Wood Species & Default Rate List (`app/species.tsx` + `src/features/species/`):** Dedicated stack screen linked from Settings and optionally from Calculator's `SpeciesPicker`, backed by Phase 1's `speciesRepository.ts` (`listSpecies`, `createSpecies`, `updateSpecies`, `toggleSpeciesFavorite`, `deleteSpecies`).
- **Offline PDF Memo Export & Print (`src/features/pdf/` + `app/lot/[id].tsx`):** Pure TypeScript self-contained HTML memo generator (`lotPdfTemplate.ts`) with strict HTML escaping and zero external URLs, exported via `expo-print` + `expo-sharing` (`shareLotPdf`, `printLotMemo`) from Saved Lot Detail (`/lot/[id]`).
- **Full EN / বাংলা i18n parity:** Add all Milestone 3 strings to `en.json` and `bn.json` with 100% recursive key parity.

### Explicit Non-Goals for Milestone 3
- Audio recording, stateless Node.js Gemini voice proxy (`api/`), confirmation bottom sheet, and offline `expo-speech-recognition` parser (Milestone 4).
- EAS Build closed testing and Google Play Store listing assets (Milestone 5).
- SQLite schema migrations or table DDL changes (Phase 1 `v1` schema already supports `wood_species` and `app_settings` keys `shop_name`, `user_name`).
- Any outbound network requests, external CSS/font links, ads, or Android storage permissions (`expo-print` and `expo-sharing` write to the app's private cache directory and share via Android FileProvider without requesting `READ/WRITE_EXTERNAL_STORAGE`).

---

## 2. Dependencies & Directory Architecture

### 2.1 New Expo Packages in `mobile/`
Installed via `npx expo install` to match Expo SDK 58:
- `expo-print`
- `expo-sharing`

Zero new Android permissions are added (`app.json` stays `android.permissions: []`).

### 2.2 File Structure Inside `mobile/`

```text
mobile/
├── app/
│   ├── _layout.tsx                     # Additive: register <Stack.Screen name="species" ... />
│   ├── species.tsx                     # Wood Species & Default Rate List stack screen
│   ├── (tabs)/
│   │   └── settings.tsx                # Additive: Shop/User profile card + Manage Species nav card
│   └── lot/
│       └── [id].tsx                    # Additive: Share PDF & Print buttons wired to pdfExport
└── src/
    ├── i18n/locales/
    │   ├── en.json                     # Additive: Milestone 3 profile, species, and PDF strings
    │   └── bn.json                     # Additive: matching Bengali strings (100% parity)
    ├── state/
    │   └── SettingsContext.tsx         # Additive: shopName, userName, setShopName, setUserName
    └── features/
        ├── calculator/
        │   ├── SpeciesPicker.tsx       # Additive: optional onManagePress shortcut next to label
        │   └── MeasurementForm.tsx     # Additive: passes optional onManageSpecies to SpeciesPicker
        ├── species/
        │   ├── speciesForm.ts          # Pure TS parser/validator for species EN/BN & rate
        │   ├── SpeciesListItem.tsx     # Species row card (EN/BN, favorite star, rate, Edit/Delete)
        │   ├── EditSpeciesModal.tsx    # Create/Edit modal for wood species
        │   └── __tests__/
        │       ├── speciesForm.test.ts
        │       └── speciesComponents.test.tsx
        └── pdf/
            ├── lotPdfTemplate.ts       # Pure TS self-contained HTML memo builder + escapeHtml
            ├── pdfExport.ts            # expo-print + expo-sharing wrapper (shareLotPdf, printLotMemo)
            └── __tests__/
                ├── lotPdfTemplate.test.ts
                └── pdfExport.test.ts
```

---

## 3. Local Shop / User Profile (`SettingsContext` & Settings Screen)

### 3.1 `SettingsContext` Extensions (`mobile/src/state/SettingsContext.tsx`)
- Hydrates `shopName` (`all['shop_name'] ?? ''`) and `userName` (`all['user_name'] ?? ''`) inside the existing `getAllSettings(db)` hydration pass.
- Exposes:
  - `shopName: string`
  - `userName: string`
  - `setShopName: (name: string) => Promise<void>` — trims input; updates React state and calls `setSetting(db, 'shop_name', trimmed)` (or `deleteSetting(db, 'shop_name')` when empty so `app_settings` stays tidy).
  - `setUserName: (name: string) => Promise<void>` — trims input; updates React state and calls `setSetting(db, 'user_name', trimmed)` (or `deleteSetting` when empty).

### 3.2 Settings Screen Extensions (`mobile/app/(tabs)/settings.tsx`)
- **Profile & Memo Header Card:**
  - `TextInput`s for **Shop / Sawmill Name** (`shopNameDraft`) and **Your Name (Prepared By)** (`userNameDraft`), hydrated from `SettingsContext` whenever `hydrated` flips `true`.
  - Explicit **Save Profile** button (enabled whenever trimmed drafts differ from persisted `shopName` / `userName` and not currently saving), displaying a brief `"Saved"` confirmation status on success and an `Alert.alert` on SQLite failure.
  - Helper caption stating that profile details stay 100% local on the device and appear only on exported PDF memos.
- **Wood Species & Rates Card:**
  - Pressable navigation card (`Manage Wood Species & Default Rates`) routing via `router.push('/species')`.

---

## 4. Wood Species & Default Rate List (`src/features/species/` & `app/species.tsx`)

### 4.1 Pure Validation Logic (`src/features/species/speciesForm.ts`)
- `SpeciesFormDraft`: `{ nameEn: string; nameBn: string; defaultRatePerCft: string; isFavorite: boolean }`
- `validateSpeciesForm(draft)`:
  - Trims `nameEn` and `nameBn`; rejects empty strings with field-level `species.errors.required`.
  - Normalizes `defaultRatePerCft` via `normalizeNumericInput` (supporting Bengali digits `০–৯`); empty string defaults to `0`; rejects malformed non-numeric strings (`calc.errors.notFinite`) or negative values (`calc.errors.negative`).
  - Returns `{ valid: true, value: CreateSpeciesInput }` or `{ valid: false, fieldErrors }`.

### 4.2 Species Components & Screen
- **`SpeciesListItem.tsx`:**
  - Displays primary name (`language === 'bn' ? species.nameBn : species.nameEn`) and secondary name (`species.nameEn` / `species.nameBn`) underneath.
  - Displays formatted default rate (`₹1200.00 / CFT`) or muted label (`No default rate`) when `0`.
  - Action buttons: Star icon (`star` / `star-outline`) toggling favorite via `toggleSpeciesFavorite`, Edit icon opening `EditSpeciesModal`, and Delete icon triggering `Alert.alert` confirmation before `deleteSpecies`.
- **`EditSpeciesModal.tsx`:**
  - Conditional inner form rendered only when `visible === true` so create and edit sessions never leak stale field values.
  - Inputs for English name, Bengali name, Default rate per CFT (decimal keypad + Bengali numeral support), and Favorite toggle switch/pill.
  - Shows inline errors when fields are touched/submitted invalid, disables Save while saving, and preserves edits if SQLite throws.
- **`app/species.tsx`:**
  - Registered in `app/_layout.tsx` `<Stack>` with localized title `t('species.screenTitle')`.
  - Loads species via `listSpecies(db)` in `useFocusEffect` (favorites first, alphabetical by `nameEn`).
  - Header/top CTA button **+ Add Species** opens `EditSpeciesModal` in create mode.
  - Deleting a species safely preserves any historical `lot_items` via Phase 1's `ON DELETE SET NULL` FK constraint.
- **Calculator Quick Shortcut (`SpeciesPicker.tsx` / `MeasurementForm.tsx` / `app/(tabs)/index.tsx`):**
  - Optional `onManagePress?: () => void` prop on `SpeciesPicker` (used on `CalculatorScreen`, omitted inside `EditItemModal` so modals don't navigate behind themselves) linking straight to `/species`. Because `CalculatorScreen` refreshes `listSpecies(db)` via `useFocusEffect`, returning from `/species` immediately reflects newly added or re-rated species.

---

## 5. Offline PDF Memo Generation (`src/features/pdf/` & `app/lot/[id].tsx`)

### 5.1 Pure HTML Memo Builder (`src/features/pdf/lotPdfTemplate.ts`)

Exports `escapeHtml(text: string): string` and `buildLotPdfHtml(params: LotPdfTemplateParams): string`:
```ts
export interface LotPdfTemplateParams {
  lot: LotWithItems;
  speciesMap: ReadonlyMap<number, WoodSpecies>;
  language: AppLanguage;
  shopName?: string;
  userName?: string;
}
```

Behavior:
- **`escapeHtml(text: string): string`:** Escapes `&`, `<`, `>`, `"`, and `'`, preventing broken markup or HTML injection from user-entered shop names, titles, customer names, notes, or voice transcripts.
- **Localized Memo Copy:** Pure label dictionary helper producing clean English (`language === 'en'`) or Bengali (`language === 'bn'`) headers, column titles, calc-type labels (`Round Log`/`গোল কাঠ`, `Sawn Timber`/`চেরা কাঠ`, `Standing Tree`/`দাঁড়ানো গাছ`), unit labels, and totals while keeping numbers crisp and readable.
- **100% Offline HTML & Print CSS:**
  - `@page { size: A4; margin: 14mm; }`
  - Inline `<style>` only — **zero external fonts, stylesheets, scripts, or images**.
  - **Header block:** Shop Name (or app name fallback), Prepared By (`userName`, if non-empty), Memo Title (`lot.title`), Lot ID (`#${lot.id}`), Date (`lot.createdAt.slice(0, 10)`), Customer Name (if non-empty).
  - **Summary strip:** Total Pieces, Total CFT (`formatCft(totals.totalCft)`), Total CBM (`formatCbm(totals.totalCbm)`), Grand Total (`${symbol}${formatCurrency(totals.totalAmount)}`). Totals are computed via `aggregateLotTotals` from the lot's full-precision items so summary and itemized rows are always mathematically consistent.
  - **Itemized table:** `#`, `Item / Species`, `Dimensions` (`formatItemDimensions`), `Qty`, `CFT` (`formatCft`), `Rate` (`@ ₹...` or `—`), `Amount` (`formatCurrency` or `—`).
  - **Notes & Footer:** Optional Notes box when `lot.notes` is non-empty, plus offline footer.

### 5.2 Export & Print Service (`src/features/pdf/pdfExport.ts`)
- Exports `PdfSharingUnavailableError` and:
- **`shareLotPdf(params: LotPdfTemplateParams, dialogTitle: string): Promise<string>`**
  1. Builds HTML via `buildLotPdfHtml(params)`.
  2. Generates local PDF file in app cache via `await Print.printToFileAsync({ html })`.
  3. Checks `await Sharing.isAvailableAsync()`.
  4. If `false`, throws `new PdfSharingUnavailableError()` so callers surface a clear localized message.
  5. If `true`, calls `await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: '.pdf', dialogTitle })` and returns `uri`.
- **`printLotMemo(params: LotPdfTemplateParams): Promise<void>`**
  1. Builds HTML via `buildLotPdfHtml(params)`.
  2. Calls `await Print.printAsync({ html })` to open the native Android print / Save-as-PDF preview.

### 5.3 Integration in Saved Lot Detail (`mobile/app/lot/[id].tsx`)
- Reads `shopName` and `userName` from `useSettings()`.
- Displays an export action bar directly below the lot metadata card (or above the item list):
  - **Share PDF** primary/accent button (`file-pdf-box` / `share-variant` icon) calling `shareLotPdf(...)`.
  - **Print** secondary button (`printer-outline` icon) calling `printLotMemo(...)`.
- Both buttons are disabled while `lot.items.length === 0` or while an export operation (`exporting`) is in progress, preventing duplicate native print/share intents.
- Errors surface via localized `Alert.alert(t('common.errorTitle'), t('pdf.exportFailed'))`.

---

## 6. Verification & Testing Plan

All tests run via `npm test` in `mobile/` alongside the 74 existing Phase 1 + Milestone 2 tests:

1. **Pure Unit Tests:**
   - `src/features/species/__tests__/speciesForm.test.ts`: validates EN/BN trimming, required errors, Bengali numerals (`১২০০`), negative/malformed rate rejection, and default `0` rate.
   - `src/features/pdf/__tests__/lotPdfTemplate.test.ts`:
     - Verifies Acceptance Criterion #3 content: lot title, customer name, shop name, prepared-by user name, itemized dimensions (`10 ft × 40 in`), itemized CFT (`6.94`, `3.33`), rate, and grand totals (`CFT`, `CBM`, `Amount`).
     - Verifies XSS escaping (`<script>`, `&`, `"`, `'`).
     - Verifies Bengali output (`language === 'bn'`) renders Bengali labels and species names.
     - Asserts zero `http://` or `https://` strings anywhere in generated HTML (Acceptance Criterion #6 offline privacy guarantee).
   - `src/features/pdf/__tests__/pdfExport.test.ts` (mocking `expo-print` and `expo-sharing`):
     - Verifies `shareLotPdf` calls `Print.printToFileAsync` then `Sharing.shareAsync` with `{ mimeType: 'application/pdf', UTI: '.pdf', dialogTitle }`.
     - Verifies `shareLotPdf` throws when `Sharing.isAvailableAsync()` returns `false`.
     - Verifies `printLotMemo` calls `Print.printAsync({ html })`.
   - `src/i18n/__tests__/i18n.test.ts`: continues to assert 100% EN/BN key parity and non-empty strings across all new Milestone 3 keys.
2. **Component Tests (`@testing-library/react-native` v14+):**
   - `src/features/species/__tests__/speciesComponents.test.tsx`: tests `SpeciesListItem` (display, favorite toggle, edit/delete callbacks) and `EditSpeciesModal` (create/edit validation, Bengali digit rate input, preserving input on save failure).
3. **Health Checks:**
   - `npm run typecheck` (`tsc --noEmit`): 0 errors under strict TypeScript.
   - `npm test -- --no-cache` and `npm test`: all Phase 1 + Milestone 2 + Milestone 3 suites pass with 0 failures.
   - `CI=1 npx expo-doctor`: confirms `expo-print` and `expo-sharing` match SDK 58 cleanly.
