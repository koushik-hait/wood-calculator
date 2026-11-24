# Wood CFT Calculator — Phase 1 (Milestone 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the offline-first Phase 1 foundation for Wood CFT Calculator: an Expo Router strict-TypeScript Android app shell in `mobile/`, a pure TypeScript CFT math & validation engine with comprehensive Jest tests, and a local `expo-sqlite` schema, migration runner, 6-species seed, and transaction-safe repository layer verified against real in-memory SQLite.

**Architecture:** The repository uses a clean multi-folder layout (`mobile/` for Expo now, leaving room for `api/` in Milestone 4). Business math lives in zero-dependency pure TypeScript modules under `mobile/src/domain/math/` using full IEEE 754 floats internally and rounding only at display time. Persistence lives under `mobile/src/db/` against a minimal `SQLiteExecutor` interface satisfied natively by `expo-sqlite`'s `SQLiteDatabase`, enabling real SQL execution in Jest via Node 24's built-in `node:sqlite`.

**Tech Stack:** React Native, Expo SDK (latest stable), Expo Router, TypeScript (strict mode), `expo-sqlite`, Jest (`jest-expo`), Node 24 `node:sqlite` (test adapter only), `npm`.

## Global Constraints

- **Design Spec:** `docs/superpowers/specs/2026-11-23-phase-1-expo-foundation-design.md`
- **Repository layout:** Multi-folder (`mobile/` for Expo app, root `.gitignore`, `docs/` at repo root).
- **Package manager:** `npm` inside `mobile/`.
- **TypeScript:** `"strict": true`, `"noUncheckedIndexedAccess": true`, `"types": ["jest"]`, `@/*` path alias.
- **Privacy / Android permissions:** Zero Android permissions declared in Phase 1 (`android.permissions: []`). No ads, analytics, auth, or network calls.
- **Database name:** `wood_calc_local.db` with `PRAGMA foreign_keys = ON;` and `PRAGMA journal_mode = WAL;` executed unconditionally on every open.
- **Transactions:** Always use `withTransactionAsync` (never `withExclusiveTransactionAsync`, which drops per-connection `PRAGMA foreign_keys = ON` in `expo-sqlite`).
- **Exact Math Constants & Bounds:**
  - `1 ft = 0.3048 m`, `1 in = 2.54 cm`, `1 CFT = 0.0283168466 CBM`
  - Hoppus Round Log: `(girth_in * girth_in * length_ft) / 2304`
  - Sawn Timber: `(length_ft * width_in * thickness_in) / 144`
  - Standing Tree: `((girth_in * girth_in * length_ft) / 2304) * taper_factor`, `taper_factor ∈ [0.70, 1.00]`, default `1.0`
  - Bounds: `lengthFt ∈ [0.5, 100]`, `girthIn ∈ [3, 300]`, `widthIn ∈ [0.25, 60]`, `thicknessIn ∈ [0.25, 60]`, `quantity ∈ [1, 9999]` (integer), `ratePerCft >= 0`
  - Rounding: Store full IEEE 754 floats; display CFT to 2 decimals, CBM to 3 decimals, currency to 2 decimals.
- **Acceptance Criterion #1:** Round log `girth=40 in, length=10 ft, qty=1` → `6.94 CFT` and `0.197 CBM`; Sawn timber `length=10 ft, width=6 in, thickness=2 in, qty=4` → `3.33 CFT`.
- **Preloaded Wood Species (6):** Segun (`সেগুন`), Mahogany (`মেহগনি`), Sal (`শাল`), Gamhar (`গামার`), Mango (`আম`), Acacia (`আকাশমণি`), each with `default_rate_per_cft = 0`, `is_favorite = 0`.

---

## File Map

| Path | Responsibility |
| --- | --- |
| `.gitignore` | Ignore `node_modules`, Expo caches, native build dirs, OS temp files |
| `mobile/app.json` | Android-first Expo app config (`Wood CFT Calculator`, `com.woodcalculator.app`, `permissions: []`) |
| `mobile/tsconfig.json` | Strict TypeScript config with `noUncheckedIndexedAccess`, `@/*`, and `jest` types |
| `mobile/package.json` | Dependencies (`expo-sqlite`), devDependencies (`jest-expo`, `jest`, `@types/jest`), `test` and `typecheck` scripts |
| `mobile/src/domain/math/constants.ts` | Exact conversion constants, divisors (`2304`, `144`), and TRD validation bounds |
| `mobile/src/domain/math/types.ts` | Domain types (`CalcType`, `UnitSystem`, `CanonicalCalcInput`, `NormalizedCalcInput`, `CalcResult`, `ValidationResult`, etc.) |
| `mobile/src/domain/math/conversions.ts` | Pure imperial/metric/CFT/CBM unit conversion helpers |
| `mobile/src/domain/math/validators.ts` | Field-level input & component validators shared across manual UI and Milestone 4 voice JSON |
| `mobile/src/domain/math/formatters.ts` | Half-away-from-zero display rounding for CFT (2dp), CBM (3dp), and currency (2dp) |
| `mobile/src/domain/math/formulas.ts` | Hoppus round log, sawn timber, standing tree, unified `calculateVolume`, and `aggregateLotTotals` |
| `mobile/src/domain/math/index.ts` | Public barrel export for the math engine |
| `mobile/src/db/types.ts` | `SQLiteExecutor`, `SQLiteBindValue`, `SQLiteRunResult`, entity/input interfaces, `LotValidationError` |
| `mobile/src/db/schema.ts` | Version 1 DDL (`wood_species`, `lots`, `lot_items`, `app_settings`, indexes) |
| `mobile/src/db/seed.ts` | 6 preloaded wood species (EN/BN) and 4 default app settings |
| `mobile/src/db/migrations.ts` | `DATABASE_NAME`, `CURRENT_SCHEMA_VERSION`, unconditional PRAGMAs, `PRAGMA user_version` runner |
| `mobile/src/db/repositories/speciesRepository.ts` | CRUD + favorite toggle for `wood_species` |
| `mobile/src/db/repositories/settingsRepository.ts` | Typed key-value CRUD for `app_settings` |
| `mobile/src/db/repositories/lotsRepository.ts` | Atomic transaction lot+item writes, search, edits, cascade delete |
| `mobile/src/db/index.ts` | Public barrel export for the SQLite layer |
| `mobile/src/db/__tests__/sqliteTestAdapter.ts` | Real `node:sqlite` (`DatabaseSync`) adapter implementing `SQLiteExecutor` for Jest |
| `mobile/app/_layout.tsx` | Root `<SQLiteProvider>` initializing `wood_calc_local.db` before rendering `<Stack>` |
| `mobile/app/(tabs)/_layout.tsx` | 4-tab Expo Router placeholder navigator |
| `mobile/app/(tabs)/index.tsx` | Calculator placeholder screen |
| `mobile/app/(tabs)/lot.tsx` | Active Lot Cart placeholder screen |
| `mobile/app/(tabs)/history.tsx` | Saved Lots History placeholder screen |
| `mobile/app/(tabs)/settings.tsx` | Species & Settings placeholder screen |

---

### Task 1: Expo App Scaffold, Strict TypeScript, `expo-sqlite`, Jest & Root `.gitignore`

**Files:**
- Create: `.gitignore`
- Create: `mobile/` (via `create-expo-app@latest`)
- Modify: `mobile/app.json`
- Modify: `mobile/tsconfig.json`
- Modify: `mobile/package.json`

**Interfaces:**
- Consumes: None
- Produces: Configured `mobile/` Expo project with `expo-router`, `expo-sqlite`, strict TypeScript (`npm run typecheck`), and Jest (`npm test`) ready for Tasks 2–7.

- [ ] **Step 1: Create root `.gitignore`**

Write `/home/popin/Dev/megaabyte-projects/wood-calculator/.gitignore`:

```gitignore
# Dependencies
node_modules/

# Expo & Metro
.expo/
dist/
web-build/
expo-env.d.ts

# Native build outputs
mobile/android/
mobile/ios/
*.orig.*
*.jks
*.p8
*.p12
*.key
*.mobileprovision

# Logs & caches
npm-debug.*
yarn-debug.*
yarn-error.*
.metro-health-check*
coverage/

# OS & editor files
.DS_Store
Thumbs.db
*.swp
*.swo
.env
.env*.local
```

- [ ] **Step 2: Scaffold Expo project inside `mobile/`**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
npx create-expo-app@latest mobile --template tabs --yes
```

Expected: Creates `mobile/` with Expo Router + TypeScript template and installs initial npm packages.

- [ ] **Step 3: Install `expo-sqlite` and Jest testing packages via Expo CLI**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx expo install expo-sqlite
npx expo install jest-expo jest @types/jest --dev
```

Expected: Installs SDK-matched `expo-sqlite`, `jest-expo`, `jest`, and `@types/jest`.

- [ ] **Step 4: Remove nested `.git` folder if `create-expo-app` created one, and clean out template demo files**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
rm -rf mobile/.git
```

Inspect `mobile/` contents (`ls -la mobile mobile/app`) and remove starter demo folders/files that will not be used in Phase 1 (e.g., `mobile/components/`, `mobile/constants/`, `mobile/app/modal.tsx`, `mobile/app/+not-found.tsx`, `mobile/app/(tabs)/two.tsx`, and any `__tests__` template demo files if present — keep `mobile/assets/` for icons/splash). Leave `mobile/app/_layout.tsx` and `mobile/app/(tabs)/` clean; we will write the final clean shell in Task 7 (for Step 7 below, ensure no broken imports exist so `tsc --noEmit` passes cleanly right away).

Create minimal temporary `mobile/app/_layout.tsx` and `mobile/app/(tabs)/index.tsx` if removing template files broke template imports:

```tsx
// mobile/app/_layout.tsx (temporary until Task 7 wires SQLiteProvider)
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
```

```tsx
// mobile/app/(tabs)/_layout.tsx (temporary until Task 7 adds all 4 tabs)
import { Tabs } from 'expo-router';

export default function TabLayout() {
  return <Tabs />;
}
```

```tsx
// mobile/app/(tabs)/index.tsx
import { Text, View } from 'react-native';

export default function CalculatorPlaceholderScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Wood CFT Calculator</Text>
    </View>
  );
}
```

- [ ] **Step 5: Configure `mobile/app.json` for Android-first privacy defaults**

Inspect the generated `mobile/app.json` first (to preserve valid asset paths for icon/splash/adaptiveIcon generated by the template), then ensure these exact fields are set:
- `"name": "Wood CFT Calculator"`
- `"slug": "wood-cft-calculator"`
- `"scheme": "wood-cft-calculator"`
- `"userInterfaceStyle": "automatic"`
- `"android.package": "com.woodcalculator.app"`
- `"android.permissions": []`
- `"plugins"` includes `"expo-router"` and `"expo-sqlite"` (plus any font plugin if required by template, or remove unused `expo-font` if not used).

- [ ] **Step 6: Configure strict TypeScript in `mobile/tsconfig.json` and Jest + scripts in `mobile/package.json`**

Update `mobile/tsconfig.json`:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "types": ["jest"],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

Update `mobile/package.json` to ensure `"scripts"` includes:

```json
{
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "test": "jest",
    "test:watch": "jest --watch",
    "typecheck": "tsc --noEmit"
  },
  "jest": {
    "preset": "jest-expo",
    "testPathIgnorePatterns": [
      "/node_modules/",
      "sqliteTestAdapter\\.ts$"
    ]
  }
}
```

- [ ] **Step 7: Verify TypeScript, Jest, and Expo Doctor**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npm run typecheck
npx jest --passWithNoTests
npx expo-doctor
```

Expected:
- `tsc --noEmit` exits 0 with 0 errors.
- `jest --passWithNoTests` exits 0.
- `expo-doctor` passes (note: if any minor config warning appears, fix it before committing).

