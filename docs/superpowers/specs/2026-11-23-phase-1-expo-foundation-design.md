# Wood CFT Calculator — Phase 1 (Milestone 1) Design Spec

**Date:** 2026-11-23  
**Status:** Draft for review  
**Source PRD/TRD:** Wood CFT Calculator PRD and TRD (Final v1.1 — Decisions locked)  
**Target Scope:** Milestone 1 — Expo project setup, TypeScript math & validation engine with Jest unit tests, SQLite schema, migrations, seed data, and typed repositories.

---

## 1. Purpose & Boundaries

Phase 1 builds the offline-first technical foundation for the Wood CFT Calculator Android app:
- Bootable Expo React Native shell in `mobile/` using Expo Router and strict TypeScript.
- Pure, dependency-free TypeScript CFT mathematical and validation engine (`src/domain/math/`) verified with comprehensive Jest unit tests.
- Local SQLite persistence layer (`src/db/`) using `expo-sqlite` (`wood_calc_local.db`), versioned `PRAGMA user_version` migrations, preloaded wood species seed data (English + Bengali), default settings, and transaction-safe repositories verified against real in-memory SQLite in Jest.

### Explicit Non-Goals for Phase 1
- Full interactive UI screens, Bengali/English `i18next` bundles, and themes (Milestone 2).
- Offline PDF export (`expo-print`, `expo-sharing`) and species management UI (Milestone 3).
- Audio capture, stateless Node.js voice proxy (`api/`), Gemini voice extraction, and `expo-speech-recognition` offline fallback (Milestone 4).
- EAS Build closed testing and Google Play Console release assets (Milestone 5).
- User accounts, cloud sync, analytics, ads, or iOS release.

---

## 2. Repository & Expo Project Architecture

### 2.1 Multi-Folder Repository Layout

```text
wood-calculator/
├── .gitignore
├── docs/
│   └── superpowers/
│       └── specs/
│           └── 2026-11-23-phase-1-expo-foundation-design.md
└── mobile/                             # Expo React Native app (Milestones 1–5)
    ├── app/
    │   ├── _layout.tsx                 # Root SQLiteProvider (onInit -> initializeDatabase)
    │   └── (tabs)/
    │       ├── _layout.tsx             # Minimal 4-tab Expo Router layout
    │       ├── index.tsx               # Calculator placeholder
    │       ├── lot.tsx                 # Active Lot Cart placeholder
    │       ├── history.tsx             # Saved History placeholder
    │       └── settings.tsx            # Species & Settings placeholder
    ├── src/
    │   ├── domain/
    │   │   └── math/
    │   │       ├── constants.ts
    │   │       ├── types.ts
    │   │       ├── conversions.ts
    │   │       ├── validators.ts
    │   │       ├── formulas.ts
    │   │       ├── formatters.ts
    │   │       ├── index.ts
    │   │       └── __tests__/
    │   │           ├── conversions.test.ts
    │   │           ├── validators.test.ts
    │   │           ├── formulas.test.ts
    │   │           └── formatters.test.ts
    │   └── db/
    │       ├── types.ts
    │       ├── schema.ts
    │       ├── seed.ts
    │       ├── migrations.ts
    │       ├── repositories/
    │       │   ├── speciesRepository.ts
    │       │   ├── lotsRepository.ts
    │       │   └── settingsRepository.ts
    │       ├── index.ts
    │       └── __tests__/
    │           ├── sqliteTestAdapter.ts
    │           ├── migrations.test.ts
    │           ├── speciesRepository.test.ts
    │           ├── lotsRepository.test.ts
    │           └── settingsRepository.test.ts
    ├── app.json
    ├── package.json
    └── tsconfig.json
```

Milestone 4 will add `api/` as a sibling directory next to `mobile/`, keeping Metro and Expo tooling cleanly isolated from server dependencies.

### 2.2 Expo, TypeScript & Privacy Configuration
- **Package manager:** `npm`.
- **Framework:** Latest stable Expo SDK with `expo-router` and `expo-sqlite`.
- **TypeScript:** Strict mode (`"strict": true`, `"noUncheckedIndexedAccess": true`), path alias `@/*` mapped to `./*`, and `"types": ["jest"]` configured for Jest definitions.
- **Android config (`app.json`):**
  - App name: `Wood CFT Calculator`, slug: `wood-cft-calculator`, scheme: `wood-cft-calculator`.
  - Android package identifier: `com.woodcalculator.app` (can be finalized before Play Console upload in Milestone 5).
  - `android.permissions: []` in Phase 1 — zero permissions declared (no location, contacts, storage, camera, or advertising ID; `RECORD_AUDIO` is deferred until Milestone 4).
