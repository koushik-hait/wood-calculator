# Wood CFT Calculator — Milestone 4 (Voice Input, Stateless Node.js Proxy & Offline Bengali Fallback) Design Spec

**Date:** 2026-12-02  
**Status:** Draft for review  
**Source PRD/TRD:** Wood CFT Calculator PRD and TRD (Final v1.1 — Decisions locked)  
**Baseline:** Milestone 3 merged and pushed on `main` (`3877397`, 20 test suites / 95 tests passing, `0` TypeScript errors)  
**Target Scope:** Milestone 4 — Audio recording (`expo-audio`), stateless Node.js voice proxy (`server/`) powered by `@google/genai`, inline editable confirmation bottom sheet on Calculator, and automatic offline Bengali speech fallback (`@react-native-community/netinfo` + `expo-speech-recognition` + `LocalBengaliParser`).

---

## 1. Purpose & Boundaries

Milestone 4 delivers hands-free Bengali and mixed Benglish voice measurement entry for timber buyers, carpenters, and sawmills without storing user audio or leaking API keys:
1. **Online path (default when connected):** Record up to 15 seconds of 16 kHz mono audio, upload ephemerally in memory to the stateless Node.js proxy (`POST /api/v1/voice-parse`), parse structured English measurement fields via Gemini Interactions API (`gemini-4-hydrogen`, `store: false`), and compute all CFT/CBM/amount math strictly in local TypeScript.
2. **Offline path (automatic when offline or chosen after proxy failure):** Detect offline connectivity in under 1 second, display an offline fallback banner, capture speech via Android system `expo-speech-recognition` (`bn-IN`), and parse Bengali/Benglish utterances deterministically using a local dictionary parser (`LocalBengaliParser`).
3. **Human-in-the-loop confirmation:** Present the Bengali transcript, English translation, extracted fields, and live CFT math in an inline editable confirmation bottom sheet before appending items to the active `LotCart` with `inputSource: 'voice'` and `rawTranscript`.

### In Scope for Milestone 4
- **`server/` stateless voice proxy (Node.js 20 LTS + TypeScript + Express):**
  - `POST /api/v1/voice-parse` & `GET /health`
  - `multer.memoryStorage()` (`1 MB` max upload, MIME whitelist, `15000 ms` duration check, immediate zero-out in `finally`)
  - Zero access/IP/body/transcript logging
  - Ephemeral in-memory rate limiting (`15 req/min`, `100 req/day` per ephemeral hashed client key)
  - Pluggable `AttestationVerifier` middleware (`X-App-Attest` HMAC-SHA256 verification now, ready for Milestone 5 Google Play Integrity token verification)
  - `@google/genai` Interactions API integration (`gemini-4-hydrogen`, `store: false`, strict JSON schema `response_format`, `8000 ms` timeout)
  - Dockerfile + `.env.example` + Jest/Supertest test suite
- **`mobile/` voice pipeline & UI:**
  - `expo-audio`, `expo-speech-recognition`, `@react-native-community/netinfo`
  - `src/features/voice/voiceContract.ts` (contract validation, `CALC_BOUNDS` enforcement, species resolution, local math calculation)
  - `src/features/voice/localBengaliParser.ts` (deterministic Bengali numerals/words & timber terms parser)
  - `src/features/voice/onlineVoiceParser.ts` & `src/features/voice/offlineSpeechParser.ts` & `src/features/voice/useVoiceCapture.ts`
  - `src/features/voice/VoiceMicButton.tsx` & `src/features/voice/VoiceConfirmationSheet.tsx`
  - Calculator screen (`app/(tabs)/index.tsx`) integration
  - Additive amber warning tokens (`warning`, `warningSurface`) in `src/theme/tokens.ts`
  - Additive EN & বাংলা translation keys (`en.json`, `bn.json` with 100% recursive key parity)
  - Android permission update in `app.json` strictly limited to `android.permission.RECORD_AUDIO`