- [ ] **Step 8: Commit Task 1**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add .gitignore mobile/
git commit -m "chore: scaffold Expo app in mobile/ with strict TS, expo-sqlite, and jest-expo"
```

---

### Task 2: Math Engine Constants, Types & Unit Conversions (TDD)

**Files:**
- Create: `mobile/src/domain/math/constants.ts`
- Create: `mobile/src/domain/math/types.ts`
- Create: `mobile/src/domain/math/conversions.ts`
- Test: `mobile/src/domain/math/__tests__/conversions.test.ts`

**Interfaces:**
- Consumes: None
- Produces:
  - `mobile/src/domain/math/constants.ts`: `METERS_PER_FOOT`, `CM_PER_INCH`, `INCHES_PER_FOOT`, `CM_PER_METER`, `CBM_PER_CFT`, `HOPPUS_DIVISOR`, `SAWN_DIVISOR`, `DEFAULT_TAPER_FACTOR`, `CALC_BOUNDS`
  - `mobile/src/domain/math/types.ts`: `CalcType`, `UnitSystem`, `InputSource`, `CurrencyCode`, `ImperialFeetInches`, `MetricMetersCm`, `RoundLogCanonicalInput`, `SawnTimberCanonicalInput`, `StandingTreeCanonicalInput`, `CanonicalCalcInput`, `NormalizedRoundLogInput`, `NormalizedSawnTimberInput`, `NormalizedStandingTreeInput`, `NormalizedCalcInput`, `CalcResult`, `LotTotals`, `ValidationErrorCode`, `ValidationError`, `ValidationResult<T>`
  - `mobile/src/domain/math/conversions.ts`: `feetInchesToFeet`, `feetInchesToInches`, `metersCmToFeet`, `metersCmToInches`, `feetToMeters`, `inchesToCm`, `cftToCbm`, `cbmToCft`

- [ ] **Step 1: Write the failing tests for unit conversions**

Create `mobile/src/domain/math/__tests__/conversions.test.ts`:

```ts
import {
  cbmToCft,
  cftToCbm,
  feetInchesToFeet,
  feetInchesToInches,
  feetToMeters,
  inchesToCm,
  metersCmToFeet,
  metersCmToInches,
} from '../conversions';
import { CBM_PER_CFT, CM_PER_INCH, METERS_PER_FOOT } from '../constants';

describe('math/conversions', () => {
  it('converts feet and inches to decimal feet', () => {
    expect(feetInchesToFeet(10)).toBe(10);
    expect(feetInchesToFeet(10, 0)).toBe(10);
    expect(feetInchesToFeet(10, 6)).toBe(10.5);
    expect(feetInchesToFeet(0, 18)).toBe(1.5);
  });

  it('converts feet and inches to total inches', () => {
    expect(feetInchesToInches(3, 4)).toBe(40);
    expect(feetInchesToInches(0, 40)).toBe(40);
    expect(feetInchesToInches(2)).toBe(24);
  });

  it('converts metres and centimetres to canonical feet and inches', () => {
    expect(metersCmToFeet(METERS_PER_FOOT, 0)).toBeCloseTo(1, 10);
    expect(metersCmToFeet(3, 4.8)).toBeCloseTo(10, 10);
    expect(metersCmToFeet(0, 30.48)).toBeCloseTo(1, 10);

    expect(metersCmToInches(0, CM_PER_INCH)).toBeCloseTo(1, 10);
    expect(metersCmToInches(1, 1.6)).toBeCloseTo(40, 10);
  });

  it('converts canonical feet and inches back to metric', () => {
    expect(feetToMeters(10)).toBeCloseTo(3.048, 10);
    expect(inchesToCm(40)).toBeCloseTo(101.6, 10);
  });

  it('converts between CFT and CBM using exact TRD factor', () => {
    expect(cftToCbm(1)).toBe(CBM_PER_CFT);
    expect(cftToCbm(16000 / 2304)).toBeCloseTo(0.196644768, 9);
    expect(cbmToCft(CBM_PER_CFT)).toBeCloseTo(1, 10);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math/__tests__/conversions.test.ts
```

Expected: FAIL — cannot find module `../conversions` / `../constants`.

- [ ] **Step 3: Implement `constants.ts`, `types.ts`, and `conversions.ts`**

Create `mobile/src/domain/math/constants.ts`:

```ts
export const METERS_PER_FOOT = 0.3048;
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;
export const CM_PER_METER = 100;
export const CBM_PER_CFT = 0.0283168466;

export const HOPPUS_DIVISOR = 2304;
export const SAWN_DIVISOR = 144;
export const DEFAULT_TAPER_FACTOR = 1.0;

export const CALC_BOUNDS = {
  lengthFt: { min: 0.5, max: 100 },
  girthIn: { min: 3, max: 300 },
  widthIn: { min: 0.25, max: 60 },
  thicknessIn: { min: 0.25, max: 60 },
  taperFactor: { min: 0.7, max: 1.0 },
  quantity: { min: 1, max: 9999 },
  ratePerCft: { min: 0 },
} as const;
```

Create `mobile/src/domain/math/types.ts`:

```ts
export type CalcType = 'round_log' | 'sawn_timber' | 'standing_tree';

export type UnitSystem = 'imperial' | 'metric';

export type InputSource = 'manual' | 'voice';

export type CurrencyCode = 'INR' | 'BDT';

export interface ImperialFeetInches {
  feet: number;
  inches?: number;
}

export interface MetricMetersCm {
  meters?: number;
  centimeters?: number;
}

export interface RoundLogCanonicalInput {
  calcType: 'round_log';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  quantity: number;
  ratePerCft?: number;
}

export interface SawnTimberCanonicalInput {
  calcType: 'sawn_timber';
  unitSystem: UnitSystem;
  lengthFt: number;
  widthIn: number;
  thicknessIn: number;
  quantity: number;
  ratePerCft?: number;
}

export interface StandingTreeCanonicalInput {
  calcType: 'standing_tree';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  taperFactor?: number;
  quantity: number;
  ratePerCft?: number;
}

export type CanonicalCalcInput =
  | RoundLogCanonicalInput
  | SawnTimberCanonicalInput
  | StandingTreeCanonicalInput;

export interface NormalizedRoundLogInput {
  calcType: 'round_log';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  quantity: number;
  ratePerCft: number;
}

export interface NormalizedSawnTimberInput {
  calcType: 'sawn_timber';
  unitSystem: UnitSystem;
  lengthFt: number;
  widthIn: number;
  thicknessIn: number;
  quantity: number;
  ratePerCft: number;
}

export interface NormalizedStandingTreeInput {
  calcType: 'standing_tree';
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
}

export type NormalizedCalcInput =
  | NormalizedRoundLogInput
  | NormalizedSawnTimberInput
  | NormalizedStandingTreeInput;

export interface CalcResult {
  unitCft: number;
  totalCft: number;
  unitCbm: number;
  totalCbm: number;
  amount: number;
}

export interface LotTotals {
  totalPieces: number;
  totalCft: number;
  totalCbm: number;
  totalAmount: number;
}

export type ValidationErrorCode =
  | 'INVALID_CALC_TYPE'
  | 'INVALID_UNIT_SYSTEM'
  | 'REQUIRED'
  | 'NOT_FINITE'
  | 'NOT_POSITIVE'
  | 'NEGATIVE'
  | 'NOT_INTEGER'
  | 'OUT_OF_RANGE';

export interface ValidationError {
  field: string;
  code: ValidationErrorCode;
  min?: number;
  max?: number;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: ValidationError[] };
```

Create `mobile/src/domain/math/conversions.ts`:

```ts
import {
  CBM_PER_CFT,
  CM_PER_INCH,
  CM_PER_METER,
  INCHES_PER_FOOT,
  METERS_PER_FOOT,
} from './constants';

export function feetInchesToFeet(feet: number, inches = 0): number {
  return feet + inches / INCHES_PER_FOOT;
}

export function feetInchesToInches(feet: number, inches = 0): number {
  return feet * INCHES_PER_FOOT + inches;
}

export function metersCmToFeet(meters = 0, centimeters = 0): number {
  const totalMeters = meters + centimeters / CM_PER_METER;
  return totalMeters / METERS_PER_FOOT;
}

export function metersCmToInches(meters = 0, centimeters = 0): number {
  const totalCentimeters = meters * CM_PER_METER + centimeters;
  return totalCentimeters / CM_PER_INCH;
}

export function feetToMeters(feet: number): number {
  return feet * METERS_PER_FOOT;
}

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function cftToCbm(cft: number): number {
  return cft * CBM_PER_CFT;
}

export function cbmToCft(cbm: number): number {
  return cbm / CBM_PER_CFT;
}
```

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math/__tests__/conversions.test.ts
npm run typecheck
```

Expected: All tests in `conversions.test.ts` PASS, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 2**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/src/domain/math/constants.ts mobile/src/domain/math/types.ts mobile/src/domain/math/conversions.ts mobile/src/domain/math/__tests__/conversions.test.ts
git commit -m "feat(math): add constants, domain types, and unit conversions"
```

---

### Task 3: Input Validation & Display Formatters (TDD)

**Files:**
- Create: `mobile/src/domain/math/validators.ts`
- Create: `mobile/src/domain/math/formatters.ts`
- Test: `mobile/src/domain/math/__tests__/validators.test.ts`
- Test: `mobile/src/domain/math/__tests__/formatters.test.ts`

**Interfaces:**
- Consumes: `CALC_BOUNDS`, `DEFAULT_TAPER_FACTOR` from `./constants`; types from `./types`
- Produces:
  - `mobile/src/domain/math/validators.ts`:
    - `validateCalcInput(input: unknown): ValidationResult<NormalizedCalcInput>`
    - `validateImperialComponents(input: ImperialFeetInches, fieldPrefix: string): ValidationResult<{ feet: number; inches: number }>`
    - `validateMetricComponents(input: MetricMetersCm, fieldPrefix: string): ValidationResult<{ meters: number; centimeters: number }>`
  - `mobile/src/domain/math/formatters.ts`:
    - `roundDecimal(value: number, decimals: number): number`
    - `formatCft(value: number): string`
    - `formatCbm(value: number): string`
    - `formatCurrency(value: number): string`

- [ ] **Step 1: Write the failing tests for validators and formatters**

Create `mobile/src/domain/math/__tests__/validators.test.ts`:

```ts
import {
  validateCalcInput,
  validateImperialComponents,
  validateMetricComponents,
} from '../validators';

describe('math/validators', () => {
  describe('validateCalcInput - valid cases', () => {
    it('normalizes valid round_log input with default ratePerCft = 0', () => {
      const result = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 2,
      });

      expect(result).toEqual({
        ok: true,
        value: {
          calcType: 'round_log',
          unitSystem: 'imperial',
          lengthFt: 10,
          girthIn: 40,
          quantity: 2,
          ratePerCft: 0,
        },
      });
    });

    it('normalizes valid sawn_timber input at exact min/max boundaries', () => {
      const minResult = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'metric',
        lengthFt: 0.5,
        widthIn: 0.25,
        thicknessIn: 0.25,
        quantity: 1,
        ratePerCft: 0,
      });
      expect(minResult.ok).toBe(true);

      const maxResult = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 100,
        widthIn: 60,
        thicknessIn: 60,
        quantity: 9999,
        ratePerCft: 2500.75,
      });
      expect(maxResult.ok).toBe(true);
    });

    it('defaults standing_tree taperFactor to 1.0 when omitted and accepts 0.70..1.00', () => {
      const defaultRes = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 20,
        girthIn: 48,
        quantity: 1,
      });
      expect(defaultRes).toEqual({
        ok: true,
        value: {
          calcType: 'standing_tree',
          unitSystem: 'imperial',
          lengthFt: 20,
          girthIn: 48,
          taperFactor: 1.0,
          quantity: 1,
          ratePerCft: 0,
        },
      });

      const minTaper = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 20,
        girthIn: 48,
        taperFactor: 0.7,
        quantity: 1,
      });
      expect(minTaper.ok).toBe(true);
    });
  });

  describe('validateCalcInput - invalid cases', () => {
    it('rejects non-object input and invalid calcType / unitSystem', () => {
      expect(validateCalcInput(null).ok).toBe(false);
      const badType = validateCalcInput({
        calcType: 'plywood',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
      });
      expect(badType.ok).toBe(false);
      if (!badType.ok) {
        expect(badType.errors).toContainEqual({
          field: 'calcType',
          code: 'INVALID_CALC_TYPE',
        });
      }

      const badUnit = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'cubits',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
      });
      expect(badUnit.ok).toBe(false);
      if (!badUnit.ok) {
        expect(badUnit.errors).toContainEqual({
          field: 'unitSystem',
          code: 'INVALID_UNIT_SYSTEM',
        });
      }
    });

    it('rejects zero, negative, NaN, and Infinity dimensions', () => {
      const zeroAndNeg = validateCalcInput({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 0,
        girthIn: -5,
        quantity: 1,
      });
      expect(zeroAndNeg.ok).toBe(false);
      if (!zeroAndNeg.ok) {
        expect(zeroAndNeg.errors).toContainEqual({ field: 'lengthFt', code: 'NOT_POSITIVE' });
        expect(zeroAndNeg.errors).toContainEqual({ field: 'girthIn', code: 'NOT_POSITIVE' });
      }

      const nonFinite = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: Number.NaN,
        widthIn: Number.POSITIVE_INFINITY,
        thicknessIn: 2,
        quantity: 1,
      });
      expect(nonFinite.ok).toBe(false);
      if (!nonFinite.ok) {
        expect(nonFinite.errors).toContainEqual({ field: 'lengthFt', code: 'NOT_FINITE' });
        expect(nonFinite.errors).toContainEqual({ field: 'widthIn', code: 'NOT_FINITE' });
      }
    });

    it('enforces realistic TRD bounds for all dimensions, taperFactor, quantity, and ratePerCft', () => {
      const outOfBoundsLog = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 0.49,
        girthIn: 300.1,
        taperFactor: 0.69,
        quantity: 10000,
        ratePerCft: -1,
      });
      expect(outOfBoundsLog.ok).toBe(false);
      if (!outOfBoundsLog.ok) {
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'lengthFt',
          code: 'OUT_OF_RANGE',
          min: 0.5,
          max: 100,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'girthIn',
          code: 'OUT_OF_RANGE',
          min: 3,
          max: 300,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'taperFactor',
          code: 'OUT_OF_RANGE',
          min: 0.7,
          max: 1.0,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'quantity',
          code: 'OUT_OF_RANGE',
          min: 1,
          max: 9999,
        });
        expect(outOfBoundsLog.errors).toContainEqual({
          field: 'ratePerCft',
          code: 'NEGATIVE',
          min: 0,
        });
      }

      const badQtyAndSawn = validateCalcInput({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 101,
        widthIn: 0.24,
        thicknessIn: 60.1,
        quantity: 2.5,
      });
      expect(badQtyAndSawn.ok).toBe(false);
      if (!badQtyAndSawn.ok) {
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'lengthFt',
          code: 'OUT_OF_RANGE',
          min: 0.5,
          max: 100,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'widthIn',
          code: 'OUT_OF_RANGE',
          min: 0.25,
          max: 60,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'thicknessIn',
          code: 'OUT_OF_RANGE',
          min: 0.25,
          max: 60,
        });
        expect(badQtyAndSawn.errors).toContainEqual({
          field: 'quantity',
          code: 'NOT_INTEGER',
        });
      }

      const highTaper = validateCalcInput({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        lengthFt: 15,
        girthIn: 40,
        taperFactor: 1.01,
        quantity: 1,
      });
      expect(highTaper.ok).toBe(false);
    });
  });

  describe('component validators', () => {
    it('rejects negative sub-components in imperial feet+inches', () => {
      const res = validateImperialComponents({ feet: 10, inches: -2 }, 'length');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors).toContainEqual({ field: 'length.inches', code: 'NEGATIVE', min: 0 });
      }
      expect(validateImperialComponents({ feet: 10, inches: 6 }, 'length')).toEqual({
        ok: true,
        value: { feet: 10, inches: 6 },
      });
    });

    it('rejects negative sub-components in metric meters+centimeters', () => {
      const res = validateMetricComponents({ meters: -1, centimeters: 50 }, 'length');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors).toContainEqual({ field: 'length.meters', code: 'NEGATIVE', min: 0 });
      }
      expect(validateMetricComponents({ meters: 3, centimeters: 5 }, 'length')).toEqual({
        ok: true,
        value: { meters: 3, centimeters: 5 },
      });
    });
  });
});
```

Create `mobile/src/domain/math/__tests__/formatters.test.ts`:

```ts
import { formatCbm, formatCft, formatCurrency, roundDecimal } from '../formatters';