- **Root Database Provider (`mobile/app/_layout.tsx`):**
  - Wraps the Expo Router `<Stack>` in `<SQLiteProvider databaseName="wood_calc_local.db" onInit={initializeDatabase}>` so PRAGMAs, migrations, and seed data complete before any child route renders.
- **Settings storage decision:** Uses SQLite's `app_settings` table (specified in the TRD) rather than `react-native-mmkv`, keeping the binary small and compatible with both Expo Go and native dev builds across Phases 1–3.

---

## 3. Pure TypeScript CFT Math & Validation Engine (`mobile/src/domain/math/`)

All calculation functions are pure, deterministic, side-effect-free TypeScript with zero React Native or Expo imports.

### 3.1 Constants (`constants.ts`)

| Constant | Value | Meaning |
| --- | --- | --- |
| `METERS_PER_FOOT` | `0.3048` | Exact metres per foot |
| `CM_PER_INCH` | `2.54` | Exact centimetres per inch |
| `INCHES_PER_FOOT` | `12` | Inches per foot |
| `CM_PER_METER` | `100` | Centimetres per metre |
| `CBM_PER_CFT` | `0.0283168466` | Cubic metres per cubic foot |
| `HOPPUS_DIVISOR` | `2304` | Hoppus round-log divisor (`48^2`) |
| `SAWN_DIVISOR` | `144` | Sawn-timber divisor (`12^2`) |
| `DEFAULT_TAPER_FACTOR` | `1.0` | Default standing-tree taper multiplier |

**TRD realistic validation bounds (in canonical imperial units):**
- `lengthFt`: `[0.5, 100]`
- `girthIn`: `[3, 300]`
- `widthIn`: `[0.25, 60]`
- `thicknessIn`: `[0.25, 60]`
- `taperFactor`: `[0.70, 1.00]`
- `quantity`: integer in `[1, 9999]`
- `ratePerCft`: finite number `>= 0`

### 3.2 Domain Types (`types.ts`)

- `CalcType = 'round_log' | 'sawn_timber' | 'standing_tree'`
- `UnitSystem = 'imperial' | 'metric'`
- `InputSource = 'manual' | 'voice'`
- `CurrencyCode = 'INR' | 'BDT'` (defaults to `'INR'`)
- **Dimension input structures:**
  - `ImperialFeetInches = { feet: number; inches?: number }` (allows feet-only or feet+inches; also supports inches-only via `feet: 0, inches: N`).
  - `MetricMetersCm = { meters?: number; centimeters?: number }` (allows metres-only, centimetres-only, or combined `m + cm`).
- **Canonical calculation inputs (optional defaults allowed):**
  - `RoundLogCanonicalInput = { calcType: 'round_log'; unitSystem: UnitSystem; lengthFt: number; girthIn: number; quantity: number; ratePerCft?: number }`
  - `SawnTimberCanonicalInput = { calcType: 'sawn_timber'; unitSystem: UnitSystem; lengthFt: number; widthIn: number; thicknessIn: number; quantity: number; ratePerCft?: number }`
  - `StandingTreeCanonicalInput = { calcType: 'standing_tree'; unitSystem: UnitSystem; lengthFt: number; girthIn: number; taperFactor?: number; quantity: number; ratePerCft?: number }`
  - `CanonicalCalcInput = RoundLogCanonicalInput | SawnTimberCanonicalInput | StandingTreeCanonicalInput`
- **Normalized validated inputs (`NormalizedCalcInput`):**
  - Same discriminated union as `CanonicalCalcInput`, with `ratePerCft: number` guaranteed present (default `0`) and `taperFactor: number` guaranteed present on `standing_tree` (default `1.0`).
- **Calculation result:**
  - `CalcResult = { unitCft: number; totalCft: number; unitCbm: number; totalCbm: number; amount: number }`
  - `LotTotals = { totalPieces: number; totalCft: number; totalCbm: number; totalAmount: number }`
- **Validation result:**
  - `ValidationErrorCode = 'INVALID_CALC_TYPE' | 'INVALID_UNIT_SYSTEM' | 'REQUIRED' | 'NOT_FINITE' | 'NOT_POSITIVE' | 'NEGATIVE' | 'NOT_INTEGER' | 'OUT_OF_RANGE'`
  - `ValidationError = { field: string; code: ValidationErrorCode; min?: number; max?: number }`
  - `ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: ValidationError[] }`

### 3.3 Unit Conversions (`conversions.ts`)