### Explicit Non-Goals for Milestone 4
- Bundling offline Whisper / `llama.cpp` neural models inside the APK (rejected in PRD to keep APK under 25 MB).
- Live Google Play Integrity Cloud Console provisioning & 14-day closed test rollout (Milestone 5).
- User settings UI to enter personal Gemini API keys or custom server URLs (endpoint configured via build-time `EXPO_PUBLIC_VOICE_API_URL`, shared Gemini key lives only on `server/`).
- SQLite schema migrations or table DDL changes (`lot_items.input_source` and `lot_items.raw_transcript` already exist in v1 schema).
- Background or wake-word listening (`enableBackgroundRecording: false`, `enableBackgroundPlayback: false`).

---

## 2. Dependencies & Directory Architecture

### 2.1 New Packages

In **`mobile/`** (installed via `npx expo install` to match Expo SDK 58):
- `expo-audio`
- `expo-file-system` (cache audio clip cleanup immediately after upload)
- `expo-speech-recognition`
- `@react-native-community/netinfo`

In **`server/`** (Node.js 20 LTS workspace):
- Dependencies: `express`, `multer`, `@google/genai`, `zod` (or pure TypeScript schema/validator matching `voiceContract`)
- DevDependencies: `typescript`, `tsx`, `@types/express`, `@types/multer`, `@types/node`, `jest`, `ts-jest`, `@types/jest`, `supertest`, `@types/supertest`

### 2.2 Repository Layout

```text
wood-calculator/
├── mobile/
│   ├── app.json                                  # Additive: RECORD_AUDIO permission + expo-audio & expo-speech-recognition plugins
│   ├── app/(tabs)/index.tsx                      # Additive: VoiceMicButton, offline/error banners, VoiceConfirmationSheet
│   └── src/
│       ├── theme/tokens.ts                       # Additive: warning & warningSurface tokens (light & dark)
│       ├── i18n/locales/
│       │   ├── en.json                           # Additive: voice.*, permissions, confirmation strings
│       │   └── bn.json                           # Additive: matching Bengali strings
│       └── features/
│           └── voice/
│               ├── voiceContract.ts              # Pure contract types, bounds check, species mapping, local math eval
│               ├── localBengaliParser.ts         # Pure deterministic Bengali/Benglish transcript -> VoiceParseResponse
│               ├── onlineVoiceParser.ts          # Multipart upload + 8s AbortController + attestation header builder
│               ├── offlineSpeechParser.ts        # ExpoSpeechRecognitionModule adapter + Bengali pack check
│               ├── useVoiceCapture.ts            # Unified hook: NetInfo check, expo-audio 15s capture, fallback routing
│               ├── VoiceMicButton.tsx            # Calculator mic button + live recording bar (0:00 / 0:15, Stop, Cancel)
│               ├── VoiceConfirmationSheet.tsx    # Bottom-sheet modal: transcript, translation, inline editable item cards
│               └── __tests__/
│                   ├── voiceContract.test.ts
│                   ├── localBengaliParser.test.ts
│                   ├── onlineVoiceParser.test.ts
│                   ├── offlineSpeechParser.test.ts
│                   └── voiceComponents.test.tsx
└── server/
    ├── package.json
    ├── tsconfig.json
    ├── jest.config.cjs
    ├── Dockerfile
    ├── .env.example
    └── src/
        ├── index.ts                              # Env validation & HTTP server startup
        ├── app.ts                                # Pure Express factory createApp(deps) for runtime & Supertest
        ├── config.ts                             # Typed env config parser
        ├── middleware/
        │   ├── upload.ts                         # multer.memoryStorage(), 1 MB limit, MIME whitelist
        │   ├── rateLimiter.ts                    # Ephemeral hashed-key 15/min & 100/day sliding window limiter
        │   └── attestation.ts                    # Pluggable AttestationVerifier (HMAC / disabled / Play Integrity hook)
        ├── services/
        │   ├── geminiVoiceExtractor.ts           # @google/genai Interactions API client (gemini-4-hydrogen, store: false)
        │   └── voiceSchema.ts                    # JSON Schema for Gemini + runtime validator/sanitizer
        └── __tests__/
            ├── voiceParseRoute.test.ts
            ├── rateLimiter.test.ts
            └── attestation.test.ts
```