describe('math/formatters', () => {
  it('rounds using half-away-from-zero and normalizes -0 to 0', () => {
    expect(roundDecimal(6.9444444444, 2)).toBe(6.94);
    expect(roundDecimal(0.196644768, 3)).toBe(0.197);
    expect(roundDecimal(1.005, 2)).toBe(1.01);
    expect(Object.is(roundDecimal(-0.0001, 2), 0)).toBe(true);
  });

  it('formats CFT to 2 decimal places', () => {
    expect(formatCft(16000 / 2304)).toBe('6.94');
    expect(formatCft((10 * 6 * 2 * 4) / 144)).toBe('3.33');
    expect(formatCft(0)).toBe('0.00');
    expect(formatCft(-0.001)).toBe('0.00');
  });

  it('formats CBM to 3 decimal places', () => {
    expect(formatCbm((16000 / 2304) * 0.0283168466)).toBe('0.197');
    expect(formatCbm(0)).toBe('0.000');
  });

  it('formats currency totals to 2 decimal places', () => {
    expect(formatCurrency(1250.5)).toBe('1250.50');
    expect(formatCurrency(99.999)).toBe('100.00');
    expect(formatCurrency(-0.004)).toBe('0.00');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math/__tests__/validators.test.ts src/domain/math/__tests__/formatters.test.ts
```

Expected: FAIL — cannot find module `../validators` and `../formatters`.

- [ ] **Step 3: Implement `validators.ts` and `formatters.ts`**

Create `mobile/src/domain/math/validators.ts`:

```ts
import { CALC_BOUNDS, DEFAULT_TAPER_FACTOR } from './constants';
import type {
  CalcType,
  ImperialFeetInches,
  MetricMetersCm,
  NormalizedCalcInput,
  UnitSystem,
  ValidationError,
  ValidationResult,
} from './types';

const VALID_CALC_TYPES = new Set<CalcType>(['round_log', 'sawn_timber', 'standing_tree']);
const VALID_UNIT_SYSTEMS = new Set<UnitSystem>(['imperial', 'metric']);

function isCalcType(value: unknown): value is CalcType {
  return typeof value === 'string' && VALID_CALC_TYPES.has(value as CalcType);
}

function isUnitSystem(value: unknown): value is UnitSystem {
  return typeof value === 'string' && VALID_UNIT_SYSTEMS.has(value as UnitSystem);
}

function validateBoundedPositiveNumber(
  value: unknown,
  field: string,
  min: number,
  max: number,
  errors: ValidationError[],
): number | null {
  if (value === undefined || value === null) {
    errors.push({ field, code: 'REQUIRED' });
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, code: 'NOT_FINITE' });
    return null;
  }
  if (value <= 0) {
    errors.push({ field, code: 'NOT_POSITIVE' });
    return null;
  }
  if (value < min || value > max) {
    errors.push({ field, code: 'OUT_OF_RANGE', min, max });
    return null;
  }
  return value;
}

function validateNonNegativeNumber(
  value: unknown,
  field: string,
  errors: ValidationError[],
): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, code: 'NOT_FINITE' });
    return null;
  }
  if (value < 0) {
    errors.push({ field, code: 'NEGATIVE', min: 0 });
    return null;
  }
  return value;
}

function validateQuantity(value: unknown, errors: ValidationError[]): number | null {
  if (value === undefined || value === null) {
    errors.push({ field: 'quantity', code: 'REQUIRED' });
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field: 'quantity', code: 'NOT_FINITE' });
    return null;
  }
  if (!Number.isInteger(value)) {
    errors.push({ field: 'quantity', code: 'NOT_INTEGER' });
    return null;
  }
  if (value <= 0) {
    errors.push({ field: 'quantity', code: 'NOT_POSITIVE' });
    return null;
  }
  if (value < CALC_BOUNDS.quantity.min || value > CALC_BOUNDS.quantity.max) {
    errors.push({
      field: 'quantity',
      code: 'OUT_OF_RANGE',
      min: CALC_BOUNDS.quantity.min,
      max: CALC_BOUNDS.quantity.max,
    });
    return null;
  }
  return value;
}