- `feetInchesToFeet(feet: number, inches = 0): number` → `feet + inches / 12`
- `feetInchesToInches(feet: number, inches = 0): number` → `feet * 12 + inches`
- `metersCmToFeet(meters = 0, cm = 0): number` → `(meters + cm / 100) / 0.3048`
- `metersCmToInches(meters = 0, cm = 0): number` → `(meters * 100 + cm) / 2.54`
- `feetToMeters(feet: number): number` → `feet * 0.3048`
- `inchesToCm(inches: number): number` → `inches * 2.54`
- `cftToCbm(cft: number): number` → `cft * 0.0283168466`
- `cbmToCft(cbm: number): number` → `cbm / 0.0283168466`

Rejects negative sub-components (e.g., `feet: 10, inches: -2`) at validation time when converting user inputs.

### 3.4 Exact Formulas (`formulas.ts`)

All calculations operate on full IEEE 754 `number` values without intermediate rounding:

1. **Round Log (Hoppus rule):**
   - `unitCft = (girthIn * girthIn * lengthFt) / 2304`
   - `totalCft = unitCft * quantity`
   - `unitCbm = cftToCbm(unitCft)`, `totalCbm = cftToCbm(totalCft)`
   - `amount = totalCft * ratePerCft`
2. **Sawn Timber:**
   - `unitCft = (lengthFt * widthIn * thicknessIn) / 144`
   - `totalCft = unitCft * quantity`
   - `unitCbm = cftToCbm(unitCft)`, `totalCbm = cftToCbm(totalCft)`
   - `amount = totalCft * ratePerCft`
3. **Standing Tree:**
   - `taperFactor` defaults to `1.0` (must be in `[0.70, 1.00]`)
   - `unitCft = ((girthIn * girthIn * lengthFt) / 2304) * taperFactor`
   - `totalCft = unitCft * quantity`
   - `unitCbm = cftToCbm(unitCft)`, `totalCbm = cftToCbm(totalCft)`
   - `amount = totalCft * ratePerCft`
4. **Unified dispatcher:** `calculateVolume(input: CanonicalCalcInput): ValidationResult<CalcResult>` validates first via `validateCalcInput`, then delegates to the formula function.
5. **Lot aggregation:** `aggregateLotTotals(items: ReadonlyArray<{ quantity: number; volumeCft: number; amount: number }>): LotTotals` sums `totalPieces`, `totalCft`, `totalAmount`, and computes `totalCbm = cftToCbm(totalCft)` from full-precision values.

### 3.5 Validation (`validators.ts`)

- `validateCalcInput(input: unknown): ValidationResult<NormalizedCalcInput>` checks:
  - `calcType` is `'round_log' | 'sawn_timber' | 'standing_tree'`
  - `unitSystem` is `'imperial' | 'metric'`
  - Required dimensions per `calcType` are finite numbers `> 0` and within TRD realistic bounds
  - `taperFactor` (for `standing_tree`, defaults to `1.0` if omitted/undefined) is finite and within `[0.70, 1.00]`
  - `quantity` is a finite integer in `[1, 9999]`
  - `ratePerCft` (defaults to `0` if omitted/undefined) is finite and `>= 0`
- Designed so Milestone 2's manual keypad forms and Milestone 4's Gemini voice JSON parser call the exact same validator.

### 3.6 Display Formatters (`formatters.ts`)

Rounding applies **strictly at display time**, never before storage:
- `roundDecimal(value: number, decimals: number): number` — rounds using half-away-from-zero (`Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * factor) / factor`) and normalizes `-0` to `0`.
- `formatCft(value: number): string` — fixed `2` decimal places (e.g., `6.94`, `3.33`).
- `formatCbm(value: number): string` — fixed `3` decimal places (e.g., `0.197`).
- `formatCurrency(value: number): string` — fixed `2` decimal places (e.g., `1250.50`).

---

## 4. Local SQLite Layer (`mobile/src/db/`)

### 4.1 Database Interface (`types.ts`)

Repositories and migrations depend on a minimal `SQLiteExecutor` interface with strict bind-value typing compatible with `expo-sqlite`'s `SQLiteBindValue`:

```ts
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
```

`expo-sqlite`'s `SQLiteDatabase` satisfies `SQLiteExecutor` structurally under strict TypeScript (`strictFunctionTypes: true`) with no runtime wrapper needed.

### 4.2 PRAGMAs & Versioned Migration Runner (`migrations.ts`)