---

## 3. Stateless Node.js Voice Proxy (`server/`)

### 3.1 Model & SDK Choice
Per `gemini-api-dev` standards, `gemini-2.5-*` models referenced in the earlier PRD draft are deprecated and superseded by **`gemini-4-hydrogen`** (`process.env.GEMINI_MODEL || 'gemini-4-hydrogen'`). The proxy uses the official `@google/genai` **Interactions API** (`client.interactions.create`) with:
- `store: false` — prevents server-side interaction retention on Gemini's backend, preserving the zero-retention privacy pledge.
- Inline base64 `AudioContent` (`{ type: 'audio', data: base64Audio, mime_type }`) alongside a concise text prompt instructing Gemini strictly to transcribe Bengali speech, translate to English, and extract numeric dimensions—never performing CFT/CBM arithmetic.
- Structured JSON output via `response_format: { type: 'text', mime_type: 'application/json', schema: VOICE_RESPONSE_JSON_SCHEMA }`.
- `AbortController` enforcing an upstream timeout defaulting to `8000 ms` (`REQUEST_TIMEOUT_MS`).

### 3.2 `POST /api/v1/voice-parse` Request & Response Contract
- **Content-Type:** `multipart/form-data`
  - `audio` (required file): allowed normalized MIME types `audio/m4a`, `audio/mp4`, `audio/x-m4a`, `audio/wav`, `audio/x-wav`, `audio/webm`. Maximum size `1 * 1024 * 1024` bytes (`1 MB`).
  - `language_hint` (optional field, default `'bn'`).
  - `duration_ms` (optional numeric string field; if present and `> 15000` or `<= 0` when non-empty/invalid, returns `413` if `> 15000`, `400` if negative/NaN).
- **Zero-Logging Guarantee:**
  - `app.set('trust proxy', false)` or minimal forwarding without logging.
  - No `morgan`, no `console.log` of headers, `req.ip`, transcripts, or uploaded metadata.
  - Only generic startup/fatal messages (e.g. `Voice proxy listening on port 8080`) or sanitized HTTP status errors (`Upstream parse failed`) may be logged.
  - Inside the route handler `finally` block: `req.file.buffer.fill(0)` wipes audio bytes from memory immediately after encoding/completion.
- **HTTP Status Codes:**
  - `200 OK`: Validated `VoiceParseResponse` JSON matching the shared contract.
  - `400 Bad Request`: Missing `audio` field, empty `0`-byte buffer, unsupported MIME type, or invalid `duration_ms`.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid `X-App-Attest` when attestation mode is active.
  - `413 Payload Too Large`: Upload exceeds `1 MB` or `duration_ms > 15000`.
  - `429 Too Many Requests`: Ephemeral per-client window limit exceeded (`15/min` or `100/day`); returns `Retry-After` header and `{ error: 'RATE_LIMIT_EXCEEDED' }`.
  - `502 Bad Gateway`: Upstream Gemini API error or malformed/unparseable JSON response.
  - `504 Gateway Timeout`: Upstream Gemini call exceeded `8000 ms`.

### 3.3 Ephemeral Rate Limiting & Pluggable Attestation
- **Rate Limiter (`rateLimiter.ts`):**
  - On process startup, generates a cryptographically random 32-byte `ephemeralSalt` (`crypto.randomBytes(32)`) held only in RAM.
  - Client identifier = `crypto.createHmac('sha256', ephemeralSalt).update(clientKey).digest('hex')` where `clientKey` is derived from `X-Client-Key` (or `req.ip` fallback) solely for transient lookup and never logged or persisted.
  - Maintains two in-memory sliding windows per hashed key (`60_000 ms` limit `15`; `86_400_000 ms` limit `100`), pruning expired buckets periodically via `unref()` timer so memory stays bounded.