export function validateCalcInput(input: unknown): ValidationResult<NormalizedCalcInput> {
  if (typeof input !== 'object' || input === null) {
    return {
      ok: false,
      errors: [{ field: 'input', code: 'REQUIRED' }],
    };
  }

  const record = input as Record<string, unknown>;
  const errors: ValidationError[] = [];

  const calcType = record['calcType'];
  if (!isCalcType(calcType)) {
    errors.push({ field: 'calcType', code: 'INVALID_CALC_TYPE' });
  }

  const unitSystem = record['unitSystem'];
  if (!isUnitSystem(unitSystem)) {
    errors.push({ field: 'unitSystem', code: 'INVALID_UNIT_SYSTEM' });
  }

  const lengthFt = validateBoundedPositiveNumber(
    record['lengthFt'],
    'lengthFt',
    CALC_BOUNDS.lengthFt.min,
    CALC_BOUNDS.lengthFt.max,
    errors,
  );

  const quantity = validateQuantity(record['quantity'], errors);

  const rawRate = record['ratePerCft'] === undefined ? 0 : record['ratePerCft'];
  const ratePerCft = validateNonNegativeNumber(rawRate, 'ratePerCft', errors);

  if (calcType === 'round_log') {
    const girthIn = validateBoundedPositiveNumber(
      record['girthIn'],
      'girthIn',
      CALC_BOUNDS.girthIn.min,
      CALC_BOUNDS.girthIn.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      girthIn !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'round_log',
          unitSystem,
          lengthFt,
          girthIn,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  if (calcType === 'sawn_timber') {
    const widthIn = validateBoundedPositiveNumber(
      record['widthIn'],
      'widthIn',
      CALC_BOUNDS.widthIn.min,
      CALC_BOUNDS.widthIn.max,
      errors,
    );
    const thicknessIn = validateBoundedPositiveNumber(
      record['thicknessIn'],
      'thicknessIn',
      CALC_BOUNDS.thicknessIn.min,
      CALC_BOUNDS.thicknessIn.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      widthIn !== null &&
      thicknessIn !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'sawn_timber',
          unitSystem,
          lengthFt,
          widthIn,
          thicknessIn,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  if (calcType === 'standing_tree') {
    const girthIn = validateBoundedPositiveNumber(
      record['girthIn'],
      'girthIn',
      CALC_BOUNDS.girthIn.min,
      CALC_BOUNDS.girthIn.max,
      errors,
    );
    const rawTaper =
      record['taperFactor'] === undefined ? DEFAULT_TAPER_FACTOR : record['taperFactor'];
    const taperFactor = validateBoundedPositiveNumber(
      rawTaper,
      'taperFactor',
      CALC_BOUNDS.taperFactor.min,
      CALC_BOUNDS.taperFactor.max,
      errors,
    );
    if (
      errors.length === 0 &&
      isUnitSystem(unitSystem) &&
      lengthFt !== null &&
      girthIn !== null &&
      taperFactor !== null &&
      quantity !== null &&
      ratePerCft !== null
    ) {
      return {
        ok: true,
        value: {
          calcType: 'standing_tree',
          unitSystem,
          lengthFt,
          girthIn,
          taperFactor,
          quantity,
          ratePerCft,
        },
      };
    }
    return { ok: false, errors };
  }

  return { ok: false, errors };
}

export function validateImperialComponents(
  input: ImperialFeetInches,
  fieldPrefix: string,
): ValidationResult<{ feet: number; inches: number }> {
  const errors: ValidationError[] = [];
  const feet = validateNonNegativeNumber(input.feet, `${fieldPrefix}.feet`, errors);
  const inches = validateNonNegativeNumber(input.inches ?? 0, `${fieldPrefix}.inches`, errors);

  if (errors.length > 0 || feet === null || inches === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { feet, inches } };
}

export function validateMetricComponents(
  input: MetricMetersCm,
  fieldPrefix: string,
): ValidationResult<{ meters: number; centimeters: number }> {
  const errors: ValidationError[] = [];
  const meters = validateNonNegativeNumber(input.meters ?? 0, `${fieldPrefix}.meters`, errors);
  const centimeters = validateNonNegativeNumber(
    input.centimeters ?? 0,
    `${fieldPrefix}.centimeters`,
    errors,
  );

  if (errors.length > 0 || meters === null || centimeters === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { meters, centimeters } };
}
```

Create `mobile/src/domain/math/formatters.ts`:

```ts
export function roundDecimal(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = 10 ** decimals;
  const rounded =
    (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCft(value: number): string {
  return roundDecimal(value, 2).toFixed(2);
}

export function formatCbm(value: number): string {
  return roundDecimal(value, 3).toFixed(3);
}

export function formatCurrency(value: number): string {
  return roundDecimal(value, 2).toFixed(2);
}
```

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math/__tests__/validators.test.ts src/domain/math/__tests__/formatters.test.ts
npm run typecheck
```

Expected: All tests PASS, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 3**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/src/domain/math/validators.ts mobile/src/domain/math/formatters.ts mobile/src/domain/math/__tests__/validators.test.ts mobile/src/domain/math/__tests__/formatters.test.ts
git commit -m "feat(math): add strict TRD input validators and display formatters"
```

---

### Task 4: Exact CFT Formulas, Lot Aggregation & Math Barrel Export (TDD)

**Files:**
- Create: `mobile/src/domain/math/formulas.ts`
- Create: `mobile/src/domain/math/index.ts`
- Test: `mobile/src/domain/math/__tests__/formulas.test.ts`

**Interfaces:**
- Consumes: `HOPPUS_DIVISOR`, `SAWN_DIVISOR`, `DEFAULT_TAPER_FACTOR` from `./constants`; `cftToCbm` from `./conversions`; `validateCalcInput` from `./validators`; types from `./types`
- Produces:
  - `mobile/src/domain/math/formulas.ts`:
    - `calculateRoundLog(girthIn: number, lengthFt: number, quantity?: number, ratePerCft?: number): CalcResult`
    - `calculateSawnTimber(lengthFt: number, widthIn: number, thicknessIn: number, quantity?: number, ratePerCft?: number): CalcResult`
    - `calculateStandingTree(girthIn: number, lengthFt: number, taperFactor?: number, quantity?: number, ratePerCft?: number): CalcResult`
    - `calculateVolume(input: CanonicalCalcInput): ValidationResult<CalcResult>`
    - `aggregateLotTotals(items: ReadonlyArray<{ quantity: number; volumeCft: number; amount: number }>): LotTotals`
  - `mobile/src/domain/math/index.ts`: re-exports all math constants, types, conversions, validators, formulas, and formatters.

- [ ] **Step 1: Write the failing tests for formulas and lot aggregation**

Create `mobile/src/domain/math/__tests__/formulas.test.ts`:

```ts
import {
  aggregateLotTotals,
  calculateRoundLog,
  calculateSawnTimber,
  calculateStandingTree,
  calculateVolume,
  feetInchesToFeet,
  feetInchesToInches,
  formatCbm,
  formatCft,
  formatCurrency,
  metersCmToFeet,
  metersCmToInches,
} from '../index';

describe('math/formulas', () => {
  describe('TRD Acceptance Criterion #1', () => {
    it('calculates round log (girth 40 in, length 10 ft, qty 1) as 6.94 CFT and 0.197 CBM', () => {
      const res = calculateVolume({
        calcType: 'round_log',
        unitSystem: 'imperial',
        girthIn: 40,
        lengthFt: 10,
        quantity: 1,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.unitCft).toBeCloseTo(16000 / 2304, 12);
      expect(res.value.totalCft).toBeCloseTo(16000 / 2304, 12);
      expect(formatCft(res.value.totalCft)).toBe('6.94');
      expect(formatCbm(res.value.totalCbm)).toBe('0.197');
    });

    it('calculates sawn timber (length 10 ft, width 6 in, thickness 2 in, qty 4) as 3.33 CFT', () => {
      const res = calculateVolume({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 10,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 4,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.value.unitCft).toBeCloseTo(120 / 144, 12);
      expect(res.value.totalCft).toBeCloseTo(480 / 144, 12);
      expect(formatCft(res.value.totalCft)).toBe('3.33');
    });
  });

  describe('feet+inches and metric inputs', () => {
    it('handles round log entered as feet+inches (3 ft 4 in girth, 10 ft 6 in length)', () => {
      const girthIn = feetInchesToInches(3, 4); // 40 in
      const lengthFt = feetInchesToFeet(10, 6); // 10.5 ft
      const result = calculateRoundLog(girthIn, lengthFt, 2, 1200);

      expect(result.unitCft).toBeCloseTo((40 * 40 * 10.5) / 2304, 12);
      expect(result.totalCft).toBeCloseTo(((40 * 40 * 10.5) / 2304) * 2, 12);
      expect(formatCft(result.totalCft)).toBe('14.58');
      expect(formatCurrency(result.amount)).toBe('17500.00');
    });

    it('handles metric inputs converted to canonical imperial dimensions', () => {
      const lengthFt = metersCmToFeet(3, 4.8); // 10 ft
      const girthIn = metersCmToInches(1, 1.6); // 40 in
      const res = calculateVolume({
        calcType: 'round_log',
        unitSystem: 'metric',
        lengthFt,
        girthIn,
        quantity: 1,
      });

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(formatCft(res.value.totalCft)).toBe('6.94');
      expect(formatCbm(res.value.totalCbm)).toBe('0.197');
    });
  });

  describe('standing tree taper factor', () => {
    it('applies default taper 1.0 and adjustable tapers 0.85 and 0.70', () => {
      const full = calculateStandingTree(40, 10);
      const mid = calculateStandingTree(40, 10, 0.85, 2, 1000);
      const min = calculateStandingTree(40, 10, 0.7, 1, 0);

      expect(full.unitCft).toBeCloseTo(16000 / 2304, 12);
      expect(mid.unitCft).toBeCloseTo((16000 / 2304) * 0.85, 12);
      expect(mid.totalCft).toBeCloseTo((16000 / 2304) * 0.85 * 2, 12);
      expect(mid.amount).toBeCloseTo(mid.totalCft * 1000, 10);
      expect(min.unitCft).toBeCloseTo((16000 / 2304) * 0.7, 12);
    });

    it('rejects out-of-range taper factor via calculateVolume', () => {
      const invalid = calculateVolume({
        calcType: 'standing_tree',
        unitSystem: 'imperial',
        girthIn: 40,
        lengthFt: 10,
        taperFactor: 0.65,
        quantity: 1,
      });
      expect(invalid.ok).toBe(false);
    });
  });

  describe('sawn timber direct pricing', () => {
    it('computes exact unit, total, CBM, and amount', () => {
      const res = calculateSawnTimber(12, 8, 3, 5, 1500);
      expect(res.unitCft).toBe(2);
      expect(res.totalCft).toBe(10);
      expect(res.amount).toBe(15000);
      expect(formatCbm(res.totalCbm)).toBe('0.283');
    });
  });

  describe('aggregateLotTotals', () => {
    it('sums unrounded IEEE 754 floats without premature rounding drift', () => {
      // Three identical 0.833333... CFT planks sum to exactly 2.50 CFT
      // (rounding each row to 0.83 first would erroneously produce 2.49 CFT).
      const plank = calculateSawnTimber(10, 6, 2, 1, 100);
      const totals = aggregateLotTotals([
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
        { quantity: 1, volumeCft: plank.totalCft, amount: plank.amount },
      ]);

      expect(totals.totalPieces).toBe(3);
      expect(totals.totalCft).toBeCloseTo(2.5, 12);
      expect(formatCft(totals.totalCft)).toBe('2.50');
      expect(formatCurrency(totals.totalAmount)).toBe('250.00');
      expect(formatCbm(totals.totalCbm)).toBe('0.071');
    });

    it('returns zeros for an empty lot', () => {
      expect(aggregateLotTotals([])).toEqual({
        totalPieces: 0,
        totalCft: 0,
        totalCbm: 0,
        totalAmount: 0,
      });
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math/__tests__/formulas.test.ts
```

Expected: FAIL — cannot find module `../index` / `../formulas`.

- [ ] **Step 3: Implement `formulas.ts` and `index.ts`**

Create `mobile/src/domain/math/formulas.ts`:

```ts
import { DEFAULT_TAPER_FACTOR, HOPPUS_DIVISOR, SAWN_DIVISOR } from './constants';
import { cftToCbm } from './conversions';
import type {
  CalcResult,
  CanonicalCalcInput,
  LotTotals,
  ValidationResult,
} from './types';
import { validateCalcInput } from './validators';

function buildResult(unitCft: number, quantity: number, ratePerCft: number): CalcResult {
  const totalCft = unitCft * quantity;
  return {
    unitCft,
    totalCft,
    unitCbm: cftToCbm(unitCft),
    totalCbm: cftToCbm(totalCft),
    amount: totalCft * ratePerCft,
  };
}

export function calculateRoundLog(
  girthIn: number,
  lengthFt: number,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = (girthIn * girthIn * lengthFt) / HOPPUS_DIVISOR;
  return buildResult(unitCft, quantity, ratePerCft);
}

export function calculateSawnTimber(
  lengthFt: number,
  widthIn: number,
  thicknessIn: number,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = (lengthFt * widthIn * thicknessIn) / SAWN_DIVISOR;
  return buildResult(unitCft, quantity, ratePerCft);
}

export function calculateStandingTree(
  girthIn: number,
  lengthFt: number,
  taperFactor = DEFAULT_TAPER_FACTOR,
  quantity = 1,
  ratePerCft = 0,
): CalcResult {
  const unitCft = ((girthIn * girthIn * lengthFt) / HOPPUS_DIVISOR) * taperFactor;
  return buildResult(unitCft, quantity, ratePerCft);
}

export function calculateVolume(input: CanonicalCalcInput): ValidationResult<CalcResult> {
  const validated = validateCalcInput(input);
  if (!validated.ok) {
    return validated;
  }

  const normalized = validated.value;
  switch (normalized.calcType) {
    case 'round_log':
      return {
        ok: true,
        value: calculateRoundLog(
          normalized.girthIn,
          normalized.lengthFt,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
    case 'sawn_timber':
      return {
        ok: true,
        value: calculateSawnTimber(
          normalized.lengthFt,
          normalized.widthIn,
          normalized.thicknessIn,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
    case 'standing_tree':
      return {
        ok: true,
        value: calculateStandingTree(
          normalized.girthIn,
          normalized.lengthFt,
          normalized.taperFactor,
          normalized.quantity,
          normalized.ratePerCft,
        ),
      };
  }
}

export function aggregateLotTotals(
  items: ReadonlyArray<{ quantity: number; volumeCft: number; amount: number }>,
): LotTotals {
  let totalPieces = 0;
  let totalCft = 0;
  let totalAmount = 0;

  for (const item of items) {
    totalPieces += item.quantity;
    totalCft += item.volumeCft;
    totalAmount += item.amount;
  }

  return {
    totalPieces,
    totalCft,
    totalCbm: cftToCbm(totalCft),
    totalAmount,
  };
}
```

Create `mobile/src/domain/math/index.ts`:

```ts
export * from './constants';
export * from './conversions';
export * from './formatters';
export * from './formulas';
export * from './types';
export * from './validators';
```

- [ ] **Step 4: Run entire math test suite and typecheck**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/domain/math
npm run typecheck
```

Expected: All 4 math test suites PASS, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 4**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/src/domain/math/formulas.ts mobile/src/domain/math/index.ts mobile/src/domain/math/__tests__/formulas.test.ts
git commit -m "feat(math): implement CFT formulas, lot aggregation, and math engine barrel"
```

---

### Task 5: SQLite Types, Schema v1, Seed Data, Migration Runner & Node SQLite Test Adapter (TDD)

**Files:**
- Create: `mobile/src/db/types.ts`
- Create: `mobile/src/db/schema.ts`
- Create: `mobile/src/db/seed.ts`
- Create: `mobile/src/db/migrations.ts`
- Create: `mobile/src/db/__tests__/sqliteTestAdapter.ts`
- Test: `mobile/src/db/__tests__/migrations.test.ts`

**Interfaces:**
- Consumes: `CalcType`, `CurrencyCode`, `InputSource`, `UnitSystem`, `ValidationError` from `../domain/math`
- Produces:
  - `mobile/src/db/types.ts`: `SQLiteBindValue`, `SQLiteRunResult`, `SQLiteExecutor`, `WoodSpecies`, `CreateSpeciesInput`, `UpdateSpeciesPatch`, `LotRecord`, `LotItemRecord`, `LotWithItems`, `CreateLotInput`, `UpdateLotMetadataPatch`, `LotItemInput`, `AppSettingKey`, `LotValidationError`
  - `mobile/src/db/schema.ts`: `SCHEMA_V1_SQL`
  - `mobile/src/db/seed.ts`: `PRELOADED_WOOD_SPECIES`, `DEFAULT_APP_SETTINGS`, `seedInitialData(db)`
  - `mobile/src/db/migrations.ts`: `DATABASE_NAME`, `CURRENT_SCHEMA_VERSION`, `initializeDatabase(db: SQLiteExecutor): Promise<void>`
  - `mobile/src/db/__tests__/sqliteTestAdapter.ts`: `NodeSqliteTestAdapter` (`createTestDatabase(filePath?: string)`)

- [ ] **Step 1: Create the real `node:sqlite` test adapter and failing migration tests**

Create `mobile/src/db/__tests__/sqliteTestAdapter.ts`:

```ts
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteBindValue, SQLiteExecutor, SQLiteRunResult } from '../types';

function toNodeParams(params: SQLiteBindValue[]): SQLInputValue[] {
  return params.map((param) => {
    if (typeof param === 'boolean') {
      return param ? 1 : 0;
    }
    return param;
  });
}

export class NodeSqliteTestAdapter implements SQLiteExecutor {
  public readonly raw: DatabaseSync;

  constructor(location = ':memory:') {
    this.raw = new DatabaseSync(location);
  }

  async execAsync(source: string): Promise<void> {
    this.raw.exec(source);
  }

  async runAsync(source: string, ...params: SQLiteBindValue[]): Promise<SQLiteRunResult> {
    const stmt = this.raw.prepare(source);
    const result = stmt.run(...toNodeParams(params));
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  async getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null> {
    const stmt = this.raw.prepare(source);
    const row = stmt.get(...toNodeParams(params));
    return (row as T | undefined) ?? null;
  }

  async getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]> {
    const stmt = this.raw.prepare(source);
    return stmt.all(...toNodeParams(params)) as T[];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.raw.exec('BEGIN');
    try {
      await task();
      this.raw.exec('COMMIT');
    } catch (error) {
      try {
        this.raw.exec('ROLLBACK');
      } catch {
        // Ignore if SQLite already auto-rolled back the transaction.
      }
      throw error;
    }
  }

  close(): void {
    this.raw.close();
  }
}

export function createTestDatabase(location = ':memory:'): NodeSqliteTestAdapter {
  return new NodeSqliteTestAdapter(location);
}
```

Create `mobile/src/db/__tests__/migrations.test.ts`:

```ts
/** @jest-environment node */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { SQLiteDatabase } from 'expo-sqlite';
import { CURRENT_SCHEMA_VERSION, DATABASE_NAME, initializeDatabase } from '../migrations';
import type { SQLiteExecutor } from '../types';
import { createTestDatabase } from './sqliteTestAdapter';

// Compile-time guarantee: expo-sqlite's SQLiteDatabase satisfies SQLiteExecutor.
type _AssertExpoSqliteAssignable = SQLiteDatabase extends SQLiteExecutor ? true : never;
const _expoSqliteCheck: _AssertExpoSqliteAssignable = true;

describe('db/migrations', () => {
  it('exposes the exact TRD database name and schema version 1', () => {
    expect(_expoSqliteCheck).toBe(true);
    expect(DATABASE_NAME).toBe('wood_calc_local.db');
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
  });

  it('migrates a fresh database, enables foreign keys, sets user_version=1, and seeds 6 species + defaults', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      expect(versionRow?.user_version).toBe(1);

      const fkRow = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
      expect(fkRow?.foreign_keys).toBe(1);

      const species = await db.getAllAsync<{
        name_en: string;
        name_bn: string;
        default_rate_per_cft: number;
        is_favorite: number;
      }>('SELECT name_en, name_bn, default_rate_per_cft, is_favorite FROM wood_species ORDER BY id ASC');

      expect(species).toEqual([
        { name_en: 'Segun', name_bn: 'সেগুন', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Mahogany', name_bn: 'মেহগনি', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Sal', name_bn: 'শাল', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Gamhar', name_bn: 'গামার', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Mango', name_bn: 'আম', default_rate_per_cft: 0, is_favorite: 0 },
        { name_en: 'Acacia', name_bn: 'আকাশমণি', default_rate_per_cft: 0, is_favorite: 0 },
      ]);

      const settings = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings ORDER BY key ASC',
      );
      expect(settings).toEqual([
        { key: 'currency_code', value: 'INR' },
        { key: 'language', value: 'en' },
        { key: 'theme', value: 'system' },
        { key: 'unit_system', value: 'imperial' },
      ]);
    } finally {
      db.close();
    }
  });

  it('enables WAL mode on a file-backed database and re-enables foreign_keys on subsequent opens', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wood-calc-db-'));
    const dbFile = path.join(tmpDir, DATABASE_NAME);

    try {
      const firstOpen = createTestDatabase(dbFile);
      await initializeDatabase(firstOpen);
      const journalRow = await firstOpen.getFirstAsync<{ journal_mode: string }>(
        'PRAGMA journal_mode',
      );
      expect(journalRow?.journal_mode.toLowerCase()).toBe('wal');
      firstOpen.close();

      // Re-open existing migrated database: foreign_keys must still be turned ON unconditionally
      const secondOpen = createTestDatabase(dbFile);
      await initializeDatabase(secondOpen);
      const fkRow = await secondOpen.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
      expect(fkRow?.foreign_keys).toBe(1);

      // Idempotency check: still exactly 6 species
      const countRow = await secondOpen.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) as count FROM wood_species',
      );
      expect(countRow?.count).toBe(6);
      secondOpen.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('enforces CHECK constraints and foreign keys on lot_items', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Insert a valid lot first
      const lotInsert = await db.runAsync(
        `INSERT INTO lots (title, created_at, updated_at) VALUES (?, ?, ?)`,
        'Constraint Test Lot',
        '2026-11-24T00:00:00.000Z',
        '2026-11-24T00:00:00.000Z',
      );
      const lotId = lotInsert.lastInsertRowId;

      // Invalid calc_type
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'plywood', 'imperial', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Invalid unit_system
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'round_log', 'yard', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Invalid input_source
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'round_log', 'imperial', 10, 40, 1, 0, 6.94, 0, 'camera', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Out-of-range taper_factor
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, taper_factor, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (?, 'standing_tree', 'imperial', 10, 40, 0.5, 1, 0, 3.47, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
          lotId,
        ),
      ).rejects.toThrow();

      // Foreign key violation (nonexistent lot_id)
      await expect(
        db.runAsync(
          `INSERT INTO lot_items (lot_id, calc_type, unit_system, length_ft, girth_in, quantity, rate_per_cft, volume_cft, amount, input_source, created_at)
           VALUES (99999, 'round_log', 'imperial', 10, 40, 1, 0, 6.94, 0, 'manual', '2026-11-24T00:00:00.000Z')`,
        ),
      ).rejects.toThrow();
    } finally {
      db.close();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/db/__tests__/migrations.test.ts
```

Expected: FAIL — cannot find module `../migrations` / `../types`.

- [ ] **Step 3: Implement `types.ts`, `schema.ts`, `seed.ts`, and `migrations.ts`**

Create `mobile/src/db/types.ts`:

```ts
import type {
  CalcType,
  CurrencyCode,
  InputSource,
  UnitSystem,
  ValidationError,
} from '../domain/math';

export type SQLiteBindValue = string | number | null | boolean | Uint8Array;

export interface SQLiteRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface SQLiteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SQLiteBindValue[]): Promise<SQLiteRunResult>;
  getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface WoodSpecies {
  id: number;
  nameEn: string;
  nameBn: string;
  defaultRatePerCft: number;
  isFavorite: boolean;
}

export interface CreateSpeciesInput {
  nameEn: string;
  nameBn: string;
  defaultRatePerCft?: number;
  isFavorite?: boolean;
}

export interface UpdateSpeciesPatch {
  nameEn?: string;
  nameBn?: string;
  defaultRatePerCft?: number;
  isFavorite?: boolean;
}

export interface LotRecord {
  id: number;
  title: string;
  customerName: string;
  notes: string;
  currencyCode: CurrencyCode;
  totalCft: number;
  totalCbm: number;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface LotItemRecord {
  id: number;
  lotId: number;
  calcType: CalcType;
  woodSpeciesId: number | null;
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn: number | null;
  widthIn: number | null;
  thicknessIn: number | null;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
  volumeCft: number;
  amount: number;
  inputSource: InputSource;
  rawTranscript: string | null;
  createdAt: string;
}

export interface LotWithItems extends LotRecord {
  items: LotItemRecord[];
}

export interface CreateLotInput {
  title: string;
  customerName?: string;
  notes?: string;
  currencyCode?: CurrencyCode;
}

export interface UpdateLotMetadataPatch {
  title?: string;
  customerName?: string;
  notes?: string;
  currencyCode?: CurrencyCode;
}

export interface LotItemInput {
  calcType: CalcType;
  woodSpeciesId?: number | null;
  unitSystem: UnitSystem;
  lengthFt: number;
  girthIn?: number | null;
  widthIn?: number | null;
  thicknessIn?: number | null;
  taperFactor?: number;
  quantity: number;
  ratePerCft?: number;
  inputSource: InputSource;
  rawTranscript?: string | null;
}

export type AppSettingKey =
  | 'language'
  | 'theme'
  | 'unit_system'
  | 'currency_code'
  | 'shop_name'
  | 'user_name';

export class LotValidationError extends Error {
  public readonly errors: ValidationError[];

  constructor(message: string, errors: ValidationError[] = []) {
    super(message);
    this.name = 'LotValidationError';
    this.errors = errors;
  }
}
```

Create `mobile/src/db/schema.ts`:

```ts
export const SCHEMA_V1_SQL = `
CREATE TABLE IF NOT EXISTS wood_species (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  default_rate_per_cft REAL NOT NULL DEFAULT 0,
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK(is_favorite IN (0, 1))
);

CREATE TABLE IF NOT EXISTS lots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'INR',
  total_cft REAL NOT NULL DEFAULT 0,
  total_cbm REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lots_created_at ON lots(created_at DESC);

CREATE TABLE IF NOT EXISTS lot_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lot_id INTEGER NOT NULL REFERENCES lots(id) ON DELETE CASCADE,
  calc_type TEXT NOT NULL CHECK(calc_type IN ('round_log', 'sawn_timber', 'standing_tree')),
  wood_species_id INTEGER REFERENCES wood_species(id) ON DELETE SET NULL,
  unit_system TEXT NOT NULL CHECK(unit_system IN ('imperial', 'metric')),
  length_ft REAL NOT NULL,
  girth_in REAL,
  width_in REAL,
  thickness_in REAL,
  taper_factor REAL NOT NULL DEFAULT 1.0 CHECK(taper_factor >= 0.70 AND taper_factor <= 1.00),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 1),
  rate_per_cft REAL NOT NULL DEFAULT 0 CHECK(rate_per_cft >= 0),
  volume_cft REAL NOT NULL,
  amount REAL NOT NULL,
  input_source TEXT NOT NULL CHECK(input_source IN ('manual', 'voice')),
  raw_transcript TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lot_items_lot_id ON lot_items(lot_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
```

Create `mobile/src/db/seed.ts`:

```ts
import type { AppSettingKey, SQLiteExecutor } from './types';

export interface SeedWoodSpecies {
  nameEn: string;
  nameBn: string;
  defaultRatePerCft: number;
  isFavorite: number;
}

export const PRELOADED_WOOD_SPECIES: ReadonlyArray<SeedWoodSpecies> = [
  { nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Mahogany', nameBn: 'মেহগনি', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Sal', nameBn: 'শাল', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Gamhar', nameBn: 'গামার', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Mango', nameBn: 'আম', defaultRatePerCft: 0, isFavorite: 0 },
  { nameEn: 'Acacia', nameBn: 'আকাশমণি', defaultRatePerCft: 0, isFavorite: 0 },
];

export const DEFAULT_APP_SETTINGS: ReadonlyArray<{ key: AppSettingKey; value: string }> = [
  { key: 'language', value: 'en' },
  { key: 'theme', value: 'system' },
  { key: 'unit_system', value: 'imperial' },
  { key: 'currency_code', value: 'INR' },
];

export async function seedInitialData(db: SQLiteExecutor): Promise<void> {
  const existingSpecies = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM wood_species',
  );
  if ((existingSpecies?.count ?? 0) === 0) {
    for (const species of PRELOADED_WOOD_SPECIES) {
      await db.runAsync(
        `INSERT INTO wood_species (name_en, name_bn, default_rate_per_cft, is_favorite)
         VALUES (?, ?, ?, ?)`,
        species.nameEn,
        species.nameBn,
        species.defaultRatePerCft,
        species.isFavorite,
      );
    }
  }

  for (const setting of DEFAULT_APP_SETTINGS) {
    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)`,
      setting.key,
      setting.value,
    );
  }
}
```

Create `mobile/src/db/migrations.ts`:

```ts
import { SCHEMA_V1_SQL } from './schema';
import { seedInitialData } from './seed';
import type { SQLiteExecutor } from './types';

export const DATABASE_NAME = 'wood_calc_local.db';
export const CURRENT_SCHEMA_VERSION = 1;

interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteExecutor) => Promise<void>;
}

const MIGRATIONS: ReadonlyArray<Migration> = [
  {
    version: 1,
    name: 'initial_schema_and_seed',
    up: async (db) => {
      await db.execAsync(SCHEMA_V1_SQL);
      await seedInitialData(db);
    },
  },
];

export async function initializeDatabase(db: SQLiteExecutor): Promise<void> {
  // PRAGMA foreign_keys is per-connection in SQLite; run unconditionally before checking user_version.
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      await db.withTransactionAsync(async () => {
        await migration.up(db);
        await db.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
      currentVersion = migration.version;
    }
  }
}
```

- [ ] **Step 4: Run migration tests and typecheck**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/db/__tests__/migrations.test.ts
npm run typecheck
```

Expected: All tests in `migrations.test.ts` PASS (including compile-time check that `expo-sqlite`'s `SQLiteDatabase` satisfies `SQLiteExecutor`), `typecheck` exits 0.

- [ ] **Step 5: Commit Task 5**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/src/db/types.ts mobile/src/db/schema.ts mobile/src/db/seed.ts mobile/src/db/migrations.ts mobile/src/db/__tests__/sqliteTestAdapter.ts mobile/src/db/__tests__/migrations.test.ts
git commit -m "feat(db): add SQLite v1 schema, seed data, versioned migrations, and real SQLite test adapter"
```

---

### Task 6: Typed SQLite Repositories (`species`, `settings`, `lots`) with Atomic Transactions (TDD)

**Files:**
- Create: `mobile/src/db/repositories/speciesRepository.ts`
- Create: `mobile/src/db/repositories/settingsRepository.ts`
- Create: `mobile/src/db/repositories/lotsRepository.ts`
- Create: `mobile/src/db/index.ts`
- Test: `mobile/src/db/__tests__/speciesRepository.test.ts`
- Test: `mobile/src/db/__tests__/settingsRepository.test.ts`
- Test: `mobile/src/db/__tests__/lotsRepository.test.ts`

**Interfaces:**
- Consumes: `SQLiteExecutor`, entity/input types, `LotValidationError` from `../types`; `aggregateLotTotals`, `calculateVolume`, `DEFAULT_TAPER_FACTOR` from `../../domain/math`
- Produces:
  - `speciesRepository.ts`: `listSpecies`, `getSpeciesById`, `createSpecies`, `updateSpecies`, `toggleSpeciesFavorite`, `deleteSpecies`
  - `settingsRepository.ts`: `getSetting`, `setSetting`, `getAllSettings`, `deleteSetting`
  - `lotsRepository.ts`: `createLotWithItems`, `getLotById`, `listLots`, `updateLotMetadata`, `addItemToLot`, `updateLotItem`, `deleteLotItem`, `deleteLot`
  - `mobile/src/db/index.ts`: public barrel export for migrations, types, seed constants, and all repositories.

- [ ] **Step 1: Write failing tests for species, settings, and lots repositories**

Create `mobile/src/db/__tests__/speciesRepository.test.ts`:

```ts
/** @jest-environment node */
import { initializeDatabase } from '../migrations';
import {
  createSpecies,
  deleteSpecies,
  getSpeciesById,
  listSpecies,
  toggleSpeciesFavorite,
  updateSpecies,
} from '../repositories/speciesRepository';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/speciesRepository', () => {
  it('lists preloaded species sorted by favorite first then English name', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const initial = await listSpecies(db);
      expect(initial.map((s) => s.nameEn)).toEqual([
        'Acacia',
        'Gamhar',
        'Mahogany',
        'Mango',
        'Sal',
        'Segun',
      ]);

      const segun = initial.find((s) => s.nameEn === 'Segun')!;
      await toggleSpeciesFavorite(db, segun.id);

      const afterFav = await listSpecies(db);
      expect(afterFav[0]?.nameEn).toBe('Segun');
      expect(afterFav[0]?.isFavorite).toBe(true);
    } finally {
      db.close();
    }
  });

  it('supports create, update, delete, and rejects empty names or negative rates', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const created = await createSpecies(db, {
        nameEn: '  Jackfruit  ',
        nameBn: ' কাঁঠাল ',
        defaultRatePerCft: 950,
        isFavorite: true,
      });

      expect(created.nameEn).toBe('Jackfruit');
      expect(created.nameBn).toBe('কাঁঠাল');
      expect(created.defaultRatePerCft).toBe(950);
      expect(created.isFavorite).toBe(true);

      const updated = await updateSpecies(db, created.id, { defaultRatePerCft: 1100 });
      expect(updated?.defaultRatePerCft).toBe(1100);

      await expect(
        createSpecies(db, { nameEn: '   ', nameBn: 'কাঠ' }),
      ).rejects.toThrow();

      await expect(
        createSpecies(db, { nameEn: 'Teak', nameBn: 'সেগুন', defaultRatePerCft: -10 }),
      ).rejects.toThrow();

      const deleted = await deleteSpecies(db, created.id);
      expect(deleted).toBe(true);
      expect(await getSpeciesById(db, created.id)).toBeNull();
    } finally {
      db.close();
    }
  });
});
```

Create `mobile/src/db/__tests__/settingsRepository.test.ts`:

```ts
/** @jest-environment node */
import { initializeDatabase } from '../migrations';
import {
  deleteSetting,
  getAllSettings,
  getSetting,
  setSetting,
} from '../repositories/settingsRepository';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/settingsRepository', () => {
  it('reads seeded defaults, upserts updates, lists all, and deletes keys', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      expect(await getSetting(db, 'language')).toBe('en');
      expect(await getSetting(db, 'shop_name')).toBeNull();

      await setSetting(db, 'language', 'bn');
      await setSetting(db, 'shop_name', 'Hait Timber Mart');

      expect(await getSetting(db, 'language')).toBe('bn');
      expect(await getSetting(db, 'shop_name')).toBe('Hait Timber Mart');

      const all = await getAllSettings(db);
      expect(all).toEqual({
        currency_code: 'INR',
        language: 'bn',
        shop_name: 'Hait Timber Mart',
        theme: 'system',
        unit_system: 'imperial',
      });

      await deleteSetting(db, 'shop_name');
      expect(await getSetting(db, 'shop_name')).toBeNull();
    } finally {
      db.close();
    }
  });
});
```

Create `mobile/src/db/__tests__/lotsRepository.test.ts`:

```ts
/** @jest-environment node */
import { formatCbm, formatCft } from '../../domain/math';
import { initializeDatabase } from '../migrations';
import {
  addItemToLot,
  createLotWithItems,
  deleteLot,
  deleteLotItem,
  getLotById,
  listLots,
  updateLotItem,
  updateLotMetadata,
} from '../repositories/lotsRepository';
import { deleteSpecies, listSpecies } from '../repositories/speciesRepository';
import { LotValidationError } from '../types';
import { createTestDatabase } from './sqliteTestAdapter';

describe('db/repositories/lotsRepository', () => {
  it('creates a lot with 5 mixed items, persists exact IEEE 754 totals, and reloads intact', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const species = await listSpecies(db);
      const segunId = species.find((s) => s.nameEn === 'Segun')!.id;

      const created = await createLotWithItems(
        db,
        {
          title: 'Yard Purchase #1',
          customerName: 'Rahim Mia',
          notes: 'Paid advance',
          currencyCode: 'INR',
        },
        [
          {
            calcType: 'round_log',
            woodSpeciesId: segunId,
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            ratePerCft: 1000,
            inputSource: 'manual',
          },
          {
            calcType: 'sawn_timber',
            woodSpeciesId: segunId,
            unitSystem: 'imperial',
            lengthFt: 10,
            widthIn: 6,
            thicknessIn: 2,
            quantity: 4,
            ratePerCft: 1200,
            inputSource: 'manual',
          },
          {
            calcType: 'standing_tree',
            woodSpeciesId: null,
            unitSystem: 'imperial',
            lengthFt: 20,
            girthIn: 48,
            taperFactor: 0.85,
            quantity: 1,
            ratePerCft: 800,
            inputSource: 'voice',
            rawTranscript: 'গাছ লম্বা ২০ ফুট বেড় ৪৮ ইঞ্চি',
          },
          {
            calcType: 'round_log',
            unitSystem: 'metric',
            lengthFt: 12,
            girthIn: 36,
            quantity: 2,
            ratePerCft: 900,
            inputSource: 'manual',
          },
          {
            calcType: 'sawn_timber',
            unitSystem: 'imperial',
            lengthFt: 8,
            widthIn: 4,
            thicknessIn: 2,
            quantity: 6,
            ratePerCft: 1100,
            inputSource: 'manual',
          },
        ],
      );

      expect(created.items).toHaveLength(5);
      expect(formatCft(created.items[0]!.volumeCft)).toBe('6.94');
      expect(formatCft(created.items[1]!.volumeCft)).toBe('3.33');
      expect(created.items[2]!.taperFactor).toBe(0.85);
      expect(created.items[2]!.rawTranscript).toBe('গাছ লম্বা ২০ ফুট বেড় ৪৮ ইঞ্চি');

      const reloaded = await getLotById(db, created.id);
      expect(reloaded).not.toBeNull();
      expect(reloaded!.items).toHaveLength(5);

      const expectedCft = reloaded!.items.reduce((sum, item) => sum + item.volumeCft, 0);
      const expectedAmount = reloaded!.items.reduce((sum, item) => sum + item.amount, 0);
      expect(reloaded!.totalCft).toBeCloseTo(expectedCft, 12);
      expect(reloaded!.totalAmount).toBeCloseTo(expectedAmount, 12);
      expect(formatCbm(reloaded!.totalCbm)).toBe(formatCbm(expectedCft * 0.0283168466));
    } finally {
      db.close();
    }
  });

  it('rolls back the entire lot transaction when an error occurs mid-batch', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Item #3 references a nonexistent wood_species_id -> triggers real SQLite FK error mid-batch
      await expect(
        createLotWithItems(
          db,
          { title: 'Should Rollback' },
          [
            {
              calcType: 'round_log',
              unitSystem: 'imperial',
              lengthFt: 10,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
            {
              calcType: 'sawn_timber',
              unitSystem: 'imperial',
              lengthFt: 10,
              widthIn: 6,
              thicknessIn: 2,
              quantity: 2,
              inputSource: 'manual',
            },
            {
              calcType: 'round_log',
              woodSpeciesId: 999999,
              unitSystem: 'imperial',
              lengthFt: 10,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
          ],
        ),
      ).rejects.toThrow();

      const lotCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM lots');
      const itemCount = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM lot_items',
      );
      expect(lotCount?.count).toBe(0);
      expect(itemCount?.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('rejects empty lot title or invalid item dimensions before writing anything', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      await expect(
        createLotWithItems(db, { title: '   ' }, []),
      ).rejects.toThrow(LotValidationError);

      await expect(
        createLotWithItems(
          db,
          { title: 'Invalid Item Lot' },
          [
            {
              calcType: 'round_log',
              unitSystem: 'imperial',
              lengthFt: 0,
              girthIn: 40,
              quantity: 1,
              inputSource: 'manual',
            },
          ],
        ),
      ).rejects.toThrow(LotValidationError);

      expect(await listLots(db)).toEqual([]);
    } finally {
      db.close();
    }
  });

  it('supports ON DELETE SET NULL for wood_species and ON DELETE CASCADE for lots', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);
      const species = await listSpecies(db);
      const mangoId = species.find((s) => s.nameEn === 'Mango')!.id;

      const lot = await createLotWithItems(
        db,
        { title: 'Cascade Check' },
        [
          {
            calcType: 'round_log',
            woodSpeciesId: mangoId,
            unitSystem: 'imperial',
            lengthFt: 10,
            girthIn: 40,
            quantity: 1,
            inputSource: 'manual',
          },
        ],
      );

      // Deleting species keeps lot_item intact with woodSpeciesId = null
      await deleteSpecies(db, mangoId);
      const afterSpeciesDelete = await getLotById(db, lot.id);
      expect(afterSpeciesDelete?.items[0]?.woodSpeciesId).toBeNull();

      // Deleting lot cascades to lot_items
      const deleted = await deleteLot(db, lot.id);
      expect(deleted).toBe(true);
      expect(await getLotById(db, lot.id)).toBeNull();

      const remainingItems = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM lot_items',
      );
      expect(remainingItems?.count).toBe(0);
    } finally {
      db.close();
    }
  });

  it('recomputes lot totals atomically on addItemToLot, updateLotItem, and deleteLotItem', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      // Create empty draft lot first
      const draft = await createLotWithItems(db, { title: 'Editable Lot' }, []);
      expect(draft.totalCft).toBe(0);
      expect(draft.items).toEqual([]);

      const added = await addItemToLot(db, draft.id, {
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 2,
        ratePerCft: 500,
        inputSource: 'manual',
      });
      // (12 * 6 * 2 / 144) * 2 = 2 CFT, amount = 1000
      expect(added.volumeCft).toBe(2);
      let lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(2);
      expect(lot?.totalAmount).toBe(1000);

      await updateLotItem(db, added.id, {
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 2,
        quantity: 5,
        ratePerCft: 500,
        inputSource: 'manual',
      });
      lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(5);
      expect(lot?.totalAmount).toBe(2500);

      const removed = await deleteLotItem(db, added.id);
      expect(removed).toBe(true);
      lot = await getLotById(db, draft.id);
      expect(lot?.totalCft).toBe(0);
      expect(lot?.totalCbm).toBe(0);
      expect(lot?.totalAmount).toBe(0);
      expect(lot?.items).toEqual([]);
    } finally {
      db.close();
    }
  });

  it('searches lots by title, customer name, and date substring with LIKE wildcard escaping', async () => {
    const db = createTestDatabase();
    try {
      await initializeDatabase(db);

      const lotA = await createLotWithItems(
        db,
        { title: '100% Segun Deal', customerName: 'Karim Traders' },
        [],
      );
      const lotB = await createLotWithItems(
        db,
        { title: 'Mahogany Lot', customerName: 'Ananya Woodworks' },
        [],
      );
      await updateLotMetadata(db, lotB.id, { notes: 'Updated note', currencyCode: 'BDT' });

      const byPercent = await listLots(db, { query: '100%' });
      expect(byPercent.map((l) => l.id)).toEqual([lotA.id]);

      const byCustomer = await listLots(db, { query: 'ananya' });
      expect(byCustomer.map((l) => l.id)).toEqual([lotB.id]);
      expect(byCustomer[0]?.currencyCode).toBe('BDT');

      const datePrefix = lotA.createdAt.slice(0, 10);
      const byDate = await listLots(db, { query: datePrefix });
      expect(byDate).toHaveLength(2);
    } finally {
      db.close();
    }
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/db/__tests__/speciesRepository.test.ts src/db/__tests__/settingsRepository.test.ts src/db/__tests__/lotsRepository.test.ts
```

Expected: FAIL — repository modules do not exist yet.

- [ ] **Step 3: Implement `speciesRepository.ts`, `settingsRepository.ts`, `lotsRepository.ts`, and `src/db/index.ts`**

Create `mobile/src/db/repositories/speciesRepository.ts`:

```ts
import {
  type CreateSpeciesInput,
  LotValidationError,
  type SQLiteExecutor,
  type UpdateSpeciesPatch,
  type WoodSpecies,
} from '../types';

interface WoodSpeciesRow {
  id: number;
  name_en: string;
  name_bn: string;
  default_rate_per_cft: number;
  is_favorite: number;
}

function mapSpeciesRow(row: WoodSpeciesRow): WoodSpecies {
  return {
    id: row.id,
    nameEn: row.name_en,
    nameBn: row.name_bn,
    defaultRatePerCft: row.default_rate_per_cft,
    isFavorite: row.is_favorite === 1,
  };
}

function validateRate(rate: number): void {
  if (!Number.isFinite(rate) || rate < 0) {
    throw new LotValidationError('Default rate per CFT must be a non-negative finite number', [
      { field: 'defaultRatePerCft', code: !Number.isFinite(rate) ? 'NOT_FINITE' : 'NEGATIVE', min: 0 },
    ]);
  }
}

export async function listSpecies(db: SQLiteExecutor): Promise<WoodSpecies[]> {
  const rows = await db.getAllAsync<WoodSpeciesRow>(
    `SELECT id, name_en, name_bn, default_rate_per_cft, is_favorite
     FROM wood_species
     ORDER BY is_favorite DESC, name_en COLLATE NOCASE ASC`,
  );
  return rows.map(mapSpeciesRow);
}

export async function getSpeciesById(db: SQLiteExecutor, id: number): Promise<WoodSpecies | null> {
  const row = await db.getFirstAsync<WoodSpeciesRow>(
    `SELECT id, name_en, name_bn, default_rate_per_cft, is_favorite
     FROM wood_species
     WHERE id = ?`,
    id,
  );
  return row ? mapSpeciesRow(row) : null;
}

export async function createSpecies(
  db: SQLiteExecutor,
  input: CreateSpeciesInput,
): Promise<WoodSpecies> {
  const nameEn = input.nameEn.trim();
  const nameBn = input.nameBn.trim();
  const defaultRatePerCft = input.defaultRatePerCft ?? 0;
  const isFavorite = input.isFavorite ? 1 : 0;

  if (!nameEn) {
    throw new LotValidationError('English species name is required', [
      { field: 'nameEn', code: 'REQUIRED' },
    ]);
  }
  if (!nameBn) {
    throw new LotValidationError('Bengali species name is required', [
      { field: 'nameBn', code: 'REQUIRED' },
    ]);
  }
  validateRate(defaultRatePerCft);

  const result = await db.runAsync(
    `INSERT INTO wood_species (name_en, name_bn, default_rate_per_cft, is_favorite)
     VALUES (?, ?, ?, ?)`,
    nameEn,
    nameBn,
    defaultRatePerCft,
    isFavorite,
  );

  const created = await getSpeciesById(db, result.lastInsertRowId);
  if (!created) {
    throw new Error('Failed to load created wood species');
  }
  return created;
}

export async function updateSpecies(
  db: SQLiteExecutor,
  id: number,
  patch: UpdateSpeciesPatch,
): Promise<WoodSpecies | null> {
  const existing = await getSpeciesById(db, id);
  if (!existing) {
    return null;
  }

  const nameEn = patch.nameEn !== undefined ? patch.nameEn.trim() : existing.nameEn;
  const nameBn = patch.nameBn !== undefined ? patch.nameBn.trim() : existing.nameBn;
  const defaultRatePerCft =
    patch.defaultRatePerCft !== undefined ? patch.defaultRatePerCft : existing.defaultRatePerCft;
  const isFavorite = patch.isFavorite !== undefined ? patch.isFavorite : existing.isFavorite;

  if (!nameEn) {
    throw new LotValidationError('English species name cannot be empty', [
      { field: 'nameEn', code: 'REQUIRED' },
    ]);
  }
  if (!nameBn) {
    throw new LotValidationError('Bengali species name cannot be empty', [
      { field: 'nameBn', code: 'REQUIRED' },
    ]);
  }
  validateRate(defaultRatePerCft);

  await db.runAsync(
    `UPDATE wood_species
     SET name_en = ?, name_bn = ?, default_rate_per_cft = ?, is_favorite = ?
     WHERE id = ?`,
    nameEn,
    nameBn,
    defaultRatePerCft,
    isFavorite ? 1 : 0,
    id,
  );

  return getSpeciesById(db, id);
}

export async function toggleSpeciesFavorite(
  db: SQLiteExecutor,
  id: number,
): Promise<WoodSpecies | null> {
  const existing = await getSpeciesById(db, id);
  if (!existing) {
    return null;
  }
  return updateSpecies(db, id, { isFavorite: !existing.isFavorite });
}

export async function deleteSpecies(db: SQLiteExecutor, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM wood_species WHERE id = ?', id);
  return result.changes > 0;
}
```

Create `mobile/src/db/repositories/settingsRepository.ts`:

```ts
import type { AppSettingKey, SQLiteExecutor } from '../types';

interface AppSettingRow {
  key: string;
  value: string;
}

export async function getSetting(
  db: SQLiteExecutor,
  key: AppSettingKey,
): Promise<string | null> {
  const row = await db.getFirstAsync<AppSettingRow>(
    'SELECT key, value FROM app_settings WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function setSetting(
  db: SQLiteExecutor,
  key: AppSettingKey,
  value: string,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    key,
    value,
  );
}

export async function getAllSettings(db: SQLiteExecutor): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<AppSettingRow>(
    'SELECT key, value FROM app_settings ORDER BY key ASC',
  );
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export async function deleteSetting(db: SQLiteExecutor, key: AppSettingKey): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM app_settings WHERE key = ?', key);
  return result.changes > 0;
}
```

Create `mobile/src/db/repositories/lotsRepository.ts`:

```ts
import {
  aggregateLotTotals,
  calculateVolume,
  type CanonicalCalcInput,
  type CurrencyCode,
  DEFAULT_TAPER_FACTOR,
} from '../../domain/math';
import {
  type CreateLotInput,
  type LotItemInput,
  type LotItemRecord,
  type LotRecord,
  LotValidationError,
  type LotWithItems,
  type SQLiteBindValue,
  type SQLiteExecutor,
  type UpdateLotMetadataPatch,
} from '../types';

interface LotRow {
  id: number;
  title: string;
  customer_name: string;
  notes: string;
  currency_code: CurrencyCode;
  total_cft: number;
  total_cbm: number;
  total_amount: number;
  created_at: string;
  updated_at: string;
}

interface LotItemRow {
  id: number;
  lot_id: number;
  calc_type: LotItemRecord['calcType'];
  wood_species_id: number | null;
  unit_system: LotItemRecord['unitSystem'];
  length_ft: number;
  girth_in: number | null;
  width_in: number | null;
  thickness_in: number | null;
  taper_factor: number;
  quantity: number;
  rate_per_cft: number;
  volume_cft: number;
  amount: number;
  input_source: LotItemRecord['inputSource'];
  raw_transcript: string | null;
  created_at: string;
}

interface PreparedLotItem {
  calcType: LotItemRecord['calcType'];
  woodSpeciesId: number | null;
  unitSystem: LotItemRecord['unitSystem'];
  lengthFt: number;
  girthIn: number | null;
  widthIn: number | null;
  thicknessIn: number | null;
  taperFactor: number;
  quantity: number;
  ratePerCft: number;
  volumeCft: number;
  amount: number;
  inputSource: LotItemRecord['inputSource'];
  rawTranscript: string | null;
}

function mapLotRow(row: LotRow): LotRecord {
  return {
    id: row.id,
    title: row.title,
    customerName: row.customer_name,
    notes: row.notes,
    currencyCode: row.currency_code,
    totalCft: row.total_cft,
    totalCbm: row.total_cbm,
    totalAmount: row.total_amount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapLotItemRow(row: LotItemRow): LotItemRecord {
  return {
    id: row.id,
    lotId: row.lot_id,
    calcType: row.calc_type,
    woodSpeciesId: row.wood_species_id,
    unitSystem: row.unit_system,
    lengthFt: row.length_ft,
    girthIn: row.girth_in,
    widthIn: row.width_in,
    thicknessIn: row.thickness_in,
    taperFactor: row.taper_factor,
    quantity: row.quantity,
    ratePerCft: row.rate_per_cft,
    volumeCft: row.volume_cft,
    amount: row.amount,
    inputSource: row.input_source,
    rawTranscript: row.raw_transcript,
    createdAt: row.created_at,
  };
}

function toCanonicalInput(item: LotItemInput): CanonicalCalcInput {
  if (item.calcType === 'sawn_timber') {
    return {
      calcType: 'sawn_timber',
      unitSystem: item.unitSystem,
      lengthFt: item.lengthFt,
      widthIn: item.widthIn ?? Number.NaN,
      thicknessIn: item.thicknessIn ?? Number.NaN,
      quantity: item.quantity,
      ratePerCft: item.ratePerCft,
    };
  }
  if (item.calcType === 'standing_tree') {
    return {
      calcType: 'standing_tree',
      unitSystem: item.unitSystem,
      lengthFt: item.lengthFt,
      girthIn: item.girthIn ?? Number.NaN,
      taperFactor: item.taperFactor,
      quantity: item.quantity,
      ratePerCft: item.ratePerCft,
    };
  }
  return {
    calcType: 'round_log',
    unitSystem: item.unitSystem,
    lengthFt: item.lengthFt,
    girthIn: item.girthIn ?? Number.NaN,
    quantity: item.quantity,
    ratePerCft: item.ratePerCft,
  };
}

function prepareLotItem(item: LotItemInput): PreparedLotItem {
  const calcResult = calculateVolume(toCanonicalInput(item));
  if (!calcResult.ok) {
    throw new LotValidationError('Invalid lot item measurement', calcResult.errors);
  }

  return {
    calcType: item.calcType,
    woodSpeciesId: item.woodSpeciesId ?? null,
    unitSystem: item.unitSystem,
    lengthFt: item.lengthFt,
    girthIn: item.calcType === 'sawn_timber' ? null : (item.girthIn ?? null),
    widthIn: item.calcType === 'sawn_timber' ? (item.widthIn ?? null) : null,
    thicknessIn: item.calcType === 'sawn_timber' ? (item.thicknessIn ?? null) : null,
    taperFactor:
      item.calcType === 'standing_tree'
        ? (item.taperFactor ?? DEFAULT_TAPER_FACTOR)
        : DEFAULT_TAPER_FACTOR,
    quantity: item.quantity,
    ratePerCft: item.ratePerCft ?? 0,
    volumeCft: calcResult.value.totalCft,
    amount: calcResult.value.amount,
    inputSource: item.inputSource,
    rawTranscript: item.rawTranscript ?? null,
  };
}

async function recalculateLotTotalsInTx(
  db: SQLiteExecutor,
  lotId: number,
  updatedAt: string,
): Promise<void> {
  const rows = await db.getAllAsync<{ quantity: number; volume_cft: number; amount: number }>(
    'SELECT quantity, volume_cft, amount FROM lot_items WHERE lot_id = ?',
    lotId,
  );
  const totals = aggregateLotTotals(
    rows.map((r) => ({ quantity: r.quantity, volumeCft: r.volume_cft, amount: r.amount })),
  );

  await db.runAsync(
    `UPDATE lots
     SET total_cft = ?, total_cbm = ?, total_amount = ?, updated_at = ?
     WHERE id = ?`,
    totals.totalCft,
    totals.totalCbm,
    totals.totalAmount,
    updatedAt,
    lotId,
  );
}

function escapeLikePattern(query: string): string {
  return query.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export async function createLotWithItems(
  db: SQLiteExecutor,
  lotInput: CreateLotInput,
  itemInputs: ReadonlyArray<LotItemInput>,
): Promise<LotWithItems> {
  const title = lotInput.title.trim();
  if (!title) {
    throw new LotValidationError('Lot title is required', [{ field: 'title', code: 'REQUIRED' }]);
  }

  // Validate and compute every item before starting the transaction.
  const preparedItems = itemInputs.map(prepareLotItem);
  const now = new Date().toISOString();

  let createdLotId = 0;

  await db.withTransactionAsync(async () => {
    const lotResult = await db.runAsync(
      `INSERT INTO lots (
        title, customer_name, notes, currency_code,
        total_cft, total_cbm, total_amount, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)`,
      title,
      (lotInput.customerName ?? '').trim(),
      (lotInput.notes ?? '').trim(),
      lotInput.currencyCode ?? 'INR',
      now,
      now,
    );
    createdLotId = lotResult.lastInsertRowId;

    for (const item of preparedItems) {
      await db.runAsync(
        `INSERT INTO lot_items (
          lot_id, calc_type, wood_species_id, unit_system,
          length_ft, girth_in, width_in, thickness_in, taper_factor,
          quantity, rate_per_cft, volume_cft, amount,
          input_source, raw_transcript, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        createdLotId,
        item.calcType,
        item.woodSpeciesId,
        item.unitSystem,
        item.lengthFt,
        item.girthIn,
        item.widthIn,
        item.thicknessIn,
        item.taperFactor,
        item.quantity,
        item.ratePerCft,
        item.volumeCft,
        item.amount,
        item.inputSource,
        item.rawTranscript,
        now,
      );
    }

    await recalculateLotTotalsInTx(db, createdLotId, now);
  });

  const persisted = await getLotById(db, createdLotId);
  if (!persisted) {
    throw new Error('Failed to load created lot');
  }
  return persisted;
}

export async function getLotById(db: SQLiteExecutor, id: number): Promise<LotWithItems | null> {
  const lotRow = await db.getFirstAsync<LotRow>(
    `SELECT id, title, customer_name, notes, currency_code,
            total_cft, total_cbm, total_amount, created_at, updated_at
     FROM lots
     WHERE id = ?`,
    id,
  );
  if (!lotRow) {
    return null;
  }

  const itemRows = await db.getAllAsync<LotItemRow>(
    `SELECT id, lot_id, calc_type, wood_species_id, unit_system,
            length_ft, girth_in, width_in, thickness_in, taper_factor,
            quantity, rate_per_cft, volume_cft, amount,
            input_source, raw_transcript, created_at
     FROM lot_items
     WHERE lot_id = ?
     ORDER BY id ASC`,
    id,
  );

  return {
    ...mapLotRow(lotRow),
    items: itemRows.map(mapLotItemRow),
  };
}

export interface ListLotsOptions {
  query?: string;
  limit?: number;
  offset?: number;
}

export async function listLots(
  db: SQLiteExecutor,
  options: ListLotsOptions = {},
): Promise<LotRecord[]> {
  const trimmedQuery = options.query?.trim() ?? '';
  const params: SQLiteBindValue[] = [];
  let sql = `SELECT id, title, customer_name, notes, currency_code,
                    total_cft, total_cbm, total_amount, created_at, updated_at
             FROM lots`;

  if (trimmedQuery.length > 0) {
    const pattern = `%${escapeLikePattern(trimmedQuery)}%`;
    sql += ` WHERE title LIKE ? ESCAPE '\\'
                OR customer_name LIKE ? ESCAPE '\\'
                OR created_at LIKE ? ESCAPE '\\'`;
    params.push(pattern, pattern, pattern);
  }

  sql += ' ORDER BY created_at DESC, id DESC';

  if (options.limit !== undefined) {
    sql += ' LIMIT ?';
    params.push(options.limit);
    if (options.offset !== undefined) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }
  }

  const rows = await db.getAllAsync<LotRow>(sql, ...params);
  return rows.map(mapLotRow);
}

export async function updateLotMetadata(
  db: SQLiteExecutor,
  id: number,
  patch: UpdateLotMetadataPatch,
): Promise<LotRecord | null> {
  const existing = await db.getFirstAsync<LotRow>(
    `SELECT id, title, customer_name, notes, currency_code,
            total_cft, total_cbm, total_amount, created_at, updated_at
     FROM lots
     WHERE id = ?`,
    id,
  );
  if (!existing) {
    return null;
  }

  const title = patch.title !== undefined ? patch.title.trim() : existing.title;
  if (!title) {
    throw new LotValidationError('Lot title cannot be empty', [{ field: 'title', code: 'REQUIRED' }]);
  }

  const customerName =
    patch.customerName !== undefined ? patch.customerName.trim() : existing.customer_name;
  const notes = patch.notes !== undefined ? patch.notes.trim() : existing.notes;
  const currencyCode = patch.currencyCode ?? existing.currency_code;
  const updatedAt = new Date().toISOString();

  await db.runAsync(
    `UPDATE lots
     SET title = ?, customer_name = ?, notes = ?, currency_code = ?, updated_at = ?
     WHERE id = ?`,
    title,
    customerName,
    notes,
    currencyCode,
    updatedAt,
    id,
  );

  const updated = await db.getFirstAsync<LotRow>(
    `SELECT id, title, customer_name, notes, currency_code,
            total_cft, total_cbm, total_amount, created_at, updated_at
     FROM lots
     WHERE id = ?`,
    id,
  );
  return updated ? mapLotRow(updated) : null;
}

export async function addItemToLot(
  db: SQLiteExecutor,
  lotId: number,
  itemInput: LotItemInput,
): Promise<LotItemRecord> {
  const prepared = prepareLotItem(itemInput);
  const now = new Date().toISOString();
  let insertedItemId = 0;

  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO lot_items (
        lot_id, calc_type, wood_species_id, unit_system,
        length_ft, girth_in, width_in, thickness_in, taper_factor,
        quantity, rate_per_cft, volume_cft, amount,
        input_source, raw_transcript, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      lotId,
      prepared.calcType,
      prepared.woodSpeciesId,
      prepared.unitSystem,
      prepared.lengthFt,
      prepared.girthIn,
      prepared.widthIn,
      prepared.thicknessIn,
      prepared.taperFactor,
      prepared.quantity,
      prepared.ratePerCft,
      prepared.volumeCft,
      prepared.amount,
      prepared.inputSource,
      prepared.rawTranscript,
      now,
    );
    insertedItemId = result.lastInsertRowId;
    await recalculateLotTotalsInTx(db, lotId, now);
  });

  const itemRow = await db.getFirstAsync<LotItemRow>(
    `SELECT id, lot_id, calc_type, wood_species_id, unit_system,
            length_ft, girth_in, width_in, thickness_in, taper_factor,
            quantity, rate_per_cft, volume_cft, amount,
            input_source, raw_transcript, created_at
     FROM lot_items
     WHERE id = ?`,
    insertedItemId,
  );
  if (!itemRow) {
    throw new Error('Failed to load inserted lot item');
  }
  return mapLotItemRow(itemRow);
}

export async function updateLotItem(
  db: SQLiteExecutor,
  itemId: number,
  itemInput: LotItemInput,
): Promise<LotItemRecord | null> {
  const existing = await db.getFirstAsync<{ id: number; lot_id: number }>(
    'SELECT id, lot_id FROM lot_items WHERE id = ?',
    itemId,
  );
  if (!existing) {
    return null;
  }

  const prepared = prepareLotItem(itemInput);
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE lot_items
       SET calc_type = ?, wood_species_id = ?, unit_system = ?,
           length_ft = ?, girth_in = ?, width_in = ?, thickness_in = ?, taper_factor = ?,
           quantity = ?, rate_per_cft = ?, volume_cft = ?, amount = ?,
           input_source = ?, raw_transcript = ?
       WHERE id = ?`,
      prepared.calcType,
      prepared.woodSpeciesId,
      prepared.unitSystem,
      prepared.lengthFt,
      prepared.girthIn,
      prepared.widthIn,
      prepared.thicknessIn,
      prepared.taperFactor,
      prepared.quantity,
      prepared.ratePerCft,
      prepared.volumeCft,
      prepared.amount,
      prepared.inputSource,
      prepared.rawTranscript,
      itemId,
    );

    await recalculateLotTotalsInTx(db, existing.lot_id, now);
  });

  const updatedRow = await db.getFirstAsync<LotItemRow>(
    `SELECT id, lot_id, calc_type, wood_species_id, unit_system,
            length_ft, girth_in, width_in, thickness_in, taper_factor,
            quantity, rate_per_cft, volume_cft, amount,
            input_source, raw_transcript, created_at
     FROM lot_items
     WHERE id = ?`,
    itemId,
  );
  return updatedRow ? mapLotItemRow(updatedRow) : null;
}

export async function deleteLotItem(db: SQLiteExecutor, itemId: number): Promise<boolean> {
  const existing = await db.getFirstAsync<{ id: number; lot_id: number }>(
    'SELECT id, lot_id FROM lot_items WHERE id = ?',
    itemId,
  );
  if (!existing) {
    return false;
  }

  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM lot_items WHERE id = ?', itemId);
    await recalculateLotTotalsInTx(db, existing.lot_id, now);
  });

  return true;
}

export async function deleteLot(db: SQLiteExecutor, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM lots WHERE id = ?', id);
  return result.changes > 0;
}
```

Create `mobile/src/db/index.ts`:

```ts
export * from './migrations';
export * from './repositories/lotsRepository';
export * from './repositories/settingsRepository';
export * from './repositories/speciesRepository';
export * from './schema';
export * from './seed';
export * from './types';
```

- [ ] **Step 4: Run all DB repository tests and typecheck**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npx jest src/db
npm run typecheck
```

Expected: All 4 SQLite test suites (`migrations`, `speciesRepository`, `settingsRepository`, `lotsRepository`) PASS, `typecheck` exits 0.

- [ ] **Step 5: Commit Task 6**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/src/db/repositories/ mobile/src/db/index.ts mobile/src/db/__tests__/speciesRepository.test.ts mobile/src/db/__tests__/settingsRepository.test.ts mobile/src/db/__tests__/lotsRepository.test.ts
git commit -m "feat(db): implement typed SQLite repositories with atomic lot transactions"
```

---

### Task 7: Expo Router 4-Tab Placeholder Shell Wired to `SQLiteProvider` & Final Verification

**Files:**
- Modify: `mobile/app/_layout.tsx`
- Modify: `mobile/app/(tabs)/_layout.tsx`
- Modify: `mobile/app/(tabs)/index.tsx`
- Create: `mobile/app/(tabs)/lot.tsx`
- Create: `mobile/app/(tabs)/history.tsx`
- Create: `mobile/app/(tabs)/settings.tsx`

**Interfaces:**
- Consumes: `DATABASE_NAME`, `initializeDatabase` from `@/src/db`; `SQLiteProvider` from `expo-sqlite`
- Produces: Clean, bootable 4-tab Expo Router shell where `wood_calc_local.db` is initialized before any tab renders.

- [ ] **Step 1: Wire `SQLiteProvider` in `mobile/app/_layout.tsx`**

Replace `mobile/app/_layout.tsx`:

```tsx
import { DATABASE_NAME, initializeDatabase } from '@/src/db';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </SQLiteProvider>
  );
}
```

- [ ] **Step 2: Create the 4-tab Expo Router layout and minimal placeholder screens**

Replace `mobile/app/(tabs)/_layout.tsx`:

```tsx
import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Calculator' }} />
      <Tabs.Screen name="lot" options={{ title: 'Lot' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
```

Replace `mobile/app/(tabs)/index.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

export default function CalculatorScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Wood CFT Calculator</Text>
      <Text style={styles.subtitle}>Calculator UI coming in Milestone 2</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666' },
});
```

Create `mobile/app/(tabs)/lot.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

export default function LotScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Active Lot</Text>
      <Text style={styles.subtitle}>Lot cart UI coming in Milestone 2</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666' },
});
```

Create `mobile/app/(tabs)/history.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

export default function HistoryScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>History</Text>
      <Text style={styles.subtitle}>Saved lots history coming in Milestone 2</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666' },
});
```

Create `mobile/app/(tabs)/settings.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      <Text style={styles.subtitle}>Species & preferences coming in Milestones 2–3</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 20, fontWeight: '600', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666' },
});
```

- [ ] **Step 3: Run full Phase 1 verification suite**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator/mobile`:

```bash
npm run typecheck
npm test
npx expo-doctor
```

Expected:
- `npm run typecheck`: 0 TypeScript errors under strict mode (confirms `SQLiteProvider`'s `onInit={initializeDatabase}` compiles cleanly!).
- `npm test`: All 8 test suites (4 math + 4 SQLite) PASS with 0 failures.
- `npx expo-doctor`: Passes cleanly.

- [ ] **Step 4: Commit Task 7**

Run from `/home/popin/Dev/megaabyte-projects/wood-calculator`:

```bash
git add mobile/app/
git commit -m "feat(app): wire root SQLiteProvider and 4-tab Expo Router placeholder shell"
```