- Database file name constant: `DATABASE_NAME = 'wood_calc_local.db'`.
- `CURRENT_SCHEMA_VERSION = 1`.
- `initializeDatabase(db: SQLiteExecutor): Promise<void>`:
  1. Unconditionally executes on **every** database open:
     - `PRAGMA foreign_keys = ON;`
     - `PRAGMA journal_mode = WAL;`
  2. Reads `PRAGMA user_version`.
  3. If `currentVersion >= CURRENT_SCHEMA_VERSION`, returns immediately (strictly idempotent).
  4. Iterates through ordered migrations with `version > currentVersion`. Each migration executes its DDL + seed inside `db.withTransactionAsync(...)` and concludes with `PRAGMA user_version = <version>`.
  5. Uses `withTransactionAsync` (not `withExclusiveTransactionAsync`) so the active connection's `PRAGMA foreign_keys = ON` remains enforced during transactions.

### 4.3 Schema v1 (`schema.ts`)

```sql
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
```

*Note on `taper_factor`:* Added to `lot_items` (default `1.0`, constrained to `[0.70, 1.00]`) so Standing Tree rows preserve their selected taper factor across save/reload/edit cycles.

### 4.4 Initial Seed Data (`seed.ts`)

Inserted once during Migration `v1`:

**Preloaded `wood_species` (6 entries):**

| `name_en` | `name_bn` | `default_rate_per_cft` | `is_favorite` |
| --- | --- | --- | --- |
| Segun | সেগুন | `0` | `0` |
| Mahogany | মেহগনি | `0` | `0` |
| Sal | শাল | `0` | `0` |
| Gamhar | গামার | `0` | `0` |
| Mango | আম | `0` | `0` |
| Acacia | আকাশমণি | `0` | `0` |

**Default `app_settings` (inserted with `INSERT OR IGNORE`):**
- `language`: `'en'`
- `theme`: `'system'`
- `unit_system`: `'imperial'`
- `currency_code`: `'INR'`

### 4.5 Typed Repositories (`src/db/repositories/`)

1. **`speciesRepository.ts`**
   - `listSpecies(db)` — ordered by `is_favorite DESC, name_en ASC`.
   - `getSpeciesById(db, id)`
   - `createSpecies(db, input)` — trims names, rejects empty `nameEn`/`nameBn` or negative rate.
   - `updateSpecies(db, id, patch)`
   - `toggleSpeciesFavorite(db, id)`
   - `deleteSpecies(db, id)` — existing `lot_items.wood_species_id` rows automatically become `NULL` via `ON DELETE SET NULL`.