- **Pluggable Attestation (`attestation.ts`):**
  - Defines `AttestationVerifier` interface: `verify(req: Request): Promise<{ ok: true } | { ok: false; status: 401 | 403; code: string }>`.
  - Ships two implementations for Milestone 4:
    1. `HmacAppAttestVerifier` (`ATTESTATION_MODE=hmac`): verifies `X-App-Attest: <timestamp>.<hmac_sha256_hex>` where signature covers `<timestamp>` using shared `APP_ATTEST_SECRET` (computed in pure TypeScript inside `onlineVoiceParser.ts` when `EXPO_PUBLIC_APP_ATTEST_SECRET` is set), rejecting timestamps skewed beyond `±300s` via constant-time `crypto.timingSafeEqual`.
    2. `NoopAttestVerifier` (`ATTESTATION_MODE=disabled` for unit tests and local emulator debugging without secrets; never recommended for public deployment).
  - Cleanly extensible in Milestone 5 to `PlayIntegrityVerifier` verifying `X-Play-Integrity` tokens via Google Play Integrity API.

---

## 4. Shared Voice Extraction Contract & Validation (`voiceContract.ts`)

### 4.1 Wire JSON Schema (`VoiceParseResponse`)

```json
{
  "transcript_bn": "গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস",
  "translation_en": "Round wood, length 10 feet, girth 40 inches, 2 pieces",
  "items": [
    {
      "calc_type": "round_log",
      "wood_species": "unknown",
      "unit_system": "imperial",
      "length_ft": 10,
      "length_in": 0,
      "girth_in": 40,
      "width_in": null,
      "thickness_in": null,
      "taper_factor": 1.0,
      "quantity": 2,
      "confidence": 0.96
    }
  ],
  "missing_fields": [],
  "error": null
}
```

### 4.2 Normalization & Guardrails in `mobile/src/features/voice/voiceContract.ts`
- **Canonical Conversion & Validation:**
  - Validates `calc_type` (`round_log | sawn_timber | standing_tree`) and `unit_system` (`imperial | metric`). Defaults `unit_system` to the user's current `SettingsContext.unitSystem` if omitted, and converts explicit `metric` responses cleanly or normalizes `length_ft + (length_in ?? 0) / 12`.
  - Runs local `validateCalcInput` rules against `CALC_BOUNDS`:
    - `lengthFt`: `[0.5, 100]`
    - `girthIn` (`round_log`, `standing_tree`): `[3, 300]`
    - `widthIn` (`sawn_timber`): `[0.25, 60]`
    - `thicknessIn` (`sawn_timber`): `[0.25, 60]`
    - `taperFactor` (`standing_tree`, defaults `1.0`): `[0.70, 1.00]`
    - `quantity`: integer `[1, 9999]` (defaults to `1` if missing but flagged in `missing_fields` if model listed it).
- **Species Matching:**
  - Matches extracted `wood_species` against the live SQLite `speciesList` (case-insensitive substring/exact check against `nameEn`, `nameBn`, and built-in aliases like `সেগুন`↔`Segun`/`Teak`, `মেহগনি`↔`Mahogany`, `শাল`↔`Sal`, `গামার`↔`Gamhar`, `আম`↔`Mango`, `আকাশমণি`/`বাবলা`↔`Acacia`).
  - When matched, pre-fills `woodSpeciesId` and `ratePerCft = species.defaultRatePerCft`; otherwise `woodSpeciesId = null`, `ratePerCft = 0`.
- **Uncertainty & Review Lock:**
  - Each normalized item tracks:
    - `confidence: number` (`0..1`)
    - `uncertainFields: string[]` (mapped from `missing_fields`, out-of-bounds validation errors, or all dimension fields when `confidence < 0.75`)
    - `needsReview: boolean` (`confidence < 0.75 || missing_fields.length > 0 || !validation.ok`)
  - **Rule:** If any item has `needsReview === true` or `!validation.ok`, the confirmation sheet highlights those fields in amber (`warning` / `warningSurface`) and disables the one-tap **Confirm & Add** button until the user edits or explicitly acknowledges/reviews the item (making the row valid via inline edit and tapping **Mark Reviewed** if only confidence was `< 0.75`, or editing missing/invalid values).
- **Unintelligible Gate:**
  - If `items.length === 0` OR every item has `confidence < 0.50`, the sheet enters the unintelligible state displaying *"Could not parse measurements clearly. Try speaking closer to the mic or enter manually"* while keeping `transcript_bn` visible.

---

## 5. Offline Bengali & Benglish Fallback Parser (`localBengaliParser.ts`)

`parseBengaliTranscript(transcript: string, speciesList: ReadonlyArray<WoodSpecies>, defaultUnitSystem?: UnitSystem): VoiceParseResponse` runs 100% locally with zero network dependencies:
1. **Numeral & Spoken Number Normalization:**
   - Converts Unicode Bengali digits (`০`–`৯`) to ASCII (`0`–`9`).
   - Parses Bengali number words (`এক` 1, `দুই`/`দুটো` 2, `তিন` 3, `চার` 4, `পাঁচ` 5, `ছয়` 6, `সাত` 7, `আট` 8, `নয়` 9, `দশ` 10, ..., `কুড়ি`/`বিশ` 20, `ত্রিশ` 30, `চল্লিশ` 40, `পঞ্চাশ` 50, `ষাট` 60, `সত্তর` 70, `আশি` 80, `নব্বই` 90, `একশ` 100, `দেড়` 1.5, `আড়াই` 2.5, `সাড়ে <N>` = `N + 0.5`) and English number words/decimals.
2. **Multi-Clause Segmentation:** Splits compound utterances on `এবং`, `আর`, `,`, `;`, or `|` so multi-item dictation produces multiple entries in `items[]`.
3. **Entity Extraction per Clause:**
   - **Calc Type:** detects `গোল`/`রাউন্ড`/`round`/`log` -> `round_log`; `চিরাই`/`তক্তা`/`প্ল্যাঙ্ক`/`কাঠামো`/`sawn`/`plank`/`beam`/`board` -> `sawn_timber`; `গাছ`/`standing`/`tree` -> `standing_tree` (inferred from dimensions if omitted: width+thickness present -> `sawn_timber`, girth present -> `round_log`).
   - **Dimensions & Units:** matches labeled pairs (`লম্বা`/`উচ্চতা`/`length`/`height`, `বেড়`/`ঘের`/`girth`/`circumference`, `চওড়া`/`প্রস্থ`/`width`, `পুরু`/`মোটা`/`thickness`, `পিস`/`টা`/`pieces`/`pcs`/`টি`) and unit markers (`ফুট`/`ফিট`/`ft`/`feet`, `ইঞ্চি`/`in`/`inch`, `মিটার`/`m`/`meter`, `সেন্টিমিটার`/`সেমি`/`cm`). Converts compound feet+inches (e.g. `দশ ফুট ছয় ইঞ্চি`) into `length_ft = 10, length_in = 6`, and metric values (`মিটার`/`সেমি`) accurately using `METERS_PER_FOOT` / `CM_PER_INCH` while setting `unit_system: 'metric'`.
   - **Species & Confidence:** matches known `speciesList` names/aliases; computes heuristic `confidence` (`0.85`–`0.92` when all required dimensions found cleanly, `0.60`–`0.72` with `missing_fields` populated when a dimension is missing or inferred, `< 0.50` when unintelligible).

---

## 6. Mobile Capture, Fallback Routing, UI & Permissions