2. **`lotsRepository.ts`**
   - `createLotWithItems(db, lotInput, itemInputs)` — runs inside `withTransactionAsync`:
     - Trims `lotInput.title` and throws `LotValidationError` if empty. Allows `itemInputs` to be empty (creates a draft lot with zero totals) or non-empty.
     - Validates every item via `calculateVolume(...)` from `src/domain/math/` before writing (throws `LotValidationError` if any item is invalid, preventing any partial write).
     - Inserts the `lots` header row with ISO-8601 UTC timestamps (`created_at`, `updated_at`).
     - Inserts every `lot_items` row storing exact IEEE 754 `volume_cft` and `amount`.
     - Computes `total_cft`, `total_cbm`, and `total_amount` via `aggregateLotTotals` and updates the `lots` row.
     - Returns the persisted `LotWithItems`. If any SQL error occurs mid-batch, SQLite rolls back the entire transaction so no partial lot or orphaned items remain.
   - `getLotById(db, id)` — returns `LotWithItems | null` with items ordered by `id ASC`.
   - `listLots(db, options?: { query?: string; limit?: number; offset?: number })` — supports searching by `title`, `customer_name`, or `created_at` date substring (`LIKE ... ESCAPE '\'` with `%`, `_`, and `\` escaped), ordered by `created_at DESC, id DESC`.
   - `updateLotMetadata(db, id, patch)` — validates non-empty trimmed `title` when provided, updates `title`, `customer_name`, `notes`, `currency_code`, and `updated_at`.
   - `addItemToLot(db, lotId, itemInput)` — runs inside `withTransactionAsync`, validates + computes math, inserts item, recomputes lot totals and `updated_at`.
   - `updateLotItem(db, itemId, itemInput)` — runs inside `withTransactionAsync`, validates + recomputes item & parent lot totals.
   - `deleteLotItem(db, itemId)` — runs inside `withTransactionAsync`, deletes item and recomputes parent lot totals (reaches `0` cleanly when the last item is removed).
   - `deleteLot(db, id)` — deletes lot (`lot_items` cascade automatically via `ON DELETE CASCADE`).

3. **`settingsRepository.ts`**
   - Known typed keys (`AppSettingKey = 'language' | 'theme' | 'unit_system' | 'currency_code' | 'shop_name' | 'user_name'`).
   - `getSetting(db, key)` → `string | null`
   - `setSetting(db, key, value)` → upsert via `INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
   - `getAllSettings(db)` → `Record<string, string>`
   - `deleteSetting(db, key)`

---

## 5. Error Handling & Boundary Behavior

- **Pure math & validation layer:** Never throws on bad user input; returns structured `ValidationResult` with field-level error codes so both UI forms and future voice extraction can highlight invalid fields cleanly.
- **Database write layer:** Multi-row writes (`createLotWithItems`, `addItemToLot`, `updateLotItem`, `deleteLotItem`) always run inside `withTransactionAsync` so any SQL or validation error rolls back completely.
- **Timestamp generation:** Uses `new Date().toISOString()` consistently for ISO-8601 lexicographical sorting and date-prefix search.

---

## 6. Verification & Jest Test Plan

Configured with `jest-expo` and runnable via `npm test` in `mobile/`.

### 6.1 Math Engine Unit Tests (`src/domain/math/__tests__/`)
- **TRD Acceptance Criterion #1:**
  - Round log: girth `40 in`, length `10 ft`, qty `1` → `formatCft` = `'6.94'`, `formatCbm` = `'0.197'`.
  - Sawn timber: length `10 ft`, width `6 in`, thickness `2 in`, qty `4` → `formatCft` = `'3.33'`.
- **Additional formula coverage:**
  - Round log with girth in `ft + in` (`3 ft 4 in` = `40 in`) and length in `ft + in` (`10 ft 6 in` = `10.5 ft`).
  - Standing tree with default taper (`1.0`), mid taper (`0.85`), min taper (`0.70`), and rejection outside `[0.70, 1.00]`.
  - Metric inputs (`m + cm`) converted via `0.3048` and `2.54` producing expected CFT/CBM.
  - Multi-item `aggregateLotTotals` verifying unrounded IEEE 754 summation without premature per-row rounding drift.
  - Formatters: `formatCft`, `formatCbm`, `formatCurrency`, including `-0.00` normalization and boundary rounding cases.
  - Validators: zero, negative, `NaN`, `Infinity`, non-integer quantity, below-min / above-max for every bound in the TRD, and unknown `calcType`.

### 6.2 Real In-Memory SQLite Tests (`src/db/__tests__/`)
- DB test files use `/** @jest-environment node */` so Node 24's built-in `node:sqlite` (`DatabaseSync`) runs natively under the `jest-expo` test runner.
- `sqliteTestAdapter.ts` implements `SQLiteExecutor` over `DatabaseSync` (`:memory:` by default, with an optional file path parameter so WAL journal mode can also be verified against a temporary file on disk), executing the exact production SQL statements without mocking SQLite behavior.
- **Migrations & Seed tests:**
  - Fresh DB runs migration `v1`, sets `PRAGMA user_version = 1`, enables `PRAGMA foreign_keys = 1`, and enables `journal_mode = 'wal'` on a file-backed temporary database.
  - Re-running `initializeDatabase` is idempotent (still exactly 6 wood species, no duplicate seeds, user changes preserved).
  - Preloaded 6 wood species match expected English and Bengali names; default `app_settings` exist.
- **Constraints & Integrity tests:**
  - Rejects invalid `calc_type`, `unit_system`, `input_source`, out-of-range `taper_factor`, and invalid `lot_id` FK.
  - `ON DELETE CASCADE`: deleting a lot removes all its `lot_items`.
  - `ON DELETE SET NULL`: deleting a `wood_species` referenced by a `lot_item` preserves the `lot_item` with `wood_species_id = NULL`.
- **Repository & Transaction Atomicity tests:**
  - `createLotWithItems` with 5 mixed items (round log, sawn timber, standing tree) persists exact IEEE 754 values and totals matching `aggregateLotTotals`.
  - Simulated failure on item #3 of a 5-item batch rolls back the entire transaction (0 rows in `lots`, 0 rows in `lot_items`).
  - `addItemToLot`, `updateLotItem`, and `deleteLotItem` accurately recalculate lot `total_cft`, `total_cbm`, and `total_amount`.
  - `listLots` search filters accurately by `title`, `customer_name`, and `created_at` date string.
  - `speciesRepository` CRUD + favorite ordering + `settingsRepository` upsert/get/delete.

### 6.3 Project Health Checks
- `npx tsc --noEmit` passes with zero errors under TypeScript strict mode.
- `npm test` passes all unit and SQLite integration test suites.
- `npx expo-doctor` confirms clean Expo project configuration.