### 6.1 Connectivity & Fallback Flow (`useVoiceCapture.ts`)
1. User taps the Mic button on [index.tsx](file:///home/popin/Dev/megaabyte-projects/wood-calculator/mobile/app/(tabs)/index.tsx).
2. `useVoiceCapture` checks `NetInfo.fetch()` (`isConnected && isInternetReachable !== false`) and permission status via `expo-audio` (`getRecordingPermissionsAsync` / `requestRecordingPermissionsAsync`):
   - **Mic Permission Denied:** Displays inline permission card explaining microphone usage with **Open App Settings** (`Linking.openSettings()`) and **Use Manual Keypad**; never crashes or blocks manual calculation.
   - **Offline (`!online`):** Displays info banner (*"Offline mode: using device speech recognizer"*) in `< 1s` and launches `offlineSpeechParser`:
     - Checks `ExpoSpeechRecognitionModule.getSupportedLocales()` on Android 13+ to prefer `requiresOnDeviceRecognition: true` when `bn-IN` / `bn-BD` is installed.
     - If no offline Bengali pack is installed on-device, displays a non-blocking prompt offering **Download Bengali Pack** (`ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: 'bn-IN' })`) or **Enter Manually**.
     - Streams interim transcript visually; on final `result` / `end`, runs `parseBengaliTranscript` and opens `VoiceConfirmationSheet`.
   - **Online (`online`):**
     - Configures audio mode (`allowsRecording: true, playsInSilentMode: false`) and starts `useAudioRecorder` with 16 kHz mono AAC `.m4a` options (`sampleRate: 16000, numberOfChannels: 1, bitRate: 32000, android: { outputFormat: 'mpeg4', audioEncoder: 'aac', sampleRate: 16000, maxFileSize: 1024 * 1024 }`).
     - Shows recording bar with live elapsed timer `0:00 / 0:15`, pulsing indicator, **Stop & Parse**, and **Cancel**; auto-stops at `15.0s`.
     - Uploads via `onlineVoiceParser.ts` (`POST ${EXPO_PUBLIC_VOICE_API_URL}/api/v1/voice-parse` with `X-App-Attest` if configured, `8000 ms` `AbortController`), then removes the temporary cache recording file cleanly in `finally`.
     - On `429`, `502`, `504`, `AbortError` timeout, or network error: surfaces concise inline recovery bar with **Retry**, **Use Offline Speech**, and **Enter Manually**.

### 6.2 Confirmation Bottom Sheet (`VoiceConfirmationSheet.tsx`)
- Rendered as a bottom-aligned `Modal` (`animationType="slide"`, `transparent`) styled with `colors` from `SettingsContext` (including light/dark `warning` `#B45309` / `#F59E0B` and `warningSurface` `#FEF3C7` / `#3B2806`).
- Displays:
  - Header with source pill (`Online AI` / `Offline Speech`) and **Close**.
  - **Heard (Bengali):** `transcript_bn` and **English Translation:** `translation_en`.
  - If unintelligible (`items.length === 0` or all `confidence < 0.50`): warning message + kept `transcript_bn` + **Try Again** & **Enter Manually**.
  - Editable item card(s): segmented `CalcType` selector, `UnitSystem` toggle (`ft/in` vs `m/cm`), `NumericField` editors (`lengthFt`/`lengthIn` or `m`/`cm`, `girthIn`, `widthIn`, `thicknessIn`, `taperFactor`, `quantity`, `ratePerCft`), `SpeciesPicker`, and live computed `CFT`, `CBM`, and `Amount` badge.
  - Amber highlight + badge (`Needs review`) on uncertain/missing fields; editing a flagged field or tapping **Confirm values are accurate** (only enabled when dimensions satisfy `CALC_BOUNDS`) clears the review lock and enables **Confirm & Add to Lot**.
  - Tapping **Confirm & Add to Lot** appends all valid items via `useLotCart().addItem({ ..., inputSource: 'voice', rawTranscript: transcript_bn })`, closes the sheet, and shows the existing green confirmation banner (*"Added X.XX CFT to Lot"* + **View Lot**).

### 6.3 Android Permissions & Privacy (`app.json`)
- Update [app.json](file:///home/popin/Dev/megaabyte-projects/wood-calculator/mobile/app.json):
  - `android.permissions`: `["android.permission.RECORD_AUDIO"]` (strictly microphone only—zero storage, location, camera, contacts, or AD_ID).
  - Add `"expo-audio"` plugin (`{ "microphonePermission": "Allow Wood CFT Calculator to record timber measurements by voice.", "enableBackgroundPlayback": false, "enableBackgroundRecording": false }`).
  - Add `"expo-speech-recognition"` plugin (`{ "microphonePermission": "Allow Wood CFT Calculator to recognize spoken measurements offline.", "speechRecognitionPermission": "Allow Wood CFT Calculator to convert spoken measurements to text.", "androidSpeechServicePackages": ["com.google.android.as", "com.google.android.googlequicksearchbox"] }`).

---

## 7. Testing Strategy (TDD)

1. **`server/` Tests (`npm test` inside `server/`):**
   - `rateLimiter.test.ts`: enforces 15 req/min (`429`), resets after window expiry, enforces 100 req/day, verifies client keys are HMAC-hashed rather than stored raw.
   - `attestation.test.ts`: validates valid HMAC headers, rejects expired/tampered/missing headers (`401`/`403`), verifies `disabled` mode behavior.
   - `voiceParseRoute.test.ts` (Supertest against `createApp()`):
     - Rejects missing audio (`400`), unsupported MIME (`400`), `> 1 MB` payload (`413`), `duration_ms > 15000` (`413`).
     - Verifies Gemini Interactions client receives `store: false`, `model: 'gemini-4-hydrogen'`, inline base64 audio, and JSON schema `response_format`.
     - Verifies buffer zeroing (`buffer.fill(0)`) after response, `504` on `AbortError`/timeout, `502` on upstream failure/malformed JSON, and 10+ valid response contracts (`round_log`, `sawn_timber`, `standing_tree`, metric, Bengali/Benglish, low-confidence).
2. **`mobile/` Tests (`npm test` inside `mobile/`):**
   - `voiceContract.test.ts`: validates PRD numeric bounds (`0.5–100 ft`, `3–300 in`, `0.25–60 in`, `1–9999` qty), rejects invalid/negative dims, maps Bengali species names + default rates, flags `confidence < 0.75` or `missing_fields` as `needsReview`, and verifies Hoppus `40" × 10' -> 6.94 CFT / 0.197 CBM` and Sawn `10' × 6" × 2" × 4 -> 3.33 CFT`.
   - `localBengaliParser.test.ts`: tests 12+ realistic Bengali & Benglish phrases (e.g. `"গোল কাঠ লম্বা দশ ফুট বেড় চল্লিশ ইঞ্চি দুই পিস"`, `"সেগুন চিরাই দশ ফুট বাই ছয় ইঞ্চি বাই দুই ইঞ্চি চার পিস"`, `"সাড়ে বারো ফুট"`, `"গাছ লম্বা ১৫ ফুট বেড় ৪৮ ইঞ্চি"`, metric phrases, multi-item phrases, noise/empty phrases).
   - `onlineVoiceParser.test.ts` & `offlineSpeechParser.test.ts`: mocked `fetch` `8s` abort, `429`/`502`/`504` error classification, temp file cleanup, `NetInfo` offline detection triggering fallback within `< 1s`, missing offline language pack flow.
   - `voiceComponents.test.tsx` (RNTL): tests mic toggle, permission denied -> settings CTA, offline banner, amber confirmation lock (`disabled` until uncertain item is reviewed/edited), unintelligible state keeping raw transcript visible, and confirming adds `inputSource: 'voice'` item into `LotCart`.
   - Existing i18n parity test extended naturally via `en.json` & `bn.json` recursive key assertions, plus `npm run typecheck`.
